"""Shared helper so every graph node can write a consistent audit_events row
without repeating the same boilerplate. Keeps to the spec's redaction rule:
payloads contain only IDs, statuses, numbers, and short reasons — never raw
bill text."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import AuditEvent


async def write_audit(
    session: AsyncSession,
    *,
    correlation_id: str,
    bill_id: str | None,
    event_type: str,
    payload: dict | None = None,
) -> None:
    session.add(
        AuditEvent(
            correlation_id=uuid.UUID(correlation_id),
            bill_id=uuid.UUID(bill_id) if bill_id else None,
            event_type=event_type,
            payload=payload or {},
        )
    )
