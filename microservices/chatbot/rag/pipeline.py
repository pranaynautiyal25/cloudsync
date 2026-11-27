from config import TOP_K

from rag.preprocessing import preprocess_question

from rag.create_query import create_search_query

from rag.embedding import generate_query_embedding

from rag.retrieval import retrieve_documents

from rag.llm_response import generate_response


# -------------------------------------
# MAIN RAG PIPELINE
# -------------------------------------

def run_rag(

    question,

    additional_info=None,

    user_id=None

):

    print("\n========== CLOUDSYNC RAG ==========\n")

    additional_info = additional_info or {}

    # STEP 1: Preprocess user question

    processed_question = preprocess_question(
        question
    )

    print("Question preprocessing completed.")

    # STEP 2: Create fixed search query

    search_query = create_search_query(

        processed_question,

        additional_info

    )

    print("\nCreated search query:")

    print(search_query)

    # STEP 3: Generate query embedding using Cohere

    query_vector = generate_query_embedding(
        search_query
    )

    print("\nQuery embedding generated.")

    # STEP 4: Retrieve top 10 documents from Qdrant

    retrieved_docs = retrieve_documents(

        query_vector,

        k=TOP_K

    )

    print(
        f"\nRetrieved {len(retrieved_docs)} documents."
    )

    # STEP 5: Generate response using Groq

    response = generate_response(

        question=processed_question,

        retrieved_docs=retrieved_docs,

        additional_info=additional_info

    )

    # STEP 6: Prepare source information

    sources = []

    for document, score in retrieved_docs:

        sources.append({

            "source": document.metadata.get(
                "source",
                "Unknown"
            ),

            "page": document.metadata.get(
                "page"
            ),

            "chunk_index": document.metadata.get(
                "chunk_index"
            ),

            "score": float(score)

        })

    print("\nRAG execution completed.")

    # STEP 7: Return final result

    return {

        "response": response,

        "sources": sources

    }


# -------------------------------------
# TERMINAL TEST
# -------------------------------------

if __name__ == "__main__":

    question = input(
        "\nEnter your question: "
    )

    result = run_rag(question)

    print("\n========== RESPONSE ==========\n")

    print(result["response"])

    print("\n========== SOURCES ==========\n")

    for source in result["sources"]:

        print(source)