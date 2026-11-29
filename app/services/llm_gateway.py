"""LLM Gateway.

Turns the bill context gathered by earlier graph nodes (amount, account
balance, duplicate/anomaly flags, etc.) into a structured action proposal,
using Groq's OpenAI-compatible chat completions API.

We use "tool calling" to force the model to respond in a fixed JSON shape —
this avoids the model replying with free-form text we'd have to parse.

If GROQ_API_KEY isn't configured, or the API call fails for any reason,
callers should catch the exception and fall back to rule-based logic
(see app/graph/nodes/llm_proposal.py).
"""

import json
from dataclasses import dataclass


from app.config import settings
from app.services.groq_client import GroqNotConfigured, call_groq
from app.core.enums import LLMAction

SYSTEM_PROMPT = """You are BoloBill's bill-review assistant.

You will be given structured context about a single household bill that has
just been submitted, including basic checks already performed by the system
(duplicate detection, anomaly detection, account balance, etc.).

Your job is to recommend ONE action for this bill, choosing from:
- AUTO_PAY: the bill looks normal and safe to pay automatically.
- REQUEST_APPROVAL: something is unusual (e.g. high amount, anomaly, new
  biller, low balance) and a human should review before paying.
- RECOMMEND_DELAY: paying now isn't urgent or advisable; suggest waiting.
- NEEDS_CORRECTION: the bill data itself looks invalid or incomplete.
- MARK_DUPLICATE_SUSPECTED: this looks like a duplicate of an existing bill.
- IGNORE_NOT_A_BILL: this doesn't look like a real bill at all.

Be conservative: if in doubt, prefer REQUEST_APPROVAL over AUTO_PAY. Give a
confidence score between 0.0 and 1.0 for your recommendation, a risk level
(LOW/MEDIUM/HIGH), and a short, plain-language rationale a non-technical user
could understand. A separate policy engine makes the final call — your job is
just to provide a well-reasoned recommendation."""

_TOOL_SCHEMA = {
    "type": "function",
    "function": {
        "name": "submit_bill_assessment",
        "description": "Report the assessment of a household bill for payment processing.",
        "parameters": {
            "type": "object",
            "properties": {
                "action": {
                    "type": "string",
                    "enum": [a.value for a in LLMAction],
                    "description": "The recommended action for this bill.",
                },
                "confidence": {
                    "type": "number",
                    "description": "Confidence in this recommendation, from 0.0 to 1.0.",
                },
                "risk_level": {
                    "type": "string",
                    "enum": ["LOW", "MEDIUM", "HIGH"],
                },
                "rationale": {
                    "type": "string",
                    "description": "A short, plain-language explanation of why this action was chosen.",
                },
                "missing_fields": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Names of any fields that look missing or invalid (empty list if none).",
                },
                "recommended_next_step": {
                    "type": "string",
                    "description": "What should happen next, e.g. 'Proceed with automatic payment.'",
                },
            },
            "required": [
                "action",
                "confidence",
                "risk_level",
                "rationale",
                "missing_fields",
                "recommended_next_step",
            ],
        },
    },
}


@dataclass
class LLMProposal:
    action: str
    confidence: float
    risk_level: str
    rationale: str
    missing_fields: list[str]
    recommended_next_step: str


class LLMGatewayNotConfigured(Exception):
    """Raised when GROQ_API_KEY is not set."""


async def propose_action(context: dict) -> LLMProposal:
    async def ask(client):
        return await client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": json.dumps(context, indent=2, default=str)},
            ],
            tools=[_TOOL_SCHEMA],
            tool_choice={"type": "function", "function": {"name": "submit_bill_assessment"}},
            temperature=0,
        )

    try:
        response = await call_groq(ask)
    except GroqNotConfigured as error:
        raise LLMGatewayNotConfigured(str(error)) from error

    tool_call = response.choices[0].message.tool_calls[0]
    args = json.loads(tool_call.function.arguments)

    return LLMProposal(
        action=args["action"],
        confidence=float(args["confidence"]),
        risk_level=args["risk_level"],
        rationale=args["rationale"],
        missing_fields=args.get("missing_fields") or [],
        recommended_next_step=args["recommended_next_step"],
    )
