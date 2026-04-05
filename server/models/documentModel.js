const { pool } = require("../config/pool");

const createDocument = async ({
  fileName,
  fileType,
  fileSize,
}) => {
  const query = `
    INSERT INTO documents (file_name, file_type, file_size)
    VALUES ($1, $2, $3)
    RETURNING id
  `;

  const result = await pool.query(query, [
    fileName,
    fileType,
    fileSize,
  ]);

  return result.rows[0];
};

module.exports = { createDocument };