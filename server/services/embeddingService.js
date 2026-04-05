const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");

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

    await axios.post(
      "http://localhost:8000/embed",
      formData,
      {
        headers: formData.getHeaders(),
      }
    );

    console.log("Embeddings created:", documentId);

  } catch (error) {
    console.error("Embedding error:", error.message);
    throw error;
  }
};

module.exports = { processFileEmbeddings };