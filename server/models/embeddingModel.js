const { pool } = require("../config/pool");

const createEmbedding = async ({
  chunkId,
  embedding,
}) => {
  const query = `
    INSERT INTO embeddings (chunk_id, embedding)
    VALUES ($1, $2)
    RETURNING id
  `;

  // Format embedding as pgvector string: '[1.0,2.0,...]'
  const embeddingString = `[${embedding.join(',')}]`;

  const result = await pool.query(query, [
    chunkId,
    embeddingString,
  ]);

  return result.rows[0];
};

const findSimilarEmbeddings = async (queryEmbedding, limit = 5) => {
  const query = `
    SELECT 
      dc.content,
      e.embedding,
      dc.id as chunk_id
    FROM embeddings e
    JOIN document_chunks dc ON dc.id = e.chunk_id
    ORDER BY e.embedding <=> $1
    LIMIT $2
  `;

  // Format query embedding as pgvector string
  const queryEmbeddingString = `[${queryEmbedding.join(',')}]`;

  const result = await pool.query(query, [
    queryEmbeddingString,
    limit
  ]);

  // Format rows to include chunk_text for frontend compatibility
  return result.rows.map(row => ({
    content: row.content,
    chunk_text: row.content,  // For frontend compatibility
    embedding: row.embedding,
    chunk_id: row.chunk_id
  }));
};

module.exports = { createEmbedding, findSimilarEmbeddings };