import json

from uuid import uuid5, NAMESPACE_URL

from config import (
    STATE_FILE,
    QDRANT_COLLECTION
)

from ingestion.load_documents import load_documents

from ingestion.preprocess import preprocess_documents

from ingestion.chunking import chunk_documents

from ingestion.vector_db import (
    get_vector_store,
    get_qdrant_client
)


# --------------------------------------
# LOAD PREVIOUS INGESTION STATE
# --------------------------------------

def load_state():

    if not STATE_FILE.exists():
        return {}

    with open(
        STATE_FILE,
        "r",
        encoding="utf-8"
    ) as file:

        return json.load(file)


# --------------------------------------
# SAVE INGESTION STATE
# --------------------------------------

def save_state(state):

    temp_file = STATE_FILE.with_suffix(".tmp")

    with open(
        temp_file,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            state,
            file,
            indent=4
        )

    temp_file.replace(STATE_FILE)


# --------------------------------------
# GENERATE UNIQUE CHUNK IDS
# --------------------------------------

def generate_chunk_ids(
    source,
    file_hash,
    total_chunks
):

    ids = []

    for index in range(total_chunks):

        unique_string = (
            f"{source}:{file_hash}:{index}"
        )

        chunk_id = str(
            uuid5(NAMESPACE_URL, unique_string)
        )

        ids.append(chunk_id)

    return ids


# --------------------------------------
# MAIN INGESTION PIPELINE
# --------------------------------------

def run_ingestion():

    print("\n========== CLOUDSYNC INGESTION ==========\n")

    # STEP 1: Load documents
    documents_by_source, current_hashes = load_documents()

    # STEP 2: Load previous state
    state = load_state()

    # STEP 3: Find new or modified files
    changed_sources = [

        source

        for source, file_hash in current_hashes.items()

        if state.get(source, {}).get("sha256") != file_hash

    ]

    # STEP 4: Find deleted files
    deleted_sources = [

        source

        for source in state

        if source not in current_hashes

    ]

    # Nothing to process
    if not changed_sources and not deleted_sources:

        print("\nNo new or modified files found.")

        print("Vector database is already up to date.")

        return

    # Initialize vector database
    vector_store = get_vector_store(
        create_if_missing=bool(changed_sources)
    )

    # ----------------------------------
    # PROCESS NEW / MODIFIED FILES
    # ----------------------------------

    for source in changed_sources:

        print(f"\nProcessing: {source}")

        file_hash = current_hashes[source]

        old_ids = state.get(
            source, {}
        ).get(
            "point_ids", []
        )

        # STEP 5: Preprocessing
        documents = preprocess_documents(
            documents_by_source[source]
        )

        # STEP 6: Chunking
        chunks = chunk_documents(documents)

        # STEP 7: Generate deterministic IDs
        chunk_ids = generate_chunk_ids(
            source,
            file_hash,
            len(chunks)
        )

        for index, chunk in enumerate(chunks):

            chunk.metadata["chunk_index"] = index

            chunk.metadata["file_hash"] = file_hash

        # STEP 8: Store embeddings and documents
        # Use batches to keep embedding requests manageable.

        batch_size = 64

        for start in range(0, len(chunks), batch_size):

            batch_chunks = chunks[
                start:start + batch_size
            ]

            batch_ids = chunk_ids[
                start:start + batch_size
            ]

            vector_store.add_documents(

                documents=batch_chunks,

                ids=batch_ids

            )

            print(
                f"Stored: {start + len(batch_chunks)}/{len(chunks)} chunks"
            )

        # STEP 9: Delete previous document vectors
        # Delete old vectors only after new vectors are stored.

        if old_ids:

            vector_store.delete(
                ids=old_ids
            )

        # Update manifest
        state[source] = {

            "sha256": file_hash,

            "point_ids": chunk_ids,

            "total_chunks": len(chunks)

        }

        save_state(state)

        print(
            f"Completed: {source}"
        )

    # ----------------------------------
    # REMOVE DELETED FILES
    # ----------------------------------

    for source in deleted_sources:

        print(
            f"\nDeleted document detected: {source}"
        )

        old_ids = state[source].get(
            "point_ids", []
        )

        if old_ids:

            vector_store.delete(
                ids=old_ids
            )

        state.pop(source)

        save_state(state)

        print(
            f"Removed vectors for: {source}"
        )

    # ----------------------------------
    # FINAL STATISTICS
    # ----------------------------------

    total_vectors = get_qdrant_client().count(

        collection_name=QDRANT_COLLECTION,

        exact=True

    ).count

    print("\n========== INGESTION COMPLETE ==========")

    print(
        f"Total files: {len(current_hashes)}"
    )

    print(
        f"New/modified files: {len(changed_sources)}"
    )

    print(
        f"Deleted files: {len(deleted_sources)}"
    )

    print(
        f"Total vectors in Qdrant: {total_vectors}"
    )

    print("========================================")


if __name__ == "__main__":

    run_ingestion()