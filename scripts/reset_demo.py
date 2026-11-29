"""Put the demo household back to its opening state.

    python -m scripts.reset_demo

The work itself lives in app/services/demo_reset.py, so that the in-app
"start the demo again" button and this command cannot drift apart.
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.services.demo_reset import reset_demo  # noqa: E402


async def main() -> None:
    async with AsyncSessionLocal() as session:
        state = await reset_demo(session)

    print(f"removed {state['bills_removed']} bill(s) from previous runs")
    print(f"inbox   : {state['messages']} messages, all unread")
    print(f"balance : Rs {state['balance']:,.2f}")
    print(f"history : {'intact' if state['history_intact'] else 'MISSING - re-run scripts.seed'}")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
