from schemas import AutomationRequest


def test_fails_with_frontend_loadbalancer_and_errors():
    payload = {
        "user_id": "u1",
        "resource_type": "loadBalancer",
        "instance_name": "lb-prod",
        "priorities": {"availability": 1, "latency": 1, "error": 1, "throughput": 1, "carbon": 1},
        "captured_stats": {
            "service1": {"loadBalancer": {"latency": 40, "throughput": 500}},
            "service2": {"loadBalancer": {"latency": 50, "throughput": 450}},
            "service3": {"loadBalancer": {"latency": 35, "throughput": 520}},
        },
    }

    request = AutomationRequest.model_validate(payload)

    assert request.resource_type == "load_balancer"
    assert request.priorities["error"] == 1
    assert request.captured_stats["service1"]["loadBalancer"] == {"latency": 40, "throughput": 500}
