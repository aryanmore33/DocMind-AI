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

    if (!Array.isArray(chunks)) {
      throw new Error("Invalid response from embedding service: chunks array missing");
    }

    if (chunks.length === 0) {
      console.warn(`Python service returned 0 chunks for document ${documentId}. Response:`, response.data);
    }

    let storedCount = 0;

    for (let i = 0; i < chunks.length; i++) {
      const { text, embedding } = chunks[i] || {};
      const trimmedText = typeof text === "string" ? text.trim() : "";

      if (!text) {
        console.warn(`Skipping null/undefined chunk at index ${i} for document ${documentId}`);
        continue;
      }

      if (!trimmedText) {
        console.warn(`Skipping empty/whitespace chunk at index ${i} for document ${documentId}`);
        continue;
      }

      if (!embedding || !Array.isArray(embedding)) {
        console.warn(`Skipping chunk at index ${i}: missing or invalid embedding for document ${documentId}`);
        continue;
      }

      const chunk = await createChunk({
        documentId,
        chunkIndex: i,
        content: trimmedText,
      });

      await createEmbedding({
        chunkId: chunk.id,
        embedding,
      });

      storedCount += 1;
    }

    console.log(`Processed ${storedCount} valid chunks for document:`, documentId);
  } catch (error) {
    console.error("Embedding error:", error.message);
    throw error;
  }
};

module.exports = { processFileEmbeddings };