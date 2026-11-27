from config import TOP_K

from ingestion.vector_db import get_vector_store


def retrieve_documents(
    query_vector,
    k=TOP_K
):

    vector_store = get_vector_store(
        create_if_missing=False
    )

    # Search using the already generated query vector.
    # Current langchain-qdrant versions expose this as
    # similarity_search_with_score_by_vector instead of the older helper.
    results = vector_store.similarity_search_with_score_by_vector(

        embedding=query_vector,

        k=k

    )

    print(
        f"\nRetrieved documents: {len(results)}"
    )

    return results