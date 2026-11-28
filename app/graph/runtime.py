"""Owns the LangGraph checkpointer's database connection and the compiled
graph instance for the app's lifetime.

The checkpointer is what makes interrupt()/resume work: every step of every
graph run is saved to Postgres (in the `langgraph` schema), keyed by
`thread_id` (we use the bill's correlation_id). FastAPI's lifespan hook
opens this connection once at startup and closes it at shutdown.
"""

from contextlib import asynccontextmanager

from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

from app.config import settings
from app.graph.lifecycle_graph import build_graph


def _psycopg_conn_string() -> str:
    """Convert our SQLAlchemy asyncpg URL into a psycopg3 connection string
    that points at the dedicated 'langgraph' schema via search_path."""
    url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
    # asyncpg uses `ssl=require`; psycopg3 uses `sslmode=require` — strip and re-add correctly
    url = url.replace("?ssl=require", "").replace("&ssl=require", "")
    separator = "&" if "?" in url else "?"
    return (
        f"{url}{separator}sslmode=require"
        f"&options=-csearch_path%3D{settings.langgraph_checkpoint_schema}"
    )


_graph = None


def get_graph():
    if _graph is None:
        raise RuntimeError("Graph not initialized — did the app startup lifespan run?")
    return _graph


@asynccontextmanager
async def lifespan_graph():
    global _graph
    async with AsyncPostgresSaver.from_conn_string(_psycopg_conn_string()) as checkpointer:
        await checkpointer.setup()  # creates langgraph's checkpoint tables if missing
        _graph = build_graph(checkpointer)
        try:
            yield
        finally:
            _graph = None
