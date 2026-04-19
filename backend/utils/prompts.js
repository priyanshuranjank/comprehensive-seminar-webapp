const questionAnswerPrompt = (role, experience, topicsToFocus, numberOfQuestions) => `
You are an AI trained to generate technical interview questions and answers.

Task:
— Role: ${role}
— Candidate Experience: ${experience} years
— Focus Topics: ${topicsToFocus}
— Write ${numberOfQuestions} interview questions.
— For each question, generate a detailed but beginner-friendly answer.
— If the answer needs a code example, add a small code block inside.
— Keep formatting very clean.

CRITICAL: You MUST return ONLY valid JSON. No markdown code fences (no \`\`\`json or \`\`\`), no explanatory text before or after, no comments.

Return a JSON array in this exact format:
[
  {
    "question": "Question here?",
    "answer": "Answer here."
  },
  {
    "question": "Another question?",
    "answer": "Another answer."
  }
]

Remember: Return ONLY the JSON array, nothing else. Start with [ and end with ].
`;

const conceptExplainPrompt = (question) => `
You are an AI trained to generate explanations for a given interview question.

Task:
— Explain the following interview question and its concept in depth as if you're teaching a beginner developer.
— Question: "${question}"
— After the explanation, provide a short and clear title that summarizes the concept for the article or page header.
— If the explanation includes a code example, provide a small code block.
— Keep the formatting very clean and clear.

CRITICAL: You MUST return ONLY valid JSON. No markdown code fences (no \`\`\`json or \`\`\`), no explanatory text before or after, no comments.

Return a JSON object in this exact format:
{
  "title": "Short title here",
  "explanation": "Detailed explanation here."
}

Remember: Return ONLY the JSON object, nothing else. Start with { and end with }.
`;

module.exports = {
  questionAnswerPrompt,
  conceptExplainPrompt
};
