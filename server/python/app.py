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
    df = pd.read_csv(io.BytesIO(file_bytes))
    return df.to_string()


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
        text = read_csv(content)
    elif file.filename.endswith(".pdf"):
        text = read_pdf(content)
    else:
        return {"error": "Unsupported file"}

    chunks = chunk_text(text)

    embeddings = []

    for chunk in chunks:
        vector = model.encode(chunk).tolist()

        embeddings.append({
            "text": chunk,
            "embedding": vector
        })

    return {
        "chunks": embeddings
    }


@app.post("/embed-text")
async def embed_text(request: dict):
    text = request.get("text")
    if not text:
        return {"error": "No text provided"}

    vector = model.encode(text).tolist()

    return {
        "embedding": vector
    }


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

