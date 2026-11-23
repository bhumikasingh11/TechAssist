import time
import logging
from pathlib import Path
from pinecone import Pinecone, ServerlessSpec
from langchain_community.embeddings import FastEmbedEmbeddings
from langchain_pinecone import PineconeVectorStore
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_embeddings = None
_vectorstore = None

EMBEDDING_DIMENSIONS = {
    "baai/bge-small-en-v1.5": 384,
    "bge-small-en-v1.5": 384,
    "all-minilm-l6-v2": 384,
    "sentence-transformers/all-minilm-l6-v2": 384,
    "text-embedding-3-small": 1536,
    "text-embedding-3-large": 3072,
    "text-embedding-ada-002": 1536,
}


def get_embedding_dimension(model_name: str | None = None) -> int:
    name = (model_name or settings.embedding_model or "").strip()
    if not name:
        return settings.embedding_dimension

    normalized = name.lower()
    if normalized in EMBEDDING_DIMENSIONS:
        return EMBEDDING_DIMENSIONS[normalized]
    if "bge-small" in normalized or "minilm" in normalized:
        return 384
    if "text-embedding-3-small" in normalized or "ada-002" in normalized:
        return 1536
    if "text-embedding-3-large" in normalized:
        return 3072

    return settings.embedding_dimension


def get_embeddings():
    global _embeddings
    if _embeddings is None:
        cache_path = Path(settings.fastembed_cache_dir)
        cache_path.mkdir(parents=True, exist_ok=True)
        
        model_name = settings.embedding_model
        # If legacy OpenAI model name is configured in .env, fallback to FastEmbed default
        if not model_name or "text-embedding" in model_name.lower():
            model_name = "BAAI/bge-small-en-v1.5"

        logger.info(
            f"Initializing FastEmbedEmbeddings (model={model_name}, cache_dir={cache_path})"
        )
        _embeddings = FastEmbedEmbeddings(
            model_name=model_name,
            cache_dir=str(cache_path),
        )
    return _embeddings


def ensure_index():
    if not settings.pinecone_api_key:
        raise RuntimeError("PINECONE_API_KEY is missing")

    desired_dimension = get_embedding_dimension()
    pc = Pinecone(api_key=settings.pinecone_api_key)
    existing_indexes = [x["name"] for x in pc.list_indexes()]

    index_name = settings.pinecone_index_name

    # If target index already exists, check if its dimension is compatible
    if index_name in existing_indexes:
        index_info = pc.describe_index(index_name)
        current_dimension = getattr(index_info, "dimension", None)
        if current_dimension is None and isinstance(index_info, dict):
            current_dimension = index_info.get("dimension")

        if current_dimension is not None and current_dimension != desired_dimension:
            # Do NOT delete the existing index! Create a separate index for the new dimension.
            alt_index_name = f"{index_name}-{desired_dimension}"
            logger.warning(
                f"Index '{index_name}' has dimension {current_dimension}, but embedding model requires "
                f"{desired_dimension}. Preserving existing index and using separate index '{alt_index_name}'."
            )
            index_name = alt_index_name

    # Create index if it does not exist yet
    if index_name not in [x["name"] for x in pc.list_indexes()]:
        logger.info(f"Creating new Pinecone index '{index_name}' (dimension={desired_dimension}, metric=cosine)...")
        pc.create_index(
            name=index_name,
            dimension=desired_dimension,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        while not pc.describe_index(index_name).status["ready"]:
            time.sleep(1)
        logger.info(f"Pinecone index '{index_name}' is ready.")

    return pc.Index(index_name)


def get_vectorstore():
    global _vectorstore
    if _vectorstore is None:
        index = ensure_index()
        _vectorstore = PineconeVectorStore(
            index=index,
            embedding=get_embeddings(),
            namespace=settings.pinecone_namespace,
        )
    return _vectorstore


def get_retriever():
    return get_vectorstore().as_retriever(search_kwargs={"k": settings.top_k})


def add_documents(chunks):
    store = get_vectorstore()
    return store.add_documents(chunks)
