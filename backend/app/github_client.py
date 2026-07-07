"""
Thin wrapper around the GitHub REST API for triggering and polling
`workflow_dispatch` runs. This is what makes the portal's "Deploy" button
actually kick off the GitHub Actions CI/CD pipeline instead of shelling out
to Terraform/kubectl directly — the pipeline stays the single source of
truth for how deployments happen, the portal is just a friendly front door.
"""

from __future__ import annotations

import httpx

from app.config import settings


class GitHubClientError(Exception):
    pass


class GitHubClient:
    def __init__(self) -> None:
        self._base_url = settings.github_api_base
        self._headers = {
            "Authorization": f"Bearer {settings.github_token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }

    async def dispatch_workflow(
        self,
        workflow_file: str,
        ref: str,
        inputs: dict,
    ) -> None:
        """Trigger a `workflow_dispatch` event, e.g. deploy.yml."""
        url = (
            f"{self._base_url}/repos/{settings.github_org}/{settings.github_repo}"
            f"/actions/workflows/{workflow_file}/dispatches"
        )
        payload = {"ref": ref, "inputs": inputs}

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(url, headers=self._headers, json=payload)

        if resp.status_code != 204:
            raise GitHubClientError(
                f"Failed to dispatch workflow ({resp.status_code}): {resp.text}"
            )

    async def get_latest_run(self, workflow_file: str, branch: str = "main") -> dict | None:
        """Fetch the most recent run of a workflow, used for status polling."""
        url = (
            f"{self._base_url}/repos/{settings.github_org}/{settings.github_repo}"
            f"/actions/workflows/{workflow_file}/runs"
        )
        params = {"branch": branch, "per_page": 1}

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(url, headers=self._headers, params=params)

        if resp.status_code != 200:
            raise GitHubClientError(
                f"Failed to fetch workflow runs ({resp.status_code}): {resp.text}"
            )

        runs = resp.json().get("workflow_runs", [])
        return runs[0] if runs else None


github_client = GitHubClient()
