import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from app.core.config import get_settings

settings = get_settings()

def get_connection():
    db_file = Path(settings.audit_db_path)
    db_file.parent.mkdir(parents=True, exist_ok=True)
    return sqlite3.connect(settings.audit_db_path)

def init_db() -> None:
    con = get_connection()
    con.execute(
        """CREATE TABLE IF NOT EXISTS query_audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            question TEXT NOT NULL,
            source_used TEXT NOT NULL,
            trace_json TEXT NOT NULL
        )"""
    )
    con.execute(
        """CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT UNIQUE NOT NULL,
            file_type TEXT NOT NULL,
            upload_date TEXT NOT NULL,
            status TEXT NOT NULL,
            chunks INTEGER NOT NULL,
            namespace TEXT NOT NULL
        )"""
    )
    con.commit()
    con.close()
    sync_existing_documents()

def write_audit(question: str, source_used: str, trace: list[str]) -> None:
    con = get_connection()
    con.execute(
        "INSERT INTO query_audit(created_at, question, source_used, trace_json) VALUES (?, ?, ?, ?)",
        (datetime.now(timezone.utc).isoformat(), question, source_used, json.dumps(trace)),
    )
    con.commit()
    con.close()

def record_document(filename: str, file_type: str, chunks: int, namespace: str, upload_date: str = None) -> None:
    if not upload_date:
        upload_date = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
    con = get_connection()
    con.execute(
        """INSERT INTO documents (filename, file_type, upload_date, status, chunks, namespace)
           VALUES (?, ?, ?, 'Indexed', ?, ?)
           ON CONFLICT(filename) DO UPDATE SET
             upload_date=excluded.upload_date,
             chunks=excluded.chunks,
             namespace=excluded.namespace,
             status='Indexed'
        """,
        (filename, file_type.upper(), upload_date, chunks, namespace)
    )
    con.commit()
    con.close()

def get_all_documents() -> list[dict]:
    con = get_connection()
    con.row_factory = sqlite3.Row
    cur = con.cursor()
    cur.execute("SELECT id, filename, file_type, upload_date, status, chunks, namespace FROM documents ORDER BY id DESC")
    rows = cur.fetchall()
    docs = [dict(r) for r in rows]
    con.close()
    return docs

def sync_existing_documents() -> None:
    """Safely synchronizes existing files from uploads and sample_kb without duplicates."""
    try:
        con = get_connection()
        cur = con.cursor()
        
        # Check files in uploads
        uploads_dir = Path(settings.upload_dir)
        if uploads_dir.exists():
            for f in uploads_dir.glob("*"):
                if f.is_file():
                    stat = f.stat()
                    mtime = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).strftime("%Y-%m-%d %H:%M")
                    ext = f.suffix.replace(".", "").upper() or "TXT"
                    # Default chunk estimate based on size if not recorded
                    est_chunks = max(1, int(stat.st_size / 600))
                    cur.execute(
                        """INSERT OR IGNORE INTO documents (filename, file_type, upload_date, status, chunks, namespace)
                           VALUES (?, ?, ?, 'Indexed', ?, ?)""",
                        (f.name, ext, mtime, est_chunks, settings.pinecone_namespace)
                    )

        # Check sample KB files
        sample_dir = Path(settings.sample_kb_dir)
        if sample_dir.exists():
            for f in sample_dir.glob("*"):
                if f.is_file():
                    stat = f.stat()
                    mtime = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).strftime("%Y-%m-%d %H:%M")
                    ext = f.suffix.replace(".", "").upper() or "MD"
                    est_chunks = max(1, int(stat.st_size / 600))
                    cur.execute(
                        """INSERT OR IGNORE INTO documents (filename, file_type, upload_date, status, chunks, namespace)
                           VALUES (?, ?, ?, 'Indexed', ?, ?)""",
                        (f.name, ext, mtime, est_chunks, settings.pinecone_namespace)
                    )

        con.commit()
        con.close()
    except Exception:
        pass
