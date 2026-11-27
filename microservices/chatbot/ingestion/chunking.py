from langchain_text_splitters import (
    RecursiveCharacterTextSplitter
)

from config import (
    CHUNK_SIZE,
    CHUNK_OVERLAP
)


def chunk_documents(documents):

    splitter = RecursiveCharacterTextSplitter(

        chunk_size=CHUNK_SIZE,

        chunk_overlap=CHUNK_OVERLAP,

        length_function=len,

        add_start_index=True

    )

    chunks = splitter.split_documents(
        documents
    )

    print(
        f"Total chunks generated: {len(chunks)}"
    )

    return chunks