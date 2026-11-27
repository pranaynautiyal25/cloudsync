from functools import lru_cache

from langchain_cohere import CohereEmbeddings

from config import (
    COHERE_API_KEY,
    COHERE_EMBED_MODEL
)


@lru_cache(maxsize=1)
def get_embeddings():

    if not COHERE_API_KEY:

        raise ValueError(
            "COHERE_API_KEY is missing in .env"
        )

    embeddings = CohereEmbeddings(

        model=COHERE_EMBED_MODEL,

        cohere_api_key=COHERE_API_KEY

    )

    return embeddings


def generate_embeddings(chunks):

    embeddings = get_embeddings()

    texts = [
        chunk.page_content
        for chunk in chunks
    ]

    vectors = embeddings.embed_documents(texts)

    print(
        f"Embeddings generated: {len(vectors)}"
    )

    return vectors