from ingestion.embedding import get_embeddings


def generate_query_embedding(search_query):

    embeddings = get_embeddings()

    query_vector = embeddings.embed_query(
        search_query
    )

    print(
        f"Query embedding generated: {len(query_vector)} dimensions"
    )

    return query_vector