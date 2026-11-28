from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    app_name: str = "BoloBill"
    environment: str = "development"

    database_url: str
    langgraph_checkpoint_schema: str = "langgraph"

    # LLM Gateway (Groq, OpenAI-compatible API). If groq_api_key is not set,
    # the llm_action_proposal node falls back to its rule-based logic.
    groq_api_key: str | None = None
    groq_model: str = "llama-3.3-70b-versatile"

    # Used to sign the login session cookie. Change this in production.
    session_secret_key: str = "dev-only-insecure-secret-change-me"

    # How often the background scheduler checks for due recurring bills and
    # generates them automatically, for every user.
    recurring_check_interval_seconds: int = 3600


settings = Settings()
