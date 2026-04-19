const Groq = require("groq-sdk");
const pdf = require("pdf-parse");
const fs = require("fs");
const {
  SYSTEM_PROMPT,
  initialInterviewPrompt,
  followUpPrompt,
  finalEvaluationPrompt
} = require("../utils/mockInterviewPrompts");

const ai = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

function getResponseText(response) {
  if (!response) return "";
  const content = response?.choices?.[0]?.message?.content;
  if (!content) return "";
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (typeof part?.text === "string") return part.text;
        return "";
      })
      .join("");
  }
  if (typeof content.text === "string") return content.text;
  return "";
}

function extractJsonFromText(text) {
  if (!text) return "";
  
  let cleaned = String(text).trim();
  
  cleaned = cleaned
    .replace(/^```(?:json)?\s*\n?/i, "")
    .replace(/\n?\s*```$/i, "")
    .trim();

  const jsonStart = cleaned.search(/[{\[]/);
  if (jsonStart > 0) {
    cleaned = cleaned.substring(jsonStart);
  }

  function findBalancedJson(str, startChar, endChar) {
    let depth = 0;
    let startIdx = str.indexOf(startChar);
    if (startIdx === -1) return null;
    
    for (let i = startIdx; i < str.length; i++) {
      if (str[i] === startChar) depth++;
      if (str[i] === endChar) {
        depth--;
        if (depth === 0) {
          return str.substring(startIdx, i + 1);
        }
      }
    }
    return null;
  }

  let jsonStr = null;
  if (cleaned.startsWith("{")) {
    jsonStr = findBalancedJson(cleaned, "{", "}");
  } else if (cleaned.startsWith("[")) {
    jsonStr = findBalancedJson(cleaned, "[", "]");
  }

  if (jsonStr) {
    jsonStr = jsonStr
      .replace(/,(\s*[}\]])/g, "$1")
      .replace(/("(?:[^"\\]|\\.)*")\s*\n\s*/g, "$1 ");
    
    return jsonStr;
  }

  const objMatch = cleaned.match(/\{[\s\S]*\}/);
  if (objMatch?.[0]) {
    return objMatch[0].replace(/,(\s*[}])/g, "$1");
  }
  
  const arrMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrMatch?.[0]) {
    return arrMatch[0].replace(/,(\s*[\]])/g, "$1");
  }

  return cleaned;
}

// @desc    Parse PDF resume and extract text
// @route   POST /api/mock-interview/parse-resume
// @access  Private
const parseResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No PDF file uploaded" });
    }

    const filePath = req.file.path;
    const dataBuffer = fs.readFileSync(filePath);

    try {
      const data = await pdf(dataBuffer);
      const resumeText = data.text;

      // Clean up the file after parsing
      fs.unlinkSync(filePath);

      res.status(200).json({
        success: true,
        resumeText: resumeText.trim(),
      });
    } catch (parseError) {
      // Clean up file on error
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return res.status(400).json({
        message: "Failed to parse PDF",
        error: parseError.message,
      });
    }
  } catch (error) {
    res.status(500).json({
      message: "Error processing resume",
      error: error.message,
    });
  }
};

// @desc    Start mock interview - Get first question
// @route   POST /api/mock-interview/start
// @access  Private
const startInterview = async (req, res) => {
  const MAX_RETRIES = 2;
  let lastError = null;
  let lastRawText = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { jobRole, experience, resumeText } = req.body;

      if (!jobRole || !experience || !resumeText) {
        return res.status(400).json({
          message: "Job role, experience, and resume text are required",
        });
      }

      const prompt = initialInterviewPrompt(jobRole, experience, resumeText);

      const response = await ai.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content: SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: prompt,
          },
          ...(attempt > 0 ? [{
            role: "assistant",
            content: lastRawText || "",
          }, {
            role: "user",
            content: "The previous response was not valid JSON. Please return ONLY valid JSON without any markdown code blocks, explanatory text, or formatting. Return pure JSON only.",
          }] : []),
        ],
        temperature: 0.7,
      });

      const rawText = await getResponseText(response);
      lastRawText = rawText;
      const jsonText = extractJsonFromText(rawText);

      if (!jsonText || jsonText.trim().length === 0) {
        throw new Error("Empty response from AI");
      }

      try {
        const data = JSON.parse(jsonText);

        if (typeof data !== "object" || Array.isArray(data) || data === null) {
          throw new Error("Expected JSON object");
        }

        if (!data.interviewer_message || !data.topic) {
          throw new Error("Missing required fields: interviewer_message or topic");
        }

        res.status(200).json({
          success: true,
          question: data.interviewer_message,
          topic: data.topic,
          difficulty: data.difficulty || "Medium",
          followUpExpected: data.follow_up_expected !== false,
          evaluationHint: data.evaluation_hint || "",
        });
        return;
      } catch (parseError) {
        lastError = parseError;
        if (attempt === MAX_RETRIES) {
          return res.status(502).json({
            message: "Failed to generate interview question",
            error: "AI returned an unexpected format (not valid JSON).",
            details: {
              parseError: parseError?.message,
              preview: String(rawText || "").slice(0, 1000),
              extractedJson: String(jsonText || "").slice(0, 1000),
              attempts: attempt + 1,
            },
          });
        }
        continue;
      }
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) {
        return res.status(500).json({
          message: "Failed to start interview",
          error: error.message,
        });
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

// @desc    Get follow-up question based on candidate's answer
// @route   POST /api/mock-interview/follow-up
// @access  Private
const getFollowUpQuestion = async (req, res) => {
  const MAX_RETRIES = 2;
  let lastError = null;
  let lastRawText = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const {
        previousQuestion,
        candidateAnswer,
        conversationHistory,
        topic,
        difficulty,
        jobRole,
        experience,
      } = req.body;

      if (!previousQuestion || !candidateAnswer || !conversationHistory) {
        return res.status(400).json({
          message: "Previous question, candidate answer, and conversation history are required",
        });
      }

      const prompt = followUpPrompt(
        previousQuestion,
        candidateAnswer,
        conversationHistory,
        topic || "General",
        difficulty || "Medium"
      );

      const response = await ai.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content: SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: prompt,
          },
          ...(attempt > 0 ? [{
            role: "assistant",
            content: lastRawText || "",
          }, {
            role: "user",
            content: "The previous response was not valid JSON. Please return ONLY valid JSON without any markdown code blocks, explanatory text, or formatting. Return pure JSON only.",
          }] : []),
        ],
        temperature: 0.7,
      });

      const rawText = await getResponseText(response);
      lastRawText = rawText;
      const jsonText = extractJsonFromText(rawText);

      if (!jsonText || jsonText.trim().length === 0) {
        throw new Error("Empty response from AI");
      }

      try {
        const data = JSON.parse(jsonText);

        if (typeof data !== "object" || Array.isArray(data) || data === null) {
          throw new Error("Expected JSON object");
        }

        if (!data.interviewer_message || !data.topic) {
          throw new Error("Missing required fields: interviewer_message or topic");
        }

        res.status(200).json({
          success: true,
          question: data.interviewer_message,
          topic: data.topic,
          difficulty: data.difficulty || difficulty || "Medium",
          followUpExpected: data.follow_up_expected !== false,
          evaluationHint: data.evaluation_hint || "",
        });
        return;
      } catch (parseError) {
        lastError = parseError;
        if (attempt === MAX_RETRIES) {
          return res.status(502).json({
            message: "Failed to generate follow-up question",
            error: "AI returned an unexpected format (not valid JSON).",
            details: {
              parseError: parseError?.message,
              preview: String(rawText || "").slice(0, 1000),
              extractedJson: String(jsonText || "").slice(0, 1000),
              attempts: attempt + 1,
            },
          });
        }
        continue;
      }
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) {
        return res.status(500).json({
          message: "Failed to generate follow-up question",
          error: error.message,
        });
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

// @desc    Get final evaluation after interview
// @route   POST /api/mock-interview/evaluate
// @access  Private
const evaluateInterview = async (req, res) => {
  const MAX_RETRIES = 2;
  let lastError = null;
  let lastRawText = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { conversationHistory, jobRole, experience } = req.body;

      if (!conversationHistory || !Array.isArray(conversationHistory)) {
        return res.status(400).json({
          message: "Conversation history is required",
        });
      }

      const prompt = finalEvaluationPrompt(
        conversationHistory,
        jobRole || "Software Engineer",
        experience || "0"
      );

      const response = await ai.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content: SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: prompt,
          },
          ...(attempt > 0 ? [{
            role: "assistant",
            content: lastRawText || "",
          }, {
            role: "user",
            content: "The previous response was not valid JSON. Please return ONLY valid JSON without any markdown code blocks, explanatory text, or formatting. Return pure JSON only.",
          }] : []),
        ],
        temperature: 0.5,
      });

      const rawText = await getResponseText(response);
      lastRawText = rawText;
      const jsonText = extractJsonFromText(rawText);

      if (!jsonText || jsonText.trim().length === 0) {
        throw new Error("Empty response from AI");
      }

      try {
        const data = JSON.parse(jsonText);

        if (typeof data !== "object" || Array.isArray(data) || data === null) {
          throw new Error("Expected JSON object");
        }

        // Validate required fields
        if (
          typeof data.technical_score !== "number" ||
          typeof data.communication_score !== "number" ||
          !data.strengths ||
          !data.weaknesses
        ) {
          throw new Error("Missing or invalid required evaluation fields");
        }

        res.status(200).json({
          success: true,
          evaluation: data,
        });
        return;
      } catch (parseError) {
        lastError = parseError;
        if (attempt === MAX_RETRIES) {
          return res.status(502).json({
            message: "Failed to generate evaluation",
            error: "AI returned an unexpected format (not valid JSON).",
            details: {
              parseError: parseError?.message,
              preview: String(rawText || "").slice(0, 1000),
              extractedJson: String(jsonText || "").slice(0, 1000),
              attempts: attempt + 1,
            },
          });
        }
        continue;
      }
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) {
        return res.status(500).json({
          message: "Failed to evaluate interview",
          error: error.message,
        });
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

module.exports = {
  parseResume,
  startInterview,
  getFollowUpQuestion,
  evaluateInterview,
};
