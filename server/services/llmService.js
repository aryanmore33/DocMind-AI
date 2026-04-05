const axios = require("axios");

const generateResponse = async (context, question) => {
  try {
    // For now, using a simple concatenation. In production, you'd use OpenAI, Anthropic, etc.
    const prompt = `
Based on the following context from a document, please answer the user's question.

Context:
${context}

Question: ${question}

Answer:
`;

    // Placeholder response - replace with actual LLM call
    const response = `Based on the document content, here's what I found relevant to your question "${question}":

${context.substring(0, 500)}...

(This is a placeholder response. Please integrate with your preferred LLM API like OpenAI, Anthropic, or local models.)`;

    return response;
  } catch (error) {
    console.error("LLM service error:", error.message);
    throw error;
  }
};

module.exports = { generateResponse };