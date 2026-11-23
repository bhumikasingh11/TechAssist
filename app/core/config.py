from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]

class Settings(BaseSettings):
    app_name: str = "Tech Assist"
    app_env: str = "development"

    # Groq LLM Configuration
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_base_url: str = "https://api.groq.com/openai/v1"

    # Optional / Fallback
    openai_api_key: str = ""
    openai_model: str = ""

    # Embedding Configuration (FastEmbed local ONNX)
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dimension: int = 384
    fastembed_cache_dir: str = str(BASE_DIR / "data" / "cache" / "fastembed")

    # External Search & Vector DB
    tavily_api_key: str = ""
    pinecone_api_key: str = ""
    pinecone_index_name: str = "tech-assist-bhumika-2026"
    pinecone_namespace: str = "company-it-kb"

    # RAG & Application Settings
    top_k: int = 4
    max_retries: int = 1
    admin_api_key: str = "change-me"
    audit_db_path: str = str(BASE_DIR / "data" / "audit.db")
    upload_dir: str = str(BASE_DIR / "uploads")
    sample_kb_dir: str = str(BASE_DIR / "data" / "sample_kb")

    model_config = SettingsConfigDict(env_file=str(BASE_DIR / ".env"), extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
