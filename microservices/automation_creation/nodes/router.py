from langgraph.config import get_stream_writer


# ==========================================
# ROUTING NODE
# ==========================================

def routing_node(state):

    writer = get_stream_writer()

    provider = state["selected_provider"]

    writer({

        "event": "routing",

        "provider": provider,

        "message": f"Routing request to {provider}"

    })

    return {}


# ==========================================
# CONDITIONAL EDGE FUNCTION
# ==========================================

def route_provider(state):

    provider = state.get("selected_provider")

    allowed = [
        "service1",
        "service2",
        "service3"
    ]

    if provider not in allowed:

        raise ValueError(
            f"Invalid provider: {provider}"
        )

    return provider