import sys
import os
from pathlib import Path

# Ensure project root is in sys.path
BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from app.core.config import get_settings
settings = get_settings()

print("=== TEST 1: Config & Groq Connectivity ===")
from app.rag.workflow import llm
m = llm()
res = m.invoke("Respond with: 'Groq GPT-OSS 120B Connected'")
print("Groq response:", res.content.strip())

print("\n=== TEST 2: FastEmbed Embeddings ===")
from app.rag.vectorstore import get_embeddings, get_embedding_dimension
emb = get_embeddings()
vec = emb.embed_query("Company VPN policy")
dim = len(vec)
print(f"FastEmbed dimension: {dim} (expected {get_embedding_dimension()})")
assert dim == 384, f"Dimension mismatch: {dim} != 384"

print("\n=== TEST 3: Pinecone Index & Ingestion ===")
from app.rag.vectorstore import ensure_index, add_documents, get_retriever
idx = ensure_index()
print("Pinecone index connection successful")

# Ingest sample KB
from app.services.ingestion import load_file, chunk_documents
folder = Path(settings.sample_kb_dir)
files = [p for p in folder.iterdir() if p.is_file()]
all_docs = []
for p in files:
    all_docs.extend(load_file(p))
chunks = chunk_documents(all_docs)
print(f"Loading {len(files)} files -> {len(chunks)} chunks...")
ids = add_documents(chunks[:5])
print(f"Indexed chunks into Pinecone. Created IDs: {len(ids)}")

print("\n=== TEST 4: Semantic Retrieval ===")
retriever = get_retriever()
retrieved = retriever.invoke("How do I connect to VPN?")
print(f"Retrieved {len(retrieved)} documents from Pinecone.")
if retrieved:
    print(f"Top doc snippet: {retrieved[0].page_content[:150]}...")

print("\n=== TEST 5: Full LangGraph Agentic RAG Workflow ===")
from app.rag.workflow import ask

# A. Direct greeting
res_direct = ask("Hello there!")
print(f"Greeting -> Source: {res_direct['source_used']} | Answer: {res_direct['answer'][:80]}")

# B. Internal KB question
res_kb = ask("How do I connect to the company VPN from home?")
print(f"KB Question -> Source: {res_kb['source_used']} | Trace: {res_kb['trace']}")
print(f"KB Answer snippet: {res_kb['answer'][:150]}...")

# C. Web search fallback question
res_web = ask("What is the latest Microsoft Teams outage status?")
print(f"Web Question -> Source: {res_web['source_used']} | Citations: {len(res_web['citations'])}")

print("\n=== TEST 6: FastAPI Endpoints ===")
from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)

health_res = client.get("/api/health")
print(f"GET /api/health: {health_res.status_code} -> {health_res.json()}")
assert health_res.status_code == 200

# Test admin authentication on /api/ingest without key
auth_fail = client.post(
    "/api/ingest",
    files={"file": ("test.txt", b"Test document content", "text/plain")}
)

print(f"POST /api/ingest without key: {auth_fail.status_code} (expected 401)")
assert auth_fail.status_code == 401

print("\n=== ALL MIGRATION TESTS PASSED SUCCESSFULLY! ===")
