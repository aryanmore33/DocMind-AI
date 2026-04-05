const generateResponse = async (chunks, question) => {
  try {
    if (!chunks || chunks.length === 0) {
      return `I could not find relevant information in the document to answer your question: "${question}"`;
    }

    // Combine all chunk texts
    const context = chunks
      .map((chunk, idx) => `[Chunk ${idx + 1}] ${chunk.content || chunk.chunk_text}`)
      .join('\n\n');

    // Create a more natural response using the context
    const response = `Based on the uploaded document, here's what I found relevant to your question:

${context}

In summary, regarding your question "${question}": Based on the above information from the document, this appears to be the most relevant content related to your query.`;

    return response;
  } catch (error) {
    console.error("Error generating response:", error.message);
    throw error;
  }
};

module.exports = { generateResponse };