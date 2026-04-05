const axios = require("axios");
const { findSimilarEmbeddings } = require("../models/embeddingModel");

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

const searchSimilarChunks = async (queryEmbedding, limit = 5) => {
  try {
    const similarChunks = await findSimilarEmbeddings(queryEmbedding, limit);
    return similarChunks;
  } catch (error) {
    console.error("Error searching similar chunks:", error.message);
    throw error;
  }
};

module.exports = { generateEmbedding, searchSimilarChunks };