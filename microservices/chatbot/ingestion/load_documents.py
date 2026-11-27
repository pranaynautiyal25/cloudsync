import hashlib

from pathlib import Path

from langchain_community.document_loaders import (
    PyPDFLoader,
    Docx2txtLoader,
    TextLoader
)

from config import FILES_DIR


SUPPORTED_EXTENSIONS = {
    ".pdf",
    ".docx",
    ".txt",
    ".md"
}


def calculate_file_hash(file_path):

    """
    Calculate SHA-256 hash of a file.
    Used to detect modified documents.
    """

    sha256 = hashlib.sha256()

    with open(file_path, "rb") as file:

        for block in iter(
            lambda: file.read(4096),
            b""
        ):

            sha256.update(block)

    return sha256.hexdigest()


def get_loader(file_path):

    extension = file_path.suffix.lower()

    if extension == ".pdf":

        return PyPDFLoader(str(file_path))

    elif extension == ".docx":

        return Docx2txtLoader(str(file_path))

    elif extension in [".txt", ".md"]:

        return TextLoader(
            str(file_path),
            encoding="utf-8",
            autodetect_encoding=True
        )

    return None


def load_documents():

    FILES_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    documents_by_source = {}

    file_hashes = {}

    for file_path in FILES_DIR.rglob("*"):

        if not file_path.is_file():
            continue

        if file_path.suffix.lower() not in SUPPORTED_EXTENSIONS:
            continue

        source = file_path.relative_to(
            FILES_DIR
        ).as_posix()

        print(f"Loading: {source}")

        try:

            file_hash = calculate_file_hash(file_path)

            loader = get_loader(file_path)

            documents = loader.load()

            for document in documents:

                document.metadata["source"] = source

                document.metadata["file_hash"] = file_hash

            documents_by_source[source] = documents

            file_hashes[source] = file_hash

        except Exception as error:

            raise RuntimeError(
                f"Failed to load {source}: {error}"
            ) from error

    print(
        f"\nTotal files loaded: {len(documents_by_source)}"
    )

    return documents_by_source, file_hashes