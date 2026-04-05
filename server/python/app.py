from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import PyPDF2
import io
import numpy as np

from sentence_transformers import SentenceTransformer

# load local embedding model
model = SentenceTransformer("all-MiniLM-L6-v2")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def chunk_text(text, chunk_size=500):
    chunks = []
    for i in range(0, len(text), chunk_size):
        chunks.append(text[i:i+chunk_size])
    return chunks


def read_csv(file_bytes):
    """Parse CSV and return list of formatted rows as chunks."""
    df = pd.read_csv(io.BytesIO(file_bytes))
    chunks = []
    
    for idx, row in df.iterrows():
        # Format each row as "Name: value, Email: value, ..."
        row_dict = row.to_dict()
        formatted_row = ", ".join([
            f"{key}: {value}" for key, value in row_dict.items() 
            if pd.notna(value)
        ])
        
        if formatted_row.strip():
            chunks.append(formatted_row)
    
    return chunks  # Return list of formatted rows, not a single string


def read_pdf(file_bytes):
    reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
    text = ""
    for page in reader.pages:
        t = page.extract_text()
        if t:
            text += t + "\n"
    return text


@app.post("/embed")
async def embed(file: UploadFile = File(...)):
    content = await file.read()

    if file.filename.endswith(".csv"):
        # For CSV: read_csv returns list of formatted rows
        chunks = read_csv(content)
        is_csv = True
    elif file.filename.endswith(".pdf"):
        # For PDF: read_pdf returns text, then chunk it
        text = read_pdf(content)
        chunks = chunk_text(text)
        is_csv = False
    else:
        return {"error": "Unsupported file"}

    if not chunks or len(chunks) == 0:
        return {
            "error": "No chunks extracted from file",
            "chunks": []
        }

    embeddings = []

    for chunk in chunks:
        if not chunk or len(chunk.strip()) == 0:
            continue
            
        vector = model.encode(chunk).tolist()

        embeddings.append({
            "text": chunk,
            "embedding": vector
        })

    if len(embeddings) == 0:
        return {
            "error": "No valid embeddings generated",
            "chunks": []
        }

    return {
        "chunks": embeddings,
        "message": f"Generated {len(embeddings)} embeddings"
    }


@app.post("/embed-text")
async def embed_text(payload: dict):
    text = payload.get("text")
    if not text or len(text.strip()) == 0:
        return {"error": "No text provided", "embedding": []}

    try:
        vector = model.encode(text).tolist()
        return {
            "embedding": vector,
            "message": f"Generated embedding with {len(vector)} dimensions"
        }
    except Exception as e:
        return {"error": str(e), "embedding": []}


# from fastapi import FastAPI, UploadFile, File
# from fastapi.middleware.cors import CORSMiddleware
# from dotenv import load_dotenv
# import pandas as pd
# import PyPDF2
# import io
# import os
# from openai import OpenAI

# load_dotenv()
# client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
# print("KEY:", os.getenv("OPENAI_API_KEY"))

# app = FastAPI()

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )



# def chunk_text(text, chunk_size=500):
#     chunks = []
#     for i in range(0, len(text), chunk_size):
#         chunks.append(text[i:i+chunk_size])
#     return chunks


# def read_csv(file_bytes):
#     df = pd.read_csv(io.BytesIO(file_bytes))
#     return df.to_string()


# def read_pdf(file_bytes):
#     reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
#     text = ""
#     for page in reader.pages:
#         text += page.extract_text() + "\n"
#     return text


# @app.post("/embed")
# async def embed(file: UploadFile = File(...)):
#     content = await file.read()

#     if file.filename.endswith(".csv"):
#         text = read_csv(content)
#     elif file.filename.endswith(".pdf"):
#         text = read_pdf(content)
#     else:
#         return {"error": "Unsupported file"}

#     chunks = chunk_text(text)

#     embeddings = []

#     for chunk in chunks:
#         response = client.embeddings.create(
#             model="text-embedding-3-small",
#             input=chunk
#         )
#         embeddings.append({
#             "text": chunk,
#             "embedding": response.data[0].embedding
#         })

#     return {
#         "chunks": embeddings
#     }

