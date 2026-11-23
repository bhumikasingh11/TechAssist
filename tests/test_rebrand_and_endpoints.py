import sys
import io
import os
from pathlib import Path

# Force UTF-8 on Windows stdout
if hasattr(sys.stdout, "buffer"):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

# Add project root to path
BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

print("=== TEST 1: Health Check ===")
res_health = client.get("/api/health")
print("GET /api/health:", res_health.status_code, res_health.json())
assert res_health.status_code == 200
assert res_health.json()["service"] == "Tech Assist"

print("\n=== TEST 2: Knowledge Base Document List ===")
res_docs = client.get("/api/documents")
print("GET /api/documents:", res_docs.status_code)
docs_data = res_docs.json()
print(f"Total documents returned: {docs_data.get('count')}")
for d in docs_data.get("documents", [])[:3]:
    print(f" - {d['filename']} ({d['file_type']}) | Status: {d['status']} | Chunks: {d['chunks']}")
assert res_docs.status_code == 200
assert "documents" in docs_data

print("\n=== TEST 3: Web Page Template & Rebranding ===")
res_home = client.get("/")
print("GET /:", res_home.status_code)
html = res_home.text
assert "Tech Assist" in html
assert "AtlasWorks" in html
assert "Your intelligent workplace. One conversation away." in html
assert "FDE Project" not in html
assert "NovaRetail" not in html
print("Verified: 'Tech Assist', 'AtlasWorks' and new tagline are present! Old 'FDE Project' and 'NovaRetail' branding completely removed.")

print("\n=== TEST 4: Chat Flow (Direct Greeting) ===")
res_chat_greeting = client.post("/api/chat", json={"question": "Hello"})
print("POST /api/chat (Hello):", res_chat_greeting.status_code)
data_greeting = res_chat_greeting.json()
print("Source used:", data_greeting.get("source_used"))
print("Answer:", data_greeting.get("answer")[:80])
assert res_chat_greeting.status_code == 200
assert data_greeting["source_used"] == "direct"

print("\n=== TEST 5: Chat Flow (Private KB Question) ===")
res_chat_kb = client.post("/api/chat", json={"question": "How do I connect to the company VPN from home?"})
print("POST /api/chat (VPN):", res_chat_kb.status_code)
data_kb = res_chat_kb.json()
print("Source used:", data_kb.get("source_used"))
print("Trace steps:", len(data_kb.get("trace", [])))
print("Answer snippet:", data_kb.get("answer", "")[:120])
assert res_chat_kb.status_code == 200
assert data_kb["source_used"] == "private_kb"

print("\n=== TEST 6: Ingest Auth Guard ===")
res_ingest_no_key = client.post(
    "/api/ingest",
    files={"file": ("test.txt", b"sample content", "text/plain")},
    headers={"X-Admin-Key": "wrong-key"}
)
print("POST /api/ingest (Wrong Key):", res_ingest_no_key.status_code)
assert res_ingest_no_key.status_code == 401

print("\n=== ALL REBRANDING & API TESTS PASSED! ===")
