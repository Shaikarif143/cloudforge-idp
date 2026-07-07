from enum import Enum

from pydantic import BaseModel, Field, field_validator


class Environment(str, Enum):
    dev = "dev"
    qa = "qa"
    prod = "prod"


class DeploymentRequest(BaseModel):
    """What a developer submits from the self-service portal form."""

    app_name: str = Field(..., min_length=2, max_length=40)
    environment: Environment
    cpu: str = Field(default="250m", description="e.g. 250m, 500m, 1")
    memory: str = Field(default="256Mi", description="e.g. 256Mi, 1Gi")
    replica_count: int = Field(default=2, ge=1, le=20)
    region: str = Field(default="us-east-1")
    domain_name: str | None = None
    database_required: bool = False

    @field_validator("app_name")
    @classmethod
    def app_name_must_be_dns_safe(cls, v: str) -> str:
        if not v.replace("-", "").isalnum() or not v.islower():
            raise ValueError(
                "app_name must be lowercase alphanumeric with hyphens only "
                "(it becomes a Kubernetes resource name and DNS label)"
            )
        return v


class DeploymentResponse(BaseModel):
    status: str
    app_name: str
    environment: Environment
    workflow_run_url: str | None = None
    message: str


class DeploymentStatus(BaseModel):
    app_name: str
    environment: Environment
    workflow_status: str          # queued | in_progress | completed
    workflow_conclusion: str | None  # success | failure | cancelled | None
    html_url: str | None
