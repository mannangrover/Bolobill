"""One place that knows how to reach Groq, and what to do when a key stops
working.

A single API key is a single point of failure for the two things that make
this product what it is: Whisper, which hears accented Hindi far better than
the browser does, and the LLM pass that catches the phrasings the rules
miss. Keys fail in ordinary ways — a free-tier quota runs out mid-demo, a key
gets rotated, a rate limit lands at the worst moment.

So a second key can be configured, and it is tried when the first one fails
in a way a different key would actually fix:

  401 Unauthorised     the key is revoked or mistyped
  403 Permission       the key lacks access to the model
  429 Rate limited     this key's quota is spent

Anything else — a network timeout, a malformed response, a 500 at Groq — is
not a key problem, and retrying it with a second key would just double the
user's wait before the same failure. Those propagate immediately, and every
caller already falls back to the browser's speech recognition or the
rule-based path.
"""

import logging
from collections.abc import Awaitable, Callable
from typing import TypeVar

from openai import AsyncOpenAI, AuthenticationError, PermissionDeniedError, RateLimitError

from app.config import settings

logger = logging.getLogger(__name__)

BASE_URL = "https://api.groq.com/openai/v1"

# Failing over helps only when a different key would behave differently.
KEY_FAILURES = (AuthenticationError, PermissionDeniedError, RateLimitError)

T = TypeVar("T")


class GroqNotConfigured(Exception):
    """Raised when no Groq key is set at all."""


def configured_keys() -> list[str]:
    """Every key we can try, primary first, with blanks and duplicates gone."""
    keys: list[str] = []
    for key in (settings.groq_api_key, settings.groq_api_key_backup):
        key = (key or "").strip()
        if key and key not in keys:
            keys.append(key)
    return keys


def groq_available() -> bool:
    return bool(configured_keys())


async def call_groq(operation: Callable[[AsyncOpenAI], Awaitable[T]]) -> T:
    """Run `operation` against Groq, moving to the backup key if the primary
    fails in a way a different key would fix.

    The operation receives a client and is expected to be idempotent, because
    a failover runs it a second time.
    """
    keys = configured_keys()
    if not keys:
        raise GroqNotConfigured("GROQ_API_KEY is not set")

    last_error: Exception | None = None
    for position, key in enumerate(keys):
        client = AsyncOpenAI(api_key=key, base_url=BASE_URL)
        try:
            return await operation(client)
        except KEY_FAILURES as error:
            last_error = error
            remaining = len(keys) - position - 1
            # The key itself is never logged, only which one it was.
            logger.warning(
                "Groq key %d of %d failed with %s; %s",
                position + 1,
                len(keys),
                type(error).__name__,
                f"trying the next key" if remaining else "no keys left",
            )

    assert last_error is not None
    raise last_error
