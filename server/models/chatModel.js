const { pool } = require("../config/pool");

const createChatSession = async (documentId) => {
  const query = `
    INSERT INTO chat_sessions (document_id)
    VALUES ($1)
    RETURNING id
  `;

  const result = await pool.query(query, [documentId]);
  return result.rows[0];
};

const createChatMessage = async ({
  sessionId,
  role,
  message,
}) => {
  const query = `
    INSERT INTO chat_messages (session_id, role, message)
    VALUES ($1, $2, $3)
    RETURNING id
  `;

  const result = await pool.query(query, [
    sessionId,
    role,
    message,
  ]);

  return result.rows[0];
};

const getChatMessages = async (sessionId) => {
  const query = `
    SELECT * FROM chat_messages
    WHERE session_id = $1
    ORDER BY created_at
  `;

  const result = await pool.query(query, [sessionId]);
  return result.rows;
};

module.exports = { createChatSession, createChatMessage, getChatMessages };