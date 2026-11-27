from nodes.text_generation import calculate_provider_scores


def test_calculate_provider_scores_accepts_camel_case_metrics():
    stats = {
        "service1": {
            "latencyMs": 10,
            "throughputPerSec": 500,
            "errorRatePercent": 0.5,
            "carbonGramsPerHour": 50,
        },
        "service2": {
            "latencyMs": 15,
            "throughputPerSec": 450,
            "errorRatePercent": 0.8,
            "carbonGramsPerHour": 60,
        },
        "service3": {
            "latencyMs": 12,
            "throughputPerSec": 550,
            "errorRatePercent": 0.6,
            "carbonGramsPerHour": 55,
        },
    }

    result = calculate_provider_scores(stats, {"availability": 1, "latency": 1, "error": 1, "throughput": 1, "carbon": 1})

    assert result["provider_scores"]
    assert result["baseline_best_provider"] in {"service1", "service2", "service3"}
