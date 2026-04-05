const axios = require("axios");

const generateEmbedding = async (text) => {
  try {
    const response = await axios.post(
      "http://localhost:8000/embed-text",
      { text },
      {
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    return response.data.embedding;
  } catch (error) {
    console.error("Error generating embedding:", error.message);
    throw error;
  }
};

module.exports = { generateEmbedding };