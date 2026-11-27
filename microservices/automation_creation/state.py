from typing import TypedDict, Any, Optional


class AutomationState(TypedDict, total=False):

    # User information
    user_id: str

    # Resource selection
    resource_type: str
    instance_name: str

    # Frontend priorities
    priorities: dict[str, float]

    # Statistics received from frontend
    captured_stats: dict[str, dict[str, Any]]

    # Statistics specific to selected resource
    resource_stats: dict[str, dict[str, Any]]

    # LLM input
    processed_query: str

    # Comparison results
    comparison: dict[str, Any]

    # Selected provider
    selected_provider: str
    recommendation: str

    # Provider API response
    instance_result: dict[str, Any]

    # Error
    error: Optional[str]