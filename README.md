# DocMind-AI RAG System

A document chat system using RAG (Retrieval-Augmented Generation) with local embeddings and PostgreSQL + pgvector.

## Tech Stack

- **Backend**: Node.js (Express)
- **Database**: PostgreSQL + pgvector
- **Embeddings**: Python FastAPI microservice with all-MiniLM-L6-v2
- **Frontend**: React (planned)

## Database Schema

The system uses the following tables:

- `documents`: Stores uploaded document metadata
- `document_chunks`: Stores text chunks from documents
- `embeddings`: Stores vector embeddings (384 dimensions for all-MiniLM-L6-v2)
- `chat_sessions`: Chat session management
- `chat_messages`: Chat history

## Setup Instructions

### 1. Database Setup

1. Install PostgreSQL and enable pgvector extension
2. Create a database and run the schema:

```bash
psql -d your_database -f database_schema.sql
```

3. Set environment variables in `.env`:
```
PGHOST=localhost
PGPORT=5432
PGDATABASE=your_db
PGUSER=your_user
PGPASSWORD=your_password
PORT=4000
```

### 2. Node.js Backend

```bash
cd server
npm install
npm start
```

### 3. Python Embedding Service

```bash
cd server/python
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000
```

### 4. Frontend Setup

```bash
cd client
npm install
npm run dev
```
Frontend will run on http://localhost:5173

## API Endpoints

### Upload Document
```
POST /api/upload/document
Content-Type: multipart/form-data

- file: PDF or CSV file
```

Response:
```json
{
  "success": true,
  "documentId": "uuid"
}
```

### Create Chat Session
```
POST /api/chat/session
Content-Type: application/json

{
  "documentId": "uuid"
}
```

Response:
```json
{
  "success": true,
  "sessionId": "uuid"
}
```

### Ask Question
```
POST /api/chat/ask
Content-Type: application/json

{
  "sessionId": "uuid",
  "question": "What is this document about?"
}
```

Response:
```json
{
  "success": true,
  "answer": "Generated response...",
  "context": [...]
}
```

### Get Chat Messages
```
GET /api/chat/messages/:sessionId
```

## Frontend Features

### Document Upload
- File input with drag-and-drop styling
- Support for PDF and CSV files
- Upload progress indicator
- List of uploaded documents

### Chat Interface
- Real-time question input
- Message history with user/assistant distinction
- Loading states during processing
- Auto-scroll to latest messages
- Display of retrieved chunks (optional)

### Session Management
- Automatic session creation after document upload
- Persistent chat history
- Clean UI with Tailwind CSS

## Workflow

1. **Upload**: File → Node API → Python `/embed` → Store chunks & vectors
2. **Query**: Question → Generate embedding → Similarity search → LLM response

## Architecture

```
Frontend → Node.js API → PostgreSQL (pgvector)
                    ↓
              Python FastAPI (embeddings)
```

## Key Features

- Local embeddings (no API costs)
- Cosine similarity search
- Chat session management
- Support for PDF and CSV files
- Chunked document processing

## Development Notes

- Embedding dimension: 384 (all-MiniLM-L6-v2)
- Chunk size: 500 characters
- Top-k retrieval: 5 similar chunks
- LLM integration: Placeholder (integrate OpenAI/Anthropic/etc.)