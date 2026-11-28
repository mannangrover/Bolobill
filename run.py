"""Local dev server entrypoint.

We can't just use `uvicorn app.main:app` on Windows because uvicorn always
picks Windows' "Proactor" event loop, and psycopg (used by the LangGraph
Postgres checkpointer) needs the "Selector" event loop instead. This script
starts the same app but forces the Selector loop.
"""

import asyncio

import uvicorn

from app.main import app

if __name__ == "__main__":
    config = uvicorn.Config(app, host="127.0.0.1", port=8000, reload=False)
    server = uvicorn.Server(config)
    asyncio.run(server.serve(), loop_factory=asyncio.SelectorEventLoop)
