const { createChatSession, createChatMessage, getChatMessages } = require("../models/chatModel");
const { generateEmbedding } = require("../services/vectorService");
const { findSimilarEmbeddings } = require("../models/embeddingModel");
const { generateResponse } = require("../services/llmService");

const createSession = async (req, res) => {
  try {
    const { documentId } = req.body;

    if (!documentId) {
      return res.status(400).json({
        success: false,
        message: "documentId is required",
      });
    }

    const session = await createChatSession(documentId);

    res.json({
      success: true,
      sessionId: session.id,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to create session",
    });
  }
};

const askQuestion = async (req, res) => {
  try {
    const { sessionId, question } = req.body;

    if (!sessionId || !question) {
      return res.status(400).json({
        success: false,
        message: "sessionId and question are required",
      });
    }

    // Save user message
    await createChatMessage({
      sessionId,
      role: "user",
      message: question,
    });

    // Generate embedding for the question
    const queryEmbedding = await generateEmbedding(question);

    // Find similar chunks
    const similarChunks = await findSimilarEmbeddings(queryEmbedding, 5);

    // Combine context from similar chunks
    const context = similarChunks
      .map(chunk => chunk.content)
      .join("\n\n");

    // Generate response using LLM
    const answer = await generateResponse(context, question);

    // Save assistant message
    await createChatMessage({
      sessionId,
      role: "assistant",
      message: answer,
    });

    res.json({
      success: true,
      answer,
      context: similarChunks,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to process question",
    });
  }
};

const getMessages = async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: "sessionId is required",
      });
    }

    const messages = await getChatMessages(sessionId);

    res.json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to get messages",
    });
  }
};

module.exports = { createSession, askQuestion, getMessages };