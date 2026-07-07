from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.github_client import GitHubClientError, github_client
from app.models import DeploymentRequest, DeploymentResponse, DeploymentStatus

app = FastAPI(
    title="CloudForge Portal API",
    description="Self-service deployment API backing the CloudForge IDP frontend.",
    version="1.0.0",
)

# In production, restrict this to the actual portal domain.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/healthz")
def healthz():
    """Liveness probe target."""
    return {"status": "ok"}


@app.get("/readyz")
def readyz():
    """Readiness probe target — extend with DB/dependency checks as needed."""
    return {"status": "ready"}


@app.post("/api/v1/deployments", response_model=DeploymentResponse)
async def create_deployment(request: DeploymentRequest):
    """
    Called when a developer fills out the portal form and clicks Deploy.
    Dispatches the `deploy.yml` GitHub Actions workflow with the developer's
    chosen parameters, rather than touching AWS/Kubernetes directly.
    """
    inputs = {
        "environment": request.environment.value,
        "app_name": request.app_name,
        "cpu": request.cpu,
        "memory": request.memory,
        "replica_count": str(request.replica_count),
        "region": request.region,
        "domain_name": request.domain_name or "",
        "database_required": str(request.database_required).lower(),
    }

    try:
        await github_client.dispatch_workflow(
            workflow_file="deploy.yml",
            ref="main",
            inputs=inputs,
        )
    except GitHubClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return DeploymentResponse(
        status="triggered",
        app_name=request.app_name,
        environment=request.environment,
        workflow_run_url=None,  # populated by polling /status shortly after dispatch
        message=(
            f"Deployment pipeline triggered for '{request.app_name}' "
            f"in {request.environment.value}. Track progress via /status."
        ),
    )


@app.get("/api/v1/deployments/{app_name}/status", response_model=DeploymentStatus)
async def get_deployment_status(app_name: str, environment: str = "dev"):
    """Poll the latest deploy.yml run so the portal can show live progress."""
    try:
        run = await github_client.get_latest_run(workflow_file="deploy.yml")
    except GitHubClientError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    if run is None:
        raise HTTPException(status_code=404, detail="No workflow runs found yet")

    return DeploymentStatus(
        app_name=app_name,
        environment=environment,
        workflow_status=run["status"],
        workflow_conclusion=run.get("conclusion"),
        html_url=run.get("html_url"),
    )
