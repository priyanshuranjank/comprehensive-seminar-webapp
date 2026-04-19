const Groq = require("groq-sdk");
const { conceptExplainPrompt, questionAnswerPrompt } = require("../utils/prompts");

const ai = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

function getResponseText(response) {
  if (!response) return "";
  // Groq chat.completions format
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
  
  // Remove common fenced code wrappers (```json ... ``` or ``` ... ```)
  cleaned = cleaned
    .replace(/^```(?:json)?\s*\n?/i, "")
    .replace(/\n?\s*```$/i, "")
    .trim();

  // Remove any leading/trailing markdown or explanatory text
  // Look for JSON that starts with { or [
  const jsonStart = cleaned.search(/[{\[]/);
  if (jsonStart > 0) {
    cleaned = cleaned.substring(jsonStart);
  }

  // Find the matching closing bracket/brace using a balanced approach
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

  // Try to extract balanced JSON
  let jsonStr = null;
  if (cleaned.startsWith("{")) {
    jsonStr = findBalancedJson(cleaned, "{", "}");
  } else if (cleaned.startsWith("[")) {
    jsonStr = findBalancedJson(cleaned, "[", "]");
  }

  if (jsonStr) {
    // Clean up common JSON issues
    jsonStr = jsonStr
      // Remove trailing commas before closing brackets/braces
      .replace(/,(\s*[}\]])/g, "$1")
      // Fix unescaped newlines in strings (basic fix)
      .replace(/("(?:[^"\\]|\\.)*")\s*\n\s*/g, "$1 ");
    
    return jsonStr;
  }

  // Fallback: try regex matching (less reliable but better than nothing)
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

// @desc    Generate interview questions and answers using Groq LLaMA 3
// @route   POST /api/ai/generate-questions
// @access  Private
const generateInterviewQuestions = async (req, res) => {
  const MAX_RETRIES = 2;
  let lastError = null;
  let lastRawText = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { role, experience, topicsToFocus, numberOfQuestions } = req.body;
      if (!role || !experience || !topicsToFocus || !numberOfQuestions) {
        return res.status(400).json({ message: "All fields are required" });
      }

      const prompt = questionAnswerPrompt(role, experience, topicsToFocus, numberOfQuestions);

      const response = await ai.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content:
              "You are an interview preparation assistant. You MUST respond ONLY with valid JSON. Do not include any explanatory text, markdown formatting, or code fences. Return pure JSON only.",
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
        temperature: 0.3,
      });
      
      const rawText = await getResponseText(response);
      lastRawText = rawText;
      const jsonText = extractJsonFromText(rawText);

      if (!jsonText || jsonText.trim().length === 0) {
        throw new Error("Empty response from AI");
      }

      try {
        const data = JSON.parse(jsonText);
        
        // Validate the structure
        if (!Array.isArray(data)) {
          throw new Error("Expected JSON array but got: " + typeof data);
        }
        
        if (data.length === 0) {
          throw new Error("Empty array returned");
        }

        // Validate each question has required fields
        const validQuestions = data.filter(q => q.question && q.answer);
        if (validQuestions.length === 0) {
          throw new Error("No valid questions found in response");
        }

        res.status(200).json(validQuestions);
        return; // Success, exit retry loop
      } catch (parseError) {
        lastError = parseError;
        // If this is the last attempt, return error
        if (attempt === MAX_RETRIES) {
          return res.status(502).json({
            message: "Failed to generate questions",
            error:
              "AI returned an unexpected format (not valid JSON). Try again, or reduce/adjust your prompt inputs.",
            details: {
              parseError: parseError?.message,
              preview: String(rawText || "").slice(0, 1000),
              extractedJson: String(jsonText || "").slice(0, 1000),
              attempts: attempt + 1,
            },
          });
        }
        // Otherwise, continue to retry
        continue;
      }
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) {
        return res.status(500).json({
          message: "Failed to generate questions",
          error: error.message,
        });
      }
      // Wait a bit before retrying
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

// @desc    Generate explanation for a concept/question
// @route   POST /api/ai/generate-explanation
// @access  Private
const generateConceptExplanation = async (req, res) => {
  const MAX_RETRIES = 2;
  let lastError = null;
  let lastRawText = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { question } = req.body;
      if (!question) {
        return res.status(400).json({ message: "Question is required" });
      }

      const prompt = conceptExplainPrompt(question);

      const response = await ai.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content:
              "You are an interview preparation assistant. You MUST respond ONLY with valid JSON. Do not include any explanatory text, markdown formatting, or code fences. Return pure JSON only.",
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
        temperature: 0.3,
      });
      
      const rawText = await getResponseText(response);
      lastRawText = rawText;
      const jsonText = extractJsonFromText(rawText);

      if (!jsonText || jsonText.trim().length === 0) {
        throw new Error("Empty response from AI");
      }

      try {
        const data = JSON.parse(jsonText);
        
        // Validate the structure
        if (typeof data !== "object" || Array.isArray(data) || data === null) {
          throw new Error("Expected JSON object but got: " + (data === null ? "null" : Array.isArray(data) ? "array" : typeof data));
        }
        
        if (!data.title || !data.explanation) {
          throw new Error("Missing required fields: title or explanation");
        }

        res.status(200).json(data);
        return; // Success, exit retry loop
      } catch (parseError) {
        lastError = parseError;
        // If this is the last attempt, return error
        if (attempt === MAX_RETRIES) {
          return res.status(502).json({
            message: "Failed to generate explanation",
            error:
              "AI returned an unexpected format (not valid JSON). Try again, or rephrase your question.",
            details: {
              parseError: parseError?.message,
              preview: String(rawText || "").slice(0, 1000),
              extractedJson: String(jsonText || "").slice(0, 1000),
              attempts: attempt + 1,
            },
          });
        }
        // Otherwise, continue to retry
        continue;
      }
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES) {
        return res.status(500).json({
          message: "Failed to generate explanation",
          error: error.message,
        });
      }
      // Wait a bit before retrying
      await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
};

module.exports = {
  generateInterviewQuestions,
  generateConceptExplanation,
};
