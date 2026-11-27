import json
import re
import uuid

from typing import Literal

from pydantic import BaseModel, Field

from langgraph.config import get_stream_writer

from llm import get_llm


# ==========================================
# STRUCTURED LLM OUTPUT
# ==========================================

class ProviderRecommendation(BaseModel):

    selected_provider: Literal[
        "service1",
        "service2",
        "service3"
    ] = Field(
        description="The best provider for the requested resource"
    )

    reasoning: str = Field(
        description="Reason for selecting this provider"
    )


# ==========================================
# RESOURCE STATISTICS EXTRACTION
# ==========================================

RESOURCE_ALIASES = {

    "database": [
        "database",
        "databases"
    ],

    "blob": [
        "blob",
        "blob_storage",
        "object_storage",
        "storage"
    ],

    "compute": [
        "compute",
        "computes",
        "virtual_machine"
    ],

    "load_balancer": [
        "load_balancer",
        "loadbalancer",
        "load_balancers"
    ]
}


def normalize_key(key):

    value = str(key)
    value = re.sub(r'(?<!^)(?=[A-Z])', '_', value)
    value = value.replace("-", "_").replace(" ", "_")
    return value.lower()


def select_resource_stats(provider_stats, resource_type):

    """
    Supports both formats:

    1. {
        "database": {"latency": 20}
    }

    2. {
        "latency": 20,
        "throughput": 800
    }
    """

    aliases = RESOURCE_ALIASES[resource_type]

    known_resource_keys = {
        key
        for values in RESOURCE_ALIASES.values()
        for key in values
    }

    containers = []

    # Nested resource containers
    for key in [
        "resources",
        "resource_stats",
        "by_resource"
    ]:

        nested = provider_stats.get(key)

        if isinstance(nested, dict):
            containers.append(nested)

    # Some APIs return a metrics object
    metrics = provider_stats.get("metrics")

    if isinstance(metrics, dict):
        containers.append(metrics)

    # Direct provider statistics
    containers.append(provider_stats)

    for container in containers:

        normalized = {
            normalize_key(key): value
            for key, value in container.items()
        }

        # Check whether this object contains
        # resource-specific statistics.
        has_resource_data = any(
            key in normalized
            for key in known_resource_keys
        )

        if has_resource_data:

            for alias in aliases:

                if alias in normalized:

                    value = normalized[alias]

                    if isinstance(value, dict):
                        return value

                    return {}

            # Resource-specific data exists,
            # but the requested resource does not.
            return {}

    # Direct metrics without resource nesting
    if isinstance(metrics, dict):
        return metrics

    return provider_stats


# ==========================================
# METRIC EXTRACTION
# ==========================================

def extract_number(stats, aliases):

    normalized_stats = {
        normalize_key(key): value
        for key, value in stats.items()
    }

    for alias in aliases:

        value = normalized_stats.get(normalize_key(alias))

        if value is None:
            value = stats.get(alias)

        if isinstance(value, dict):

            # Prefer average latency, throughput, error, and carbon values when nested.
            for key in [
                "value",
                "average",
                "avg",
                "mean",
                "current"
            ]:

                if value.get(key) is not None:
                    value = value[key]
                    break

            else:
                continue

        if value is None:
            continue

        try:

            return float(value)

        except (ValueError, TypeError):

            continue

    return None


METRIC_ALIASES = {

    "availability": [
        "availability",
        "availability_percent",
        "availabilitypercentage",
        "availability_percent",
        "uptime",
        "uptime_percentage",
        "health_score",
        "service_availability"
    ],

    "latency": [
        "latency",
        "latency_ms",
        "avg_latency",
        "average_latency",
        "avg_latency_ms",
        "latency_avg",
        "latency_p95",
        "latencyms",
        "loaded_latency_ms",
        "average_latency_ms"
    ],

    "throughput": [
        "throughput",
        "throughput_per_sec",
        "throughput_per_second",
        "throughput_rps",
        "requests_per_second",
        "req_per_sec",
        "throughput_per_sec",
        "bandwidth_mbps",
        "throughput_mbps",
        "download_bandwidth_mbps"
    ],

    "error": [
        "error_rate",
        "error_rate_percent",
        "error_rate_percentage",
        "error_rate_percent",
        "errorRate",
        "error",
        "error_percentage",
        "packet_loss_percent",
        "network_packet_loss_percent",
        "packet_loss"
    ],

    "carbon": [
        "carbon_g_per_hour",
        "carbon_g_co2_per_hour",
        "carbon_footprint",
        "carbon_footprint_g_per_hour",
        "carbon_footprint_per_hour",
        "carbonFootprint",
        "carbon",
        "carbon_grams_per_hour",
        "carbon_per_hour"
    ]

}


# ==========================================
# METRIC NORMALIZATION
# ==========================================



def normalize_metric(values, lower_is_better=True):

    available = {

        provider: value

        for provider, value in values.items()

        if value is not None

    }

    result = {
        provider: None
        for provider in values
    }

    # Need at least two providers for comparison
    if len(available) < 2:
        return result

    minimum = min(available.values())
    maximum = max(available.values())

    for provider, value in available.items():

        if maximum == minimum:

            score = 1.0

        elif lower_is_better:

            score = (
                (maximum - value) /
                (maximum - minimum)
            )

        else:

            score = (
                (value - minimum) /
                (maximum - minimum)
            )

        result[provider] = round(score, 4)

    return result

# ==========================================
# PROVIDER SCORING
# ==========================================

def calculate_provider_scores(stats, priorities):

    providers = list(stats.keys())

    # --------------------------------------
    # Extract raw metrics
    # --------------------------------------

    raw_metrics = {}

    for provider in providers:

        provider_stats = stats[provider]

        raw_metrics[provider] = {

            metric: extract_number(
                provider_stats,
                aliases
            )

            for metric, aliases in METRIC_ALIASES.items()

        }

    # --------------------------------------
    # Normalize individual metrics
    # --------------------------------------

    latency_scores = normalize_metric({

        p: raw_metrics[p]["latency"]

        for p in providers

    }, lower_is_better=True)


    throughput_scores = normalize_metric({

        p: raw_metrics[p]["throughput"]

        for p in providers

    }, lower_is_better=False)


    error_scores = normalize_metric({

        p: raw_metrics[p]["error"]

        for p in providers

    }, lower_is_better=True)


    carbon_scores = normalize_metric({

        p: raw_metrics[p]["carbon"]

        for p in providers

    }, lower_is_better=True)

    availability_scores = normalize_metric({

        p: raw_metrics[p]["availability"]

        for p in providers

    }, lower_is_better=False)

    # --------------------------------------
    # Category scores
    # --------------------------------------

    categories = {

        "availability": availability_scores,
        "latency": latency_scores,
        "error": error_scores,
        "throughput": throughput_scores,
        "carbon": carbon_scores

    }

    # Normalize priority weights
    total_weight = sum(priorities.values())

    weights = {

        key: value / total_weight

        for key, value in priorities.items()

    }

    # --------------------------------------
    # Calculate weighted score
    # --------------------------------------

    provider_scores = {}

    for provider in providers:

        weighted_score = 0
        available_weight = 0

        metric_details = {}

        for category, weight in weights.items():

            score = categories[category][provider]

            metric_details[category] = score

            if score is None or weight == 0:
                continue

            weighted_score += score * weight

            available_weight += weight

        if available_weight == 0:
            continue

        final_score = (
            weighted_score / available_weight
        )

        provider_scores[provider] = {

            "score": round(
                final_score * 100,
                2
            ),

            "coverage": round(
                available_weight * 100,
                2
            ),

            "metrics": metric_details

        }

    if not provider_scores:

        # Best-effort fallback: use any available raw metrics instead of failing
        # the whole workflow when only a subset of providers or metric names are present.
        fallback_scores = {}
        for provider in providers:
            metric_values = [
                value for value in raw_metrics[provider].values()
                if value is not None
            ]
            if not metric_values:
                continue
            fallback_scores[provider] = {
                "score": round(
                    (sum(metric_values) / len(metric_values)) * 0.1,
                    2
                ),
                "coverage": round(
                    min(100.0, (len(metric_values) / 5) * 100),
                    2
                ),
                "metrics": {
                    metric: value for metric, value in raw_metrics[provider].items() if value is not None
                }
            }

        if not fallback_scores:
            raise ValueError(
                "No comparable metrics available for this resource"
            )

        baseline_best = max(
            fallback_scores,
            key=lambda provider: (
                fallback_scores[provider]["score"],
                fallback_scores[provider]["coverage"]
            )
        )

        return {
            "weights": weights,
            "raw_metrics": raw_metrics,
            "normalized_scores": categories,
            "provider_scores": fallback_scores,
            "eligible_providers": list(fallback_scores.keys()),
            "baseline_best_provider": baseline_best,
        }

    # Determine the highest weighted-score provider.
    # This is supporting information for the LLM.
    baseline_best = max(

        provider_scores,

        key=lambda provider: (
            provider_scores[provider]["score"],
            provider_scores[provider]["coverage"]
        )

    )

    return {

        "weights": weights,

        "raw_metrics": raw_metrics,

        "normalized_scores": categories,

        "provider_scores": provider_scores,

        "eligible_providers": list(
            provider_scores.keys()
        ),

        "baseline_best_provider": baseline_best

    }


# ==========================================
# NODE 1: TEXT PREPROCESSING
# ==========================================

async def preprocess_request(state):

    writer = get_stream_writer()

    writer({

        "event": "preprocessing",

        "message": "Processing user requirements..."

    })

    resource = state["resource_type"]

    priorities = state["priorities"]

    captured_stats = state["captured_stats"]

    # --------------------------------------
    # Extract statistics for selected resource
    # --------------------------------------

    resource_stats = {}

    for provider, provider_stats in captured_stats.items():

        resource_stats[provider] = select_resource_stats(

            provider_stats,

            resource

        )

    # --------------------------------------
    # Generate instance name
    # --------------------------------------

    instance_name = state.get("instance_name")

    if not instance_name:

        instance_name = (
            f"cloudsync-{resource}-"
            f"{uuid.uuid4().hex[:8]}"
        )

    # --------------------------------------
    # Query creation
    # --------------------------------------

    query = f"""
You are the provider recommendation agent of CloudSync.

User requirement:
Create a new {resource} instance.

Instance name:
{instance_name}

Provider statistics:
{json.dumps(resource_stats, indent=2)}

User priorities:
{json.dumps(priorities, indent=2)}

Task:
Compare Service 1, Service 2 and Service 3.

Determine which provider is most suitable for
the requested resource based on the supplied
statistics and user priorities.

Consider:
1. Availability
2. Latency
3. Error rate
4. Throughput
5. Carbon footprint

Do not invent or assume missing metrics.

Return one provider and explain your decision.
"""

    writer({

        "event": "preprocessing_complete",

        "resource": resource,

        "message": "Query successfully prepared"

    })

    return {

        "resource_stats": resource_stats,

        "processed_query": query,

        "instance_name": instance_name

    }


# ==========================================
# NODE 2: LLM ANALYSIS
# ==========================================

async def analyze_providers(state):

    writer = get_stream_writer()

    writer({

        "event": "analyzing",

        "message": "Analyzing available cloud providers..."

    })

    # --------------------------------------
    # Calculate comparison scores
    # --------------------------------------

    comparison = calculate_provider_scores(

        state["resource_stats"],

        state["priorities"]

    )

    eligible = comparison["eligible_providers"]

    # --------------------------------------
    # Prepare structured LLM
    # --------------------------------------

    llm = get_llm()

    structured_llm = llm.with_structured_output(
        ProviderRecommendation
    )

    prompt = f"""
{state["processed_query"]}

Additional comparison results:

{json.dumps(comparison, indent=2)}

Eligible providers:
{json.dumps(eligible)}

Instructions:

1. Analyze the actual supplied statistics.
2. Consider all user priority weights.
3. Consider the weighted comparison scores.
4. Consider measurement coverage.
5. Do not invent missing values.
6. Recommend exactly one eligible provider.
7. Explain why that provider is better for
   the requested resource and priorities.

Only choose from the eligible provider list.
"""

    # --------------------------------------
    # LLM execution
    # --------------------------------------

    response = await structured_llm.ainvoke(prompt)

    selected_provider = response.selected_provider

    reasoning = response.reasoning

    # --------------------------------------
    # Validate recommendation
    # --------------------------------------

    if selected_provider not in eligible:

        raise ValueError(
            "LLM selected a provider without comparable statistics"
        )

    # --------------------------------------
    # Send recommendation to frontend
    # --------------------------------------

    writer({

        "event": "recommendation",

        "provider": selected_provider,

        "reason": reasoning,

        "comparison": comparison

    })

    return {

        "selected_provider": selected_provider,

        "recommendation": reasoning,

        "comparison": comparison

    }