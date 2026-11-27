import json


def create_search_query(question, additional_info=None):

    additional_info = additional_info or {}

    # Convert additional information into readable text
    if isinstance(additional_info, dict):

        additional_info = json.dumps(
            additional_info,
            indent=2,
            ensure_ascii=False,
            default=str
        )

    # Fixed query format
    search_query = f"""
User question :

{question}

Additional info :

{additional_info}
"""

    return search_query.strip()