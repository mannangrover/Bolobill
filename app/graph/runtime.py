"""Owns the LangGraph checkpointer's database connection and the compiled
graph instance for the app's lifetime.

The checkpointer is what makes interrupt()/resume work: every step of every
graph run is saved to Postgres (in the `langgraph` schema), keyed by
`thread_id` (we use the bill's correlation_id). FastAPI's lifespan hook
opens this connection once at startup and closes it at shutdown.
"""

from contextlib import asynccontextmanager

from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

from sqlalchemy import text

from app.config import settings
from app.db.session import engine
from app.graph.lifecycle_graph import build_graph


def _psycopg_conn_string() -> str:
    """Convert our SQLAlchemy asyncpg URL into a psycopg3 connection string
    that points at the dedicated 'langgraph' schema via search_path.

    SSL is only requested when the original URL asked for it. A local
    Postgres (the Docker Compose service) does not speak TLS, so forcing
    sslmode=require there would make every graph run fail at startup."""
    url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")

    wants_ssl = "ssl=require" in url or "sslmode=require" in url
    url = url.replace("?ssl=require", "").replace("&ssl=require", "")
    url = url.replace("?sslmode=require", "").replace("&sslmode=require", "")

    params = [f"options=-csearch_path%3D{settings.langgraph_checkpoint_schema}"]
    if wants_ssl:
        params.insert(0, "sslmode=require")

    separator = "&" if "?" in url else "?"
    return f"{url}{separator}" + "&".join(params)


async def _ensure_checkpoint_schema() -> None:
    """The checkpointer connects with search_path pinned to the langgraph
    schema, so that schema has to exist before setup() runs."""
    schema = settings.langgraph_checkpoint_schema
    async with engine.begin() as conn:
        await conn.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{schema}"'))


_graph = None


def get_graph():
    if _graph is None:
        raise RuntimeError("Graph not initialized — did the app startup lifespan run?")
    return _graph


@asynccontextmanager
async def lifespan_graph():
    global _graph
    await _ensure_checkpoint_schema()
    async with AsyncPostgresSaver.from_conn_string(_psycopg_conn_string()) as checkpointer:
        await checkpointer.setup()  # creates langgraph's checkpoint tables if missing
        _graph = build_graph(checkpointer)
        try:
            yield
        finally:
            _graph = None
