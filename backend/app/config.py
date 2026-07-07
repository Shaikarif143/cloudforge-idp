from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Loaded from environment variables / .env file."""

    github_token: str = ""          # PAT or GitHub App token with `actions:write`
    github_org: str = "Shaikarif143"
    github_repo: str = "cloudforge-idp"
    github_api_base: str = "https://api.github.com"

    slack_webhook_url: str = ""

    class Config:
        env_file = ".env"


settings = Settings()
