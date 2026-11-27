from typing import Any

from pydantic import (
    BaseModel,
    Field,
    AliasChoices,
    field_validator,
    model_validator,
    ConfigDict
)


class AutomationRequest(BaseModel):

    model_config = ConfigDict(
        populate_by_name=True,
        extra="forbid"
    )

    @model_validator(mode="before")
    @classmethod
    def normalize_legacy_name_field(cls, data):
        if not isinstance(data, dict):
            return data

        normalized = dict(data)
        if "instance_name" not in normalized and "name" in normalized:
            normalized["instance_name"] = normalized["name"]

        normalized.pop("name", None)
        return normalized

    user_id: str = Field(
        validation_alias=AliasChoices(
            "user_id",
            "userId"
        )
    )

    resource_type: str = Field(
        validation_alias=AliasChoices(
            "resource_type",
            "resourceType"
        )
    )

    instance_name: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "instance_name",
            "instanceName",
            "name"
        )
    )

    priorities: dict[str, float] | list[str] = Field(
        validation_alias=AliasChoices(
            "priorities",
            "priorityOrder",
            "priority_order"
        )
    )

    captured_stats: dict[str, dict[str, Any]] = Field(
        validation_alias=AliasChoices(
            "captured_stats",
            "capturedStats",
            "stats",
            "resourceRequirements"
        )
    )

    # ------------------------------
    # Validate resource type
    # ------------------------------

    @field_validator("resource_type", mode="before")
    @classmethod
    def normalize_resource(cls, value):

        value = str(value).lower().strip()

        aliases = {
            "blob storage": "blob",
            "blob_storage": "blob",
            "object storage": "blob",
            "object_storage": "blob",
            "load balancer": "load_balancer",
            "load-balancer": "load_balancer",
            "loadbalancer": "load_balancer",
            "load_balancer": "load_balancer"
        }

        return aliases.get(value, value)

    # ------------------------------
    # Validate priorities
    # ------------------------------

    @field_validator("priorities", mode="before")
    @classmethod
    def normalize_priorities(cls, value):

        if isinstance(value, list):
            return {
                str(item).lower(): 1.0
                for item in value
            }

        if not isinstance(value, dict):
            raise ValueError("Priorities must be a dict or list")

        return value

    @field_validator("priorities")
    @classmethod
    def validate_priorities(cls, value):

        aliases = {
            "availability": "availability",
            "availability_percent": "availability",
            "availabilitypercent": "availability",
            "latency": "latency",
            "latency_ms": "latency",
            "latencyms": "latency",
            "throughput": "throughput",
            "throughput_per_sec": "throughput",
            "throughput_per_second": "throughput",
            "throughput_rps": "throughput",
            "error_rate": "error",
            "error_rate_percent": "error",
            "error-rate": "error",
            "error": "error",
            "carbon": "carbon",
            "carbon_footprint": "carbon",
            "carbon-footprint": "carbon",
            "carbon_grams_per_hour": "carbon",
            "carbon_per_hour": "carbon"
        }

        allowed = {
            "availability",
            "latency",
            "error",
            "throughput",
            "carbon"
        }

        normalized = {}

        for key, weight in value.items():

            canonical_key = aliases.get(str(key).lower(), str(key).lower())

            if canonical_key not in allowed:
                raise ValueError(
                    f"Invalid priority: {canonical_key}"
                )

            if weight is None:
                raise ValueError(f"Priority weight for {canonical_key} is required")

            numeric_weight = float(weight)

            if numeric_weight < 0:
                raise ValueError(
                    "Priority cannot be negative"
                )

            normalized[canonical_key] = normalized.get(canonical_key, 0.0) + numeric_weight

        if sum(normalized.values()) <= 0:
            raise ValueError(
                "At least one priority must be greater than zero"
            )

        return normalized

    # ------------------------------
    # Normalize provider names
    # ------------------------------

    @field_validator("captured_stats", mode="before")
    @classmethod
    def normalize_captured_stats(cls, value):

        if not isinstance(value, dict):
            raise ValueError("Captured statistics must be a dictionary")

        aliases = {
            "service 1": "service1",
            "service 2": "service2",
            "service 3": "service3",
            "1": "service1",
            "2": "service2",
            "3": "service3"
        }

        normalized = {}

        for provider, stats in value.items():

            if provider in {"online", "status"}:
                continue

            provider_name = str(provider).lower().strip()
            provider_name = aliases.get(provider_name, provider_name)

            if provider_name not in {"service1", "service2", "service3"}:
                raise ValueError(
                    f"Invalid provider: {provider_name}"
                )

            if not isinstance(stats, dict):
                raise ValueError(
                    f"Statistics for {provider_name} must be an object"
                )

            normalized[provider_name] = stats

        return normalized

    @field_validator("captured_stats")
    @classmethod
    def validate_providers(cls, value):

        aliases = {
            "service 1": "service1",
            "service 2": "service2",
            "service 3": "service3"
        }

        normalized = {}

        for provider, stats in value.items():

            provider = str(provider).lower().strip()

            provider = aliases.get(
                provider,
                provider
            )

            if provider not in {
                "service1",
                "service2",
                "service3"
            }:
                raise ValueError(
                    f"Invalid provider: {provider}"
                )

            if not isinstance(stats, dict):
                raise ValueError(
                    f"Statistics for {provider} must be an object"
                )

            normalized[provider] = stats

        return normalized

    # ------------------------------
    # Validate request
    # ------------------------------

    @model_validator(mode="after")
    def validate_request(self):

        if not self.user_id.strip():
            raise ValueError("user_id is required")

        if self.resource_type not in {
            "database",
            "blob",
            "compute",
            "load_balancer"
        }:
            raise ValueError(
                "Invalid resource type"
            )

        if not self.captured_stats:
            raise ValueError(
                "Captured statistics are required"
            )

        return self