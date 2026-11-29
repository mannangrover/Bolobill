from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    app_name: str = "BoloBill"
    environment: str = "development"

    # Marks the session cookie HTTPS-only. Off by default because the local
    # demo is served from http://localhost, where a secure cookie would be
    # dropped and the user logged out on every request. The hosted deployment
    # turns it on.
    secure_cookies: bool = False

    # Default points at the Docker Compose Postgres service, so the app
    # starts with no .env file present at all.
    database_url: str = "postgresql+asyncpg://bolobill:bolobill@db:5432/bolobill"
    langgraph_checkpoint_schema: str = "langgraph"

    # LLM Gateway (Groq, OpenAI-compatible API). If groq_api_key is not set,
    # the llm_action_proposal node falls back to its rule-based logic.
    groq_api_key: str | None = None
    # A second key, tried only when the first is revoked, rate-limited or
    # lacks access to the model. See app/services/groq_client.py.
    groq_api_key_backup: str | None = None
    # Groq retires models on a schedule, and a retired name fails as a 404
    # that the LLM fallback swallows — the product keeps working on rules and
    # nothing looks wrong from outside. If the second-pass parser goes quiet,
    # check this name against console.groq.com/docs/models first.
    groq_model: str = "openai/gpt-oss-120b"

    # Used to sign the login session cookie. Change this in production.
    session_secret_key: str = "dev-only-insecure-secret-change-me"

    # How often the background scheduler checks for due recurring bills and
    # generates them automatically, for every user.
    recurring_check_interval_seconds: int = 3600

    # Speech-to-text. When groq_api_key is set we transcribe uploaded audio
    # with Whisper on Groq; when it is not, the browser's own
    # SpeechRecognition does the job client-side and never calls us.
    groq_whisper_model: str = "whisper-large-v3"
    default_speech_language: str = "hi"

    @field_validator("database_url")
    @classmethod
    def _use_asyncpg(cls, value: str) -> str:
        """Accept the plain connection string hosting platforms hand out.

        Render, Heroku, Fly and Railway all inject a URL beginning
        ``postgres://`` or ``postgresql://``. SQLAlchemy needs the driver
        named, so we name it here rather than asking whoever is deploying to
        hand-edit a string they did not write. Everything downstream reads
        this one value, including Alembic and the LangGraph checkpointer,
        which strips the driver back off for psycopg.
        """
        for prefix in ("postgresql+", "postgres+"):
            if value.startswith(prefix):
                return value
        if value.startswith("postgres://"):
            return "postgresql+asyncpg://" + value[len("postgres://"):]
        if value.startswith("postgresql://"):
            return "postgresql+asyncpg://" + value[len("postgresql://"):]
        return value


settings = Settings()
