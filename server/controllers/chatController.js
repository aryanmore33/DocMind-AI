const { createChatSession, createChatMessage, getChatMessages } = require("../models/chatModel");
const { generateEmbedding, searchSimilarChunks } = require("../services/vectorService");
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

    // Validate session UUID format
    if (!sessionId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      return res.status(400).json({
        success: false,
        message: "Invalid session ID format",
      });
    }

    // Save user message
    await createChatMessage({
      sessionId,
      role: "user",
      message: question,
    });

    // Generate embedding for the question
    console.log(`Generating embedding for question: "${question}"`);
    const queryEmbedding = await generateEmbedding(question);
    console.log(`Generated embedding with ${queryEmbedding.length} dimensions`);

    // Find similar chunks using vector search
    console.log(`Searching for similar chunks...`);
    const similarChunks = await searchSimilarChunks(queryEmbedding, 5);
    console.log(`Found ${similarChunks.length} similar chunks`);

    // Generate response using retrieved chunks
    const answer = await generateResponse(similarChunks, question);

    // Save assistant message
    await createChatMessage({
      sessionId,
      role: "assistant",
      message: answer,
    });

    // Return response with chunks formatted for frontend
    res.json({
      success: true,
      answer,
      chunks: similarChunks.map(chunk => ({
        chunk_text: chunk.content || chunk.chunk_text,
        embedding: chunk.embedding,
        chunk_id: chunk.chunk_id
      })),
    });
  } catch (error) {
    console.error("Ask question error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process question: " + error.message,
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