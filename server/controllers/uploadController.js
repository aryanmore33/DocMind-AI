const { createDocument } = require("../models/documentModel");
const { processFileEmbeddings } = require("../services/embeddingService");

const uploadDocument = async (req, res) => {
  try {
    const file = req.file;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    const { originalname, mimetype, size, path } = file;

    let fileType = "pdf";
    if (mimetype.includes("csv")) fileType = "csv";

    const document = await createDocument({
      fileName: originalname,
      fileType,
      fileSize: size,
    });

    await processFileEmbeddings({
      documentId: document.id,
      filePath: path,
      fileType,
    });

    res.json({
      success: true,
      documentId: document.id,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Upload failed",
    });
  }
};

module.exports = { uploadDocument };