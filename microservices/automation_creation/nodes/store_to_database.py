from langgraph.config import get_stream_writer

from store_db_api_usage import create_instance


# ==========================================
# SHARED CREATION FUNCTION
# ==========================================

async def create_provider_instance(state, provider):

    writer = get_stream_writer()

    resource = state["resource_type"]

    instance_name = state["instance_name"]

    # --------------------------------------
    # Notify frontend
    # --------------------------------------

    writer({

        "event": "creating",

        "provider": provider,

        "resource": resource,

        "message": (
            f"Creating {resource} instance "
            f"on {provider}..."
        )

    })

    try:

        # ----------------------------------
        # Call provider's own API
        # ----------------------------------

        result = await create_instance(

            provider=provider,

            user_id=state["user_id"],

            resource_type=resource,

            instance_name=instance_name

        )

        # ----------------------------------
        # Notify frontend
        # ----------------------------------

        writer({

            "event": "creation_success",

            "provider": provider,

            "resource": resource,

            "instance": result,

            "message": "Instance created successfully"

        })

        return {

            "instance_result": result

        }

    except Exception as exc:

        writer({

            "event": "creation_failed",

            "provider": provider,

            "resource": resource,

            "message": str(exc)

        })

        raise


# ==========================================
# SERVICE 1
# ==========================================

async def create_service1_instance(state):

    return await create_provider_instance(

        state,

        "service1"

    )


# ==========================================
# SERVICE 2
# ==========================================

async def create_service2_instance(state):

    return await create_provider_instance(

        state,

        "service2"

    )


# ==========================================
# SERVICE 3
# ==========================================

async def create_service3_instance(state):

    return await create_provider_instance(

        state,

        "service3"

    )