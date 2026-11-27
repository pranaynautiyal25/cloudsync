from schemas import AutomationRequest


def test_priority_names_from_frontend_are_accepted():
    payload = {
        "user_id": "user-123",
        "resource_type": "database",
        "instance_name": "db-demo",
        "priorities": {
            "latency": 5,
            "availability": 4,
            "error": 3,
            "throughput": 2,
            "carbon": 1,
        },
        "captured_stats": {
            "service1": {"latencyMs": 10},
            "service2": {"latencyMs": 12},
            "service3": {"latencyMs": 11},
        },
    }

    request = AutomationRequest.model_validate(payload)

    assert request.priorities["performance"] == 11.0
    assert request.priorities["error"] == 3.0
    assert request.priorities["carbon"] == 1.0
