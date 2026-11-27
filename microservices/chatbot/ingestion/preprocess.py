import re

from langchain_core.documents import Document


def clean_text(text):

    # Remove null characters
    text = text.replace("\x00", " ")

    # Remove BOM
    text = text.replace("\ufeff", "")

    # Normalize line endings
    text = text.replace("\r\n", "\n")

    text = text.replace("\r", "\n")

    # Remove excessive spaces
    text = re.sub(r"[ \t]+", " ", text)

    # Remove unnecessary spaces at line beginnings
    text = re.sub(r"\n[ \t]+", "\n", text)

    # Remove excessive blank lines
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()


def preprocess_documents(documents):

    processed_documents = []

    for document in documents:

        cleaned_text = clean_text(
            document.page_content
        )

        if not cleaned_text:
            continue

        processed_document = Document(

            page_content=cleaned_text,

            metadata=document.metadata.copy()

        )

        processed_documents.append(
            processed_document
        )

    print(
        f"Preprocessed documents: {len(processed_documents)}"
    )

    return processed_documents