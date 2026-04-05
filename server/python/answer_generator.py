import os
import re
import json
import psycopg2
from psycopg2.extras import execute_values
import pandas as pd
from sentence_transformers import SentenceTransformer
from gpt4all import GPT4All
from typing import List
from pathlib import Path
from PyPDF2 import PdfReader

# ------------------- CONFIG -------------------
DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'port': os.getenv('DB_PORT', '5432'),
    'database': os.getenv('DB_NAME', 'docmind'),
    'user': os.getenv('DB_USER', 'postgres'),
    'password': os.getenv('DB_PASSWORD', 'password')
}

CHUNK_SIZE = 500  # characters per chunk

# Initialize models globally
embedding_model = None
llm_model = None

# ------------------- DATABASE -------------------
def get_db_connection():
    return psycopg2.connect(**DB_CONFIG)

# ------------------- MODEL INIT -------------------
def initialize_models():
    global embedding_model, llm_model
    if embedding_model is None:
        print("Loading embedding model...")
        embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
    if llm_model is None:
        print("Loading GPT4All-J LLM model...")
        # GPT4All-J is a more capable open-source model for reasoning
        llm_model = GPT4All("gpt4all-j-v1.3-groovy.bin")

# ------------------- FILE PROCESSING -------------------
def extract_text_from_pdf(pdf_path: str) -> str:
    reader = PdfReader(pdf_path)
    text = ""
    for page in reader.pages:
        text += page.extract_text() + "\n"
    return text.strip()

def extract_text_from_csv(csv_path: str) -> str:
    df = pd.read_csv(csv_path)
    # Convert each row into a text chunk
    rows_as_text = df.astype(str).agg(' | '.join, axis=1)
    return "\n".join(rows_as_text)

def chunk_text(text: str, chunk_size: int = CHUNK_SIZE) -> List[str]:
    chunks = []
    for i in range(0, len(text), chunk_size):
        chunks.append(text[i:i+chunk_size])
    return chunks

# ------------------- EMBEDDING STORAGE -------------------
def store_embeddings(chunks: List[str]):
    if embedding_model is None:
        raise ValueError("Embedding model not initialized")
    embeddings = embedding_model.encode(chunks).tolist()
    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            # Prepare batch insert into embeddings table
            records = [(chunk, emb) for chunk, emb in zip(chunks, embeddings)]
            execute_values(cur,
                "INSERT INTO document_chunks (content, embedding) VALUES %s",
                records
            )
        conn.commit()
    finally:
        conn.close()

# ------------------- RETRIEVE CHUNKS -------------------
def retrieve_relevant_chunks(question: str, top_k: int = 5) -> List[str]:
    """
    Retrieve the most relevant document chunks from PostgreSQL using cosine similarity search.
    
    Args:
        question (str): The user's question
        top_k (int): Number of top similar chunks to retrieve
        
    Returns:
        List[str]: List of relevant chunk texts
    """
    if embedding_model is None:
        raise ValueError("Embedding model not initialized. Call initialize_models() first.")
    
    question_embedding = embedding_model.encode(question).tolist()
    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            # Query using pgvector cosine similarity
            cur.execute("""
                SELECT content
                FROM document_chunks
                ORDER BY embedding <=> %s::vector
                LIMIT %s
            """, (question_embedding, top_k))
            results = cur.fetchall()
            chunks = [row[0] for row in results]
            return chunks if chunks else []
    except Exception as e:
        print(f"Error retrieving chunks: {e}")
        return []
    finally:
        conn.close()

# ------------------- CHUNK AGGREGATION -------------------
def aggregate_chunks(chunks: List[str]) -> str:
    """
    Deduplicate and intelligently aggregate document chunks.
    
    Args:
        chunks (List[str]): List of chunk texts
        
    Returns:
        str: Aggregated context string
    """
    if not chunks:
        return ""
    
    # Deduplicate chunks while preserving order
    deduplicated = list(dict.fromkeys(chunks))
    
    # Limit to 5 chunks to maintain reasonable context window
    deduplicated = deduplicated[:5]
    
    # Join chunks with clear separators for GPT4All reasoning
    aggregated = "\n\n---\n\n".join(deduplicated)
    
    return aggregated

# ------------------- NUMERIC AGGREGATION -------------------
def perform_numeric_aggregation(question: str, chunks: List[str]) -> str:
    """
    Attempt to perform numeric calculations for questions about totals, counts, or aggregations.
    Returns empty string if question is not numeric in nature.
    
    Args:
        question (str): The user's question
        chunks (List[str]): List of chunk texts
        
    Returns:
        str: Numeric answer if applicable, empty string otherwise
    """
    numeric_keywords = ['total', 'sum', 'amount', 'how much', 'count', 'how many', 'average', 'avg']
    question_lower = question.lower()
    
    if not any(keyword in question_lower for keyword in numeric_keywords):
        return ""
    
    # Extract all numeric values from chunks
    numbers = []
    for chunk in chunks:
        numeric_values = re.findall(r'\d+\.?\d*', chunk)
        numbers.extend([float(val) for val in numeric_values])
    
    if not numbers:
        return ""
    
    # Calculate aggregate based on question type
    if 'average' in question_lower or 'avg' in question_lower:
        result = sum(numbers) / len(numbers) if numbers else 0
        return f"Average: {result:.2f}"
    elif 'count' in question_lower or 'how many' in question_lower:
        return f"Count: {len(numbers)}"
    else:  # Default to sum/total
        total = sum(numbers)
        return f"Total: {total:.2f}"

# ------------------- ANSWER GENERATION -------------------
def generate_answer_from_chunks(question: str, chunks: List[str]) -> dict:
    """
    Generate a concise, accurate answer from document chunks using GPT4All-J with reasoning.
    
    This function:
    1. Deduplicates chunks
    2. Aggregates them intelligently
    3. Uses step-by-step reasoning in the prompt
    4. Returns structured JSON response
    
    Args:
        question (str): The user's question
        chunks (List[str]): List of chunk texts from the database
        
    Returns:
        dict: Response with success flag, answer, and retrieved chunks
    """
    try:
        # Deduplicate chunks
        deduplicated_chunks = list(dict.fromkeys(chunks))[:5]
        
        if not deduplicated_chunks:
            return {
                "success": False,
                "answer": "No information available.",
                "retrieved_chunks": []
            }
        
        # Try numeric aggregation first (for totals, counts, etc.)
        numeric_answer = perform_numeric_aggregation(question, deduplicated_chunks)
        if numeric_answer:
            return {
                "success": True,
                "answer": numeric_answer,
                "retrieved_chunks": deduplicated_chunks
            }
        
        # Aggregate chunks intelligently
        context = aggregate_chunks(deduplicated_chunks)
        
        # Construct prompt with step-by-step reasoning for GPT4All-J
        prompt = f"""You are a knowledgeable assistant. Answer the following question based ONLY on the provided context.

Step 1: Read and understand the context carefully.
Step 2: Identify the key information relevant to the question.
Step 3: Extract the specific answer from the context.
Step 4: If the context does not contain relevant information to answer the question, respond with "No information available."

Context:
{context}

Question: {question}

Answer: (be concise and precise)"""
        
        if llm_model is None:
            raise ValueError("LLM model not initialized. Call initialize_models() first.")
        
        # Generate answer using GPT4All-J with low temperature for factual accuracy
        answer = llm_model.generate(
            prompt,
            max_tokens=256,
            temp=0.2  # Low temperature for factual, consistent answers
        ).strip()
        
        # Post-process answer
        answer = answer.strip()
        
        # If answer is empty or contains error markers, return no information
        if not answer or "error" in answer.lower():
            answer = "No information available."
        
        return {
            "success": True,
            "answer": answer,
            "retrieved_chunks": deduplicated_chunks
        }
    
    except Exception as e:
        return {
            "success": False,
            "answer": f"No information available.",
            "retrieved_chunks": []
        }

# ------------------- UNIVERSAL GENERATE FUNCTION -------------------
def generate_answer(question: str, file_path: str = None) -> dict:
    """
    Main function to generate an answer for a question, optionally with a newly uploaded file.
    
    Process:
    1. Initialize models if not already loaded
    2. If file_path provided: extract text, chunk it, store embeddings
    3. If file_path not provided: retrieve similar chunks from database
    4. Generate answer using GPT4All-J with reasoning
    
    Args:
        question (str): The user's question
        file_path (str, optional): Path to a newly uploaded document (PDF or CSV)
        
    Returns:
        dict: Response with success, answer, and retrieved chunks
    """
    initialize_models()
    
    # Process uploaded file if provided
    if file_path:
        ext = Path(file_path).suffix.lower()
        if ext == ".pdf":
            text = extract_text_from_pdf(file_path)
        elif ext == ".csv":
            text = extract_text_from_csv(file_path)
        else:
            return {
                "success": False,
                "answer": "Unsupported file type. Please upload PDF or CSV.",
                "retrieved_chunks": []
            }
        
        chunks = chunk_text(text)
        store_embeddings(chunks)
    else:
        # Retrieve chunks from database
        chunks = retrieve_relevant_chunks(question, top_k=5)
    
    # Generate answer from chunks
    return generate_answer_from_chunks(question, chunks)

# ------------------- EXAMPLE USAGE -------------------
if __name__ == "__main__":
    initialize_models()
    
    # Example 1: Answer question from existing documents in database
    question = "What is the main topic discussed?"
    result = generate_answer(question)
    print("Example 1 - Question from database:")
    print(json.dumps(result, indent=2))
    print("\n" + "="*50 + "\n")
    
    # Example 2: Upload new file and ask a question
    # Uncomment to use with actual file:
    # result = generate_answer("What are the key points?", file_path="uploads/document.pdf")
    # print("Example 2 - Question from uploaded file:")
    # print(json.dumps(result, indent=2))