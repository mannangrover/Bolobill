"""Module 4 — The LangGraph lifecycle graph.

Wires all 13 nodes into the single graph described in the spec:

  validate_extraction -> load_context -> verify_sender -> confirm_with_biller
    -> detect_duplicate -> detect_anomaly
    -> llm_action_proposal -> evaluate_policy -> route_decision
      -> [create_approval_task | simulate_payment | reconcile_payment]
        -> (create_approval_task may pause here for a human, then resume into
            simulate_payment or reconcile_payment)
        -> reconcile_payment -> write_audit_event -> END
"""

from langgraph.graph import END, StateGraph

from app.core.enums import PolicyDecision
from app.graph.nodes.anomaly import detect_anomaly
from app.graph.nodes.bbps import confirm_with_biller
from app.graph.nodes.approval import create_approval_task
from app.graph.nodes.context import load_context
from app.graph.nodes.duplicate import detect_duplicate
from app.graph.nodes.final_audit import write_audit_event
from app.graph.nodes.llm_proposal import llm_action_proposal
from app.graph.nodes.payment import simulate_payment
from app.graph.nodes.policy import evaluate_policy
from app.graph.nodes.reconcile import reconcile_payment
from app.graph.nodes.sender import verify_sender
from app.graph.nodes.validation import validate_extraction
from app.graph.state import BillLifecycleState


async def route_decision(state: BillLifecycleState) -> dict:
    """Pass-through node matching the spec's diagram. The actual branching
    decision is made by `_route_after_policy` based on `policy_decision`,
    which was already computed by evaluate_policy."""
    return {}


def _route_after_policy(state: BillLifecycleState) -> str:
    decision = state.get("policy_decision")
    if decision == PolicyDecision.ALLOW_AUTO_PAY.value:
        return "simulate_payment"
    if decision == PolicyDecision.REQUIRE_APPROVAL.value:
        return "create_approval_task"
    # REQUIRE_CORRECTION or BLOCK_PAYMENT -> skip straight to reconciliation
    return "reconcile_payment"


def _route_after_approval(state: BillLifecycleState) -> str:
    if state.get("approval_decision") == "APPROVED":
        return "simulate_payment"
    return "reconcile_payment"


def build_graph(checkpointer) -> "CompiledStateGraph":
    graph = StateGraph(BillLifecycleState)

    graph.add_node("validate_extraction", validate_extraction)
    graph.add_node("load_context", load_context)
    graph.add_node("verify_sender", verify_sender)
    graph.add_node("confirm_with_biller", confirm_with_biller)
    graph.add_node("detect_duplicate", detect_duplicate)
    graph.add_node("detect_anomaly", detect_anomaly)
    graph.add_node("llm_action_proposal", llm_action_proposal)
    graph.add_node("evaluate_policy", evaluate_policy)
    graph.add_node("route_decision", route_decision)
    graph.add_node("create_approval_task", create_approval_task)
    graph.add_node("simulate_payment", simulate_payment)
    graph.add_node("reconcile_payment", reconcile_payment)
    graph.add_node("write_audit_event", write_audit_event)

    graph.set_entry_point("validate_extraction")
    graph.add_edge("validate_extraction", "load_context")
    graph.add_edge("load_context", "verify_sender")
    graph.add_edge("verify_sender", "confirm_with_biller")
    graph.add_edge("confirm_with_biller", "detect_duplicate")
    graph.add_edge("detect_duplicate", "detect_anomaly")
    graph.add_edge("detect_anomaly", "llm_action_proposal")
    graph.add_edge("llm_action_proposal", "evaluate_policy")
    graph.add_edge("evaluate_policy", "route_decision")

    graph.add_conditional_edges(
        "route_decision",
        _route_after_policy,
        {
            "simulate_payment": "simulate_payment",
            "create_approval_task": "create_approval_task",
            "reconcile_payment": "reconcile_payment",
        },
    )

    graph.add_conditional_edges(
        "create_approval_task",
        _route_after_approval,
        {
            "simulate_payment": "simulate_payment",
            "reconcile_payment": "reconcile_payment",
        },
    )

    graph.add_edge("simulate_payment", "reconcile_payment")
    graph.add_edge("reconcile_payment", "write_audit_event")
    graph.add_edge("write_audit_event", END)

    return graph.compile(checkpointer=checkpointer)
