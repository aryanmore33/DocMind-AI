const { pool } = require("../config/pool");

const createChunk = async ({
  documentId,
  chunkIndex,
  content,
}) => {
  const query = `
    INSERT INTO document_chunks (document_id, chunk_index, content)
    VALUES ($1, $2, $3)
    RETURNING id
  `;

  const result = await pool.query(query, [
    documentId,
    chunkIndex,
    content,
  ]);

  return result.rows[0];
};

const getChunksByDocumentId = async (documentId) => {
  const query = `
    SELECT * FROM document_chunks
    WHERE document_id = $1
    ORDER BY chunk_index
  `;

  const result = await pool.query(query, [documentId]);
  return result.rows;
};

module.exports = { createChunk, getChunksByDocumentId };