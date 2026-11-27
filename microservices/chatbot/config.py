import os
from pathlib import Path

from dotenv import load_dotenv


# Project root
BASE_DIR = Path(__file__).resolve().parent

# Load environment variables
load_dotenv(BASE_DIR / ".env")


# -----------------------------------
# DIRECTORIES
# -----------------------------------

FILES_DIR = BASE_DIR / "files"

STATE_FILE = BASE_DIR / "ingestion_state.json"


# -----------------------------------
# COHERE CONFIGURATION
# -----------------------------------

COHERE_API_KEY = os.getenv("COHERE_API_KEY")

COHERE_EMBED_MODEL = os.getenv(
    "COHERE_EMBED_MODEL",
    "embed-v4.0"
)


# -----------------------------------
# QDRANT CONFIGURATION
# -----------------------------------

QDRANT_URL = os.getenv("QDRANT_URL", "").strip() or None

QDRANT_API_KEY = os.getenv("QDRANT_API_KEY", "").strip() or None

QDRANT_COLLECTION = os.getenv(
    "QDRANT_COLLECTION",
    "cloudsync_knowledge"
)

raw_qdrant_path = Path(
    os.getenv("QDRANT_LOCAL_PATH", "qdrant_data")
)

QDRANT_LOCAL_PATH = (
    raw_qdrant_path
    if raw_qdrant_path.is_absolute()
    else BASE_DIR / raw_qdrant_path
)


# -----------------------------------
# GROQ CONFIGURATION
# -----------------------------------

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

GROQ_MODEL = os.getenv(
    "GROQ_MODEL",
    "openai/gpt-oss-20b"
)


# -----------------------------------
# CHUNKING CONFIGURATION
# -----------------------------------

CHUNK_SIZE = int(
    os.getenv("CHUNK_SIZE", "1000")
)

CHUNK_OVERLAP = int(
    os.getenv("CHUNK_OVERLAP", "150")
)


# -----------------------------------
# RETRIEVAL CONFIGURATION
# -----------------------------------

TOP_K = int(
    os.getenv("TOP_K", "10")
)


# -----------------------------------
# FASTAPI CONFIGURATION
# -----------------------------------

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:3000"
    ).split(",")
    if origin.strip()
]
