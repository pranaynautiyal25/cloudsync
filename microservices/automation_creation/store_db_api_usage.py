import os
import re

import httpx

from dotenv import load_dotenv


load_dotenv()


# ==========================================
# PROVIDER CONFIGURATION
# ==========================================

PROVIDER_CONFIG = {

    "service1": {

        "base_url": os.getenv(
            "SERVICE1_BASE_URL"
        ),

        "auth_token": os.getenv(
            "SERVICE1_AUTH_TOKEN"
        ),

        "auth_header": os.getenv(
            "SERVICE1_AUTH_HEADER",
            "Authorization"
        ),

        "auth_scheme": os.getenv(
            "SERVICE1_AUTH_SCHEME",
            "Bearer"
        )

    },

    "service2": {

        "base_url": os.getenv(
            "SERVICE2_BASE_URL"
        ),

        "auth_token": os.getenv(
            "SERVICE2_AUTH_TOKEN"
        ),

        "auth_header": os.getenv(
            "SERVICE2_AUTH_HEADER",
            "Authorization"
        ),

        "auth_scheme": os.getenv(
            "SERVICE2_AUTH_SCHEME",
            "Bearer"
        )

    },

    "service3": {

        "base_url": os.getenv(
            "SERVICE3_BASE_URL"
        ),

        "auth_token": os.getenv(
            "SERVICE3_AUTH_TOKEN"
        ),

        "auth_header": os.getenv(
            "SERVICE3_AUTH_HEADER",
            "Authorization"
        ),

        "auth_scheme": os.getenv(
            "SERVICE3_AUTH_SCHEME",
            "Bearer"
        )

    }

}


# ==========================================
# RESOURCE ENDPOINT MAPPING
# ==========================================

RESOURCE_PATHS = {

    "database": "DATABASE",

    "blob": "BLOB",

    "compute": "COMPUTE",

    "load_balancer": "LOAD_BALANCER"

}


def get_creation_endpoint(provider, resource_type):

    resource_suffix = RESOURCE_PATHS.get(
        resource_type
    )

    if not resource_suffix:

        raise ValueError(
            f"Unsupported resource: {resource_type}"
        )

    env_name = (
        f"{provider.upper()}_CREATE_"
        f"{resource_suffix}_PATH"
    )

    endpoint = os.getenv(env_name)

    if not endpoint:

        raise ValueError(
            f"Creation endpoint is not configured: {env_name}"
        )

    return endpoint


# ==========================================
# RESPONSE VALUE EXTRACTION
# ==========================================

def normalize_key(key):

    return re.sub(
        r"[^a-z0-9]",
        "",
        str(key).lower()
    )


def find_response_value(data, possible_keys):

    """
    Extracts values from direct or nested JSON.

    Supports:
    {
        "instanceId": "123",
        "apiKey": "abc"
    }

    And:
    {
        "data": {
            "instance": {
                "_id": "123",
                "apiKey": "abc"
            }
        }
    }
    """

    if isinstance(data, dict):

        normalized_keys = {
            normalize_key(key): value
            for key, value in data.items()
        }

        # Search keys in requested priority order
        for key in possible_keys:

            normalized = normalize_key(key)

            value = normalized_keys.get(normalized)

            if value is not None and not isinstance(
                value,
                (dict, list)
            ):

                return value

        # Search nested objects
        for value in data.values():

            result = find_response_value(
                value,
                possible_keys
            )

            if result is not None:
                return result

    elif isinstance(data, list):

        for item in data:

            result = find_response_value(
                item,
                possible_keys
            )

            if result is not None:
                return result

    return None


# ==========================================
# CREATE INSTANCE API
# ==========================================

async def create_instance(

    provider: str,

    user_id: str,

    resource_type: str,

    instance_name: str

):

    # --------------------------------------
    # Validate provider
    # --------------------------------------

    if provider not in PROVIDER_CONFIG:

        raise ValueError(
            f"Unknown provider: {provider}"
        )

    config = PROVIDER_CONFIG[provider]

    base_url = config["base_url"]

    if not base_url:

        raise ValueError(
            f"Base URL missing for {provider}"
        )

    # --------------------------------------
    # Obtain endpoint
    # --------------------------------------

    endpoint = get_creation_endpoint(

        provider,

        resource_type

    )

    url = (

        base_url.rstrip("/")

        + "/"

        + endpoint.lstrip("/")

    )

    # --------------------------------------
    # Request payload
    # --------------------------------------

    # This payload assumes your Express APIs
    # accept userId and name.

    payload = {

        "userId": user_id,

        "name": instance_name

    }

    # --------------------------------------
    # Request headers
    # --------------------------------------

    headers = {}

    auth_token = config["auth_token"]

    if auth_token:

        header_name = config["auth_header"]

        scheme = config["auth_scheme"]

        headers[header_name] = (

            f"{scheme} {auth_token}"

            if scheme

            else auth_token

        )

    # --------------------------------------
    # API request
    # --------------------------------------

    timeout = httpx.Timeout(

        30.0,

        connect=5.0

    )

    try:

        async with httpx.AsyncClient(
            timeout=timeout
        ) as client:

            response = await client.post(

                url,

                json=payload,

                headers=headers

            )

            response.raise_for_status()

            try:

                response_data = response.json()

            except ValueError:

                response_data = {

                    "response_text": response.text[:1000]

                }

    except httpx.TimeoutException as exc:

        raise RuntimeError(
            f"{provider} API request timed out"
        ) from exc

    except httpx.HTTPStatusError as exc:

        raise RuntimeError(

            f"{provider} returned HTTP "
            f"{exc.response.status_code}"

        ) from exc

    except httpx.RequestError as exc:

        raise RuntimeError(

            f"Unable to connect to {provider}: {str(exc)}"

        ) from exc

    # --------------------------------------
    # Extract provider response
    # --------------------------------------

    instance_id = find_response_value(

        response_data,

        [

            "instanceId",

            "instance_id",

            "_id",

            "id"

        ]

    )

    api_key = find_response_value(

        response_data,

        [

            "apiKey",

            "api_key"

        ]

    )

    status = find_response_value(

        response_data,

        [

            "status"

        ]

    )

    # --------------------------------------
    # Normalized response
    # --------------------------------------

    result = {

        "success": True,

        "provider": provider,

        "resource_type": resource_type,

        "instance_name": instance_name,

        "instance_id": instance_id,

        "api_key": api_key,

        "status": status or "created",

        "provider_response": response_data

    }

    return result