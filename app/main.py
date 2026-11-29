import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException
from starlette.middleware.sessions import SessionMiddleware

from app.api.routes.approvals import router as approvals_router
from app.api.routes.auth import router as auth_router
from app.api.routes.bills import router as bills_router
from app.api.routes.household import router as household_router
from app.api.routes.lookup import router as lookup_router
from app.api.routes.profile import router as profile_router
from app.api.routes.recurring import router as recurring_router
from app.api.routes.voice import router as voice_router
from app.config import settings
from app.db.session import AsyncSessionLocal
from app.graph.runtime import lifespan_graph
from app.services.recurring import run_due_templates

logger = logging.getLogger(__name__)


async def _recurring_bills_scheduler() -> None:
    """Background loop: every `recurring_check_interval_seconds`, check every
    user's recurring bill templates and auto-generate any that are due —
    so a recurring bill gets paid on its due day without anyone clicking
    "run due now"."""
    while True:
        try:
            async with AsyncSessionLocal() as db:
                result = await run_due_templates(db)
                if result.generated:
                    logger.info(
                        "Recurring scheduler: generated %d bill(s) out of %d template(s) checked",
                        result.generated,
                        result.checked,
                    )
        except Exception:
            logger.exception("Recurring scheduler run failed")

        await asyncio.sleep(settings.recurring_check_interval_seconds)


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with lifespan_graph():
        scheduler_task = asyncio.create_task(_recurring_bills_scheduler())
        try:
            yield
        finally:
            scheduler_task.cancel()


app = FastAPI(title=settings.app_name, lifespan=lifespan)

# SECURE_COOKIES is set on the hosted deployment, which has HTTPS. It stays
# off for the local demo, served from http://localhost, where the browser
# would drop a secure cookie and log the user out on every request.
app.add_middleware(
    SessionMiddleware,
    secret_key=settings.session_secret_key,
    https_only=settings.secure_cookies,
    same_site="lax",
)

app.include_router(auth_router)
app.include_router(bills_router)
app.include_router(lookup_router)
app.include_router(approvals_router)
app.include_router(recurring_router)
app.include_router(profile_router)
app.include_router(voice_router)
app.include_router(household_router)

# The React frontend (built with `npm run build` in frontend/, output here).
# SPAStaticFiles falls back to index.html for unknown paths so React Router's
# client-side routes (e.g. /ui/approvals) work on a hard page reload.
class SPAStaticFiles(StaticFiles):
    async def get_response(self, path: str, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code == 404:
                return await super().get_response("index.html", scope)
            raise


FRONTEND_DIST = Path(__file__).parent / "frontend_dist"
app.mount("/ui", SPAStaticFiles(directory=FRONTEND_DIST, html=True), name="ui")


@app.get("/", include_in_schema=False)
async def root() -> RedirectResponse:
    """Opening the port lands you straight on the microphone, which is the
    whole product. Everything else is reachable from there."""
    return RedirectResponse(url="/ui/")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "environment": settings.environment}
