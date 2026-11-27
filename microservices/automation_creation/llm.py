import os

from functools import lru_cache

from dotenv import load_dotenv
from langchain_groq import ChatGroq


load_dotenv()


@lru_cache(maxsize=1)
def get_llm():

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise ValueError(
            "GROQ_API_KEY is missing"
        )

    model_name = os.getenv(
        "GROQ_MODEL",
        "qwen/qwen3.6-27b"
    )

    llm = ChatGroq(
        model=model_name,
        temperature=0,
        api_key=api_key
    )

    return llm