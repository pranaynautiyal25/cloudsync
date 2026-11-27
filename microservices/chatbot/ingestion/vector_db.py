from qdrant_client import QdrantClient

from qdrant_client.http.models import (
    Distance,
    VectorParams
)

from langchain_qdrant import QdrantVectorStore

from config import (
    QDRANT_URL,
    QDRANT_API_KEY,
    QDRANT_COLLECTION,
    QDRANT_LOCAL_PATH
)

from ingestion.embedding import get_embeddings


# Single Qdrant client per Python process
_client = None


def get_qdrant_client():

    global _client

    if _client is not None:
        return _client

    # Qdrant Cloud
    if QDRANT_URL:

        _client = QdrantClient(

            url=QDRANT_URL,

            api_key=QDRANT_API_KEY

        )

    # Local persistent Qdrant
    else:

        QDRANT_LOCAL_PATH.mkdir(
            parents=True,
            exist_ok=True
        )

        _client = QdrantClient(

            path=str(QDRANT_LOCAL_PATH)

        )

    return _client


def get_vector_store(create_if_missing=False):

    client = get_qdrant_client()

    embeddings = get_embeddings()

    # Check whether collection exists
    collection_exists = client.collection_exists(
        QDRANT_COLLECTION
    )

    if not collection_exists:

        if not create_if_missing:

            raise RuntimeError(
                "Qdrant collection does not exist. "
                "Run ingestion first."
            )

        print("Creating Qdrant collection...")

        # Determine embedding dimension automatically
        sample_vector = embeddings.embed_query(
            "CloudSync vector dimension initialization"
        )

        vector_size = len(sample_vector)

        client.create_collection(

            collection_name=QDRANT_COLLECTION,

            vectors_config=VectorParams(

                size=vector_size,

                distance=Distance.COSINE

            )

        )

        print(
            f"Collection created. Dimension: {vector_size}"
        )

    vector_store = QdrantVectorStore(

        client=client,

        collection_name=QDRANT_COLLECTION,

        embedding=embeddings,

        distance=Distance.COSINE

    )

    return vector_store