from langgraph.graph import (
    StateGraph,
    START,
    END
)

from state import AutomationState


# Import preprocessing and analysis
from nodes.text_generation import (
    preprocess_request,
    analyze_providers
)


# Import routing
from nodes.router import (
    routing_node,
    route_provider
)


# Import provider creation nodes
from nodes.store_to_database import (
    create_service1_instance,
    create_service2_instance,
    create_service3_instance
)


# ==========================================
# BUILD GRAPH
# ==========================================

def build_graph():

    builder = StateGraph(AutomationState)

    # --------------------------------------
    # Register nodes
    # --------------------------------------

    builder.add_node(

        "preprocess",

        preprocess_request

    )

    builder.add_node(

        "analyze",

        analyze_providers

    )

    builder.add_node(

        "router",

        routing_node

    )

    builder.add_node(

        "create_service1",

        create_service1_instance

    )

    builder.add_node(

        "create_service2",

        create_service2_instance

    )

    builder.add_node(

        "create_service3",

        create_service3_instance

    )

    # --------------------------------------
    # Initial workflow
    # --------------------------------------

    builder.add_edge(

        START,

        "preprocess"

    )

    builder.add_edge(

        "preprocess",

        "analyze"

    )

    builder.add_edge(

        "analyze",

        "router"

    )

    # --------------------------------------
    # Conditional routing
    # --------------------------------------

    builder.add_conditional_edges(

        "router",

        route_provider,

        {

            "service1": "create_service1",

            "service2": "create_service2",

            "service3": "create_service3"

        }

    )

    # --------------------------------------
    # Connect provider nodes to END
    # --------------------------------------

    builder.add_edge(

        "create_service1",

        END

    )

    builder.add_edge(

        "create_service2",

        END

    )

    builder.add_edge(

        "create_service3",

        END

    )

    return builder.compile()


# ==========================================
# COMPILE WORKFLOW
# ==========================================

workflow = build_graph()