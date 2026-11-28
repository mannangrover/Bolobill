"""Shared logic for generating bills from recurring templates that are due.

Used by both POST /recurring/run-due (manual trigger, scoped to the logged-in
user) and the background scheduler in app/main.py (runs for every user,
automatically, once a day) so both paths behave identically.
"""

import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Account, RecurringBillTemplate
from app.schemas.recurring import RecurringRunDueResponse
from app.services.bill_submission import submit_bill


async def run_due_templates(db: AsyncSession, user_id: uuid.UUID | None = None) -> RecurringRunDueResponse:
    """Scan active recurring templates and generate bills for any that are due
    this month and haven't already been generated.

    If user_id is given, only that user's templates are considered (used by
    the manual "run due now" button). If user_id is None, every active
    template is considered (used by the automatic background scheduler).
    """
    today = date.today()

    query = select(RecurringBillTemplate).where(RecurringBillTemplate.is_active.is_(True))
    if user_id is not None:
        query = query.join(Account, RecurringBillTemplate.account_id == Account.id).where(
            Account.user_id == user_id
        )
    templates = list((await db.execute(query)).scalars().all())

    checked = 0
    generated_results = []

    for template in templates:
        checked += 1

        # Already generated this month? Skip.
        if (
            template.last_generated_year == today.year
            and template.last_generated_month == today.month
        ):
            continue

        # Not due yet this month? Skip (we only generate on/after the due day).
        if today.day < template.day_of_month:
            continue

        due_date = date(today.year, today.month, template.day_of_month)

        submission = await submit_bill(
            db,
            account_id=template.account_id,
            biller_id=template.biller_id,
            amount=template.expected_amount,
            due_date=due_date,
            extracted_fields={"source": "recurring_template", "template_id": str(template.id)},
        )

        template.last_generated_year = today.year
        template.last_generated_month = today.month
        await db.commit()

        generated_results.append(submission)

    return RecurringRunDueResponse(
        checked=checked, generated=len(generated_results), results=generated_results
    )
