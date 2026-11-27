import re
import unicodedata


def preprocess_question(question):

    if not question or not question.strip():

        raise ValueError(
            "User question cannot be empty."
        )

    # Unicode normalization
    question = unicodedata.normalize(
        "NFKC",
        question
    )

    # Remove unnecessary whitespace
    question = re.sub(
        r"\s+",
        " ",
        question
    )

    question = question.strip()

    return question