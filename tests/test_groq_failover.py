"""The backup key only earns its place if it is tried at the right moment.

Trying it too eagerly doubles every outage into two round trips before the
user gets their fallback; trying it too rarely means the second key is
decoration. These pin down the line between the two.
"""

import httpx
import pytest
from openai import AuthenticationError, APITimeoutError, RateLimitError

from app.config import settings
from app.services import groq_client
from app.services.groq_client import GroqNotConfigured, call_groq, configured_keys


@pytest.fixture
def keys(monkeypatch):
    def set_keys(primary, backup=None):
        monkeypatch.setattr(settings, "groq_api_key", primary)
        monkeypatch.setattr(settings, "groq_api_key_backup", backup)
    return set_keys


def _response(status):
    request = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    return httpx.Response(status, request=request)


def _auth_error():
    return AuthenticationError("revoked", response=_response(401), body=None)


def _rate_limit():
    return RateLimitError("slow down", response=_response(429), body=None)


def test_no_key_configured_is_distinguishable(keys):
    keys(None, None)
    assert configured_keys() == []
    with pytest.raises(GroqNotConfigured):
        import asyncio
        asyncio.run(call_groq(lambda client: None))


def test_primary_is_used_first(keys):
    keys("primary", "backup")
    assert configured_keys() == ["primary", "backup"]


def test_the_same_key_twice_is_not_two_keys(keys):
    """A copy-paste slip in the dashboard should not buy a second attempt
    that is guaranteed to fail the same way."""
    keys("same", "same")
    assert configured_keys() == ["same"]


def test_blank_backup_is_ignored(keys):
    keys("primary", "   ")
    assert configured_keys() == ["primary"]


@pytest.mark.asyncio
async def test_revoked_primary_falls_through_to_backup(keys):
    keys("revoked", "good")
    seen = []

    async def operation(client):
        seen.append(client.api_key)
        if client.api_key == "revoked":
            raise _auth_error()
        return "transcribed"

    assert await call_groq(operation) == "transcribed"
    assert seen == ["revoked", "good"]


@pytest.mark.asyncio
async def test_rate_limited_primary_falls_through(keys):
    """The quota running out mid-demo is the case this exists for."""
    keys("spent", "fresh")

    async def operation(client):
        if client.api_key == "spent":
            raise _rate_limit()
        return "ok"

    assert await call_groq(operation) == "ok"


@pytest.mark.asyncio
async def test_a_timeout_does_not_burn_the_backup(keys):
    """A network failure is not a key failure. Retrying it would double the
    user's wait before the same browser fallback they would have got anyway."""
    keys("primary", "backup")
    attempts = []

    async def operation(client):
        attempts.append(client.api_key)
        raise APITimeoutError(request=httpx.Request("POST", "https://api.groq.com"))

    with pytest.raises(APITimeoutError):
        await call_groq(operation)
    assert attempts == ["primary"]


@pytest.mark.asyncio
async def test_both_keys_dead_raises_the_last_error(keys):
    """The caller needs a real exception to fall back on, not None."""
    keys("dead", "also-dead")

    async def operation(client):
        raise _auth_error()

    with pytest.raises(AuthenticationError):
        await call_groq(operation)


@pytest.mark.asyncio
async def test_a_working_primary_never_touches_the_backup(keys):
    keys("good", "backup")
    attempts = []

    async def operation(client):
        attempts.append(client.api_key)
        return "fine"

    assert await call_groq(operation) == "fine"
    assert attempts == ["good"]


def test_no_key_is_ever_logged(keys, caplog):
    """Logs get pasted into issues and chat windows."""
    keys("gsk_secret_value", "gsk_other_secret")
    import asyncio

    async def operation(client):
        raise _auth_error()

    with caplog.at_level("WARNING", logger=groq_client.__name__):
        with pytest.raises(AuthenticationError):
            asyncio.run(call_groq(operation))

    assert "gsk_secret_value" not in caplog.text
    assert "gsk_other_secret" not in caplog.text
    assert "key 1 of 2" in caplog.text
