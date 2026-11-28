"""Kicks off the LangGraph lifecycle graph for a bill (replaces the Module 3 stub).

Runs synchronously: the API request waits for the graph to either finish
(PAID/FAILED/NEEDS_CORRECTION) or pause for human approval, then returns the
outcome. The bill's `correlation_id` is used as the LangGraph `thread_id` —
this is the key the Postgres checkpointer uses to save/resume this run's state.
"""

import logging

from app.graph.runtime import get_graph
from app.graph.state import BillLifecycleState
from app.models import Bill

logger = logging.getLogger("bolobill.graph")


async def trigger_lifecycle_graph(bill: Bill) -> dict:
    graph = get_graph()

    fields = bill.extracted_fields or {}

    initial_state: BillLifecycleState = {
        "bill_id": str(bill.id),
        "correlation_id": str(bill.correlation_id),
        "account_id": str(bill.account_id),
        "biller_id": str(bill.biller_id),
        "amount": float(bill.amount),
        "due_date": bill.due_date.isoformat(),
        "extracted_fields": bill.extracted_fields,
        # Lets verify_sender find the message this bill came from. Absent for
        # bills entered by hand or generated from a recurring template, which
        # is exactly right -- there is no sender to verify.
        "sms_message_id": fields.get("sms_message_id"),
        "channel": fields.get("channel", "app"),
    }

    config = {"configurable": {"thread_id": str(bill.correlation_id)}}
    result = await graph.ainvoke(initial_state, config=config)

    logger.info("Graph run for bill_id=%s finished with: %s", bill.id, result)
    return result
