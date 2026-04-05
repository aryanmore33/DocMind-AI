-- Migrate existing embeddings table to 384-dimension vectors.
-- Run this only if your current embeddings table was created with VECTOR(1536).

ALTER TABLE embeddings
  ALTER COLUMN embedding TYPE vector(384)
  USING embedding;
