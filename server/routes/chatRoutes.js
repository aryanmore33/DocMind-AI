const express = require("express");
const { createSession, askQuestion, getMessages } = require("../controllers/chatController");

const router = express.Router();

// Create a new chat session
router.post("/session", createSession);

// Ask a question
router.post("/ask", askQuestion);

// Get chat messages for a session
router.get("/messages/:sessionId", getMessages);

module.exports = router;