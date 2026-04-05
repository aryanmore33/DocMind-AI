const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const { createChunk } = require("../models/chunkModel");
const { createEmbedding } = require("../models/embeddingModel");

const processFileEmbeddings = async ({
  documentId,
  filePath,
  fileType,
}) => {
  try {
    const formData = new FormData();

    formData.append("file", fs.createReadStream(filePath));
    formData.append("documentId", documentId);
    formData.append("fileType", fileType);

    const response = await axios.post(
      "http://localhost:8000/embed",
      formData,
      {
        headers: formData.getHeaders(),
      }
    );

    const { chunks } = response.data;

    // Store each chunk and its embedding
    for (let i = 0; i < chunks.length; i++) {
      const { text, embedding } = chunks[i];

      // Create chunk
      const chunk = await createChunk({
        documentId,
        chunkIndex: i,
        content: text,
      });

      // Create embedding for this chunk
      await createEmbedding({
        chunkId: chunk.id,
        embedding,
      });
    }

    console.log(`Processed ${chunks.length} chunks for document:`, documentId);

  } catch (error) {
    console.error("Embedding error:", error.message);
    throw error;
  }
};

module.exports = { processFileEmbeddings };