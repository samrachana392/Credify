import asyncio
import os
import re
from typing import Any

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException

from ..core.database import db_get
from ..core.dependencies import get_user, officer
from ..schemas import ClarifyChatIn

load_dotenv()

router = APIRouter()

PROJECT_KNOWLEDGE = """
Credify is a pre-agentic fintech application for collecting, reviewing, and preserving
alternative financial information for Nepal. Applicants submit identity, financial
profile, asset, and financing-request information. A financing request uses an immutable
financial snapshot for assessment. Bank officers review the evidence and retain the
final lending decision.

The officer assessment has five agents:
- Document Agent: reports document records; document verification is currently simulated.
- Income Agent: analyzes bank-statement CSV transactions, estimates likely income, and
  excludes detected internal transfers, loan deposits, and duplicates where possible.
- Credit Scoring Agent: reports financial indicators; a validated scoring model is not
  currently configured, so a calibrated credit score may be unavailable.
- Compliance Agent: reports configured-rule flags and screening availability. External
  sanctions screening may be unconfigured.
- Decision Agent: provides preliminary decision support and limitations; it does not
  approve or reject a financing request.

Agents run as an assessment pipeline. Results include status and agent-specific findings.
Assessment summaries are generated locally with Ollama. The interface displays progress,
structured findings, complete result data, and an overall summary when available.

Clarify is an explanatory guide to Credify and its assessment workflow. It must not
invent project behavior or applicant facts. If project documentation does not answer a
question, say so. Explain limitations plainly. Never make or imply a lending decision,
and remind officers to verify evidence and make decisions themselves.
"""

AGENT_NAMES = {
    "document": "Document Agent",
    "income": "Income Agent",
    "credit_scoring": "Credit Scoring Agent",
    "compliance": "Compliance Agent",
    "decision": "Decision Agent",
}

APPLICANT_KNOWLEDGE = """
Credify applicants move through these stages:
1. Identity and KYC: enter identity details and upload a citizenship document, then
   submit for the bank's manual review. Needs Correction means the applicant should
   update the requested information and resubmit. Verified KYC is required before
   submitting a financing request.
2. Financial profile: complete the profile and add at least one income source; supporting
   financial evidence and assets may be added. Submit the profile for manual bank review.
   Needs Correction means the applicant should update the profile and resubmit. Verified
   financial profile is also required before a financing request.
3. Financing request: after both KYC and financial profile are verified, submit a request.
   Submitted means it has been received; the applicant interface does not expose a live
   officer-review substage. Information Requested means the bank needs more information;
   follow the bank's note or contact the bank. Approved means the request was approved,
   and the bank will communicate terms and next steps. Rejected means the request was not
   approved; the bank note may explain more.

Explain the applicant's current stage only from the status context supplied below.
Statuses are the only personal application information provided. Do not ask for or infer
identity details, document contents, income amounts, account numbers, or loan terms.
If there is no loan request, explain the verified KYC and financial profile prerequisites.
Do not promise timelines or outcomes, and direct the applicant to their workspace or
bank for actions and details not shown there.
"""

KYC_STATUSES = {"Not Submitted", "Submitted", "Under Review", "Verified", "Needs Correction", "Rejected"}
FINANCIAL_STATUSES = {"Draft", "Submitted", "Under Review", "Verified", "Needs Correction"}
APPLICATION_STATUSES = {"Submitted", "Approved", "Information Requested", "Rejected"}

SENSITIVE_INPUT_PATTERNS = (
    re.compile(r"\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b"),
    re.compile(r"(?<!\d)\+?\d[\d\s().-]{6,}\d(?!\d)"),
    re.compile(r"\b\d{4,}\b"),
)


def contains_sensitive_details(message: str) -> bool:
    return any(pattern.search(message) for pattern in SENSITIVE_INPUT_PATTERNS)


def allowed_status(value: Any, allowed: set[str], fallback: str) -> str:
    return value if isinstance(value, str) and value in allowed else fallback


async def call_nvidia(system_prompt: str, user_message: str) -> str:
    api_key = os.getenv("NVIDIA_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Clarify is not configured. Add NVIDIA_API_KEY to the backend environment.",
        )

    request_payload = {
        "model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "temperature": 0.2,
        "max_tokens": 800,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json=request_payload,
            )
            response.raise_for_status()
    except httpx.TimeoutException as error:
        raise HTTPException(status_code=504, detail="Clarify timed out. Please try again.") from error
    except httpx.HTTPStatusError as error:
        raise HTTPException(
            status_code=502,
            detail=f"NVIDIA could not answer right now (HTTP {error.response.status_code}).",
        ) from error
    except httpx.RequestError as error:
        raise HTTPException(status_code=502, detail="Clarify could not reach NVIDIA. Please try again.") from error

    try:
        body = response.json()
    except ValueError as error:
        raise HTTPException(status_code=502, detail="NVIDIA returned an invalid response.") from error
    choices = body.get("choices", []) if isinstance(body, dict) else []
    answer = choices[0].get("message", {}).get("content") if choices else None
    if not isinstance(answer, str) or not answer.strip():
        raise HTTPException(status_code=502, detail="NVIDIA returned an empty answer.")
    return answer.strip()


@router.post("/api/officer/clarify")
async def ask_clarify(
    payload: ClarifyChatIn,
    user: dict[str, Any] = Depends(officer),
) -> dict[str, str]:
    if contains_sensitive_details(payload.message):
        raise HTTPException(
            status_code=400,
            detail="Please remove applicant identifiers and financial details. Clarify answers general Credify questions.",
        )

    agent_context = (
        f"The officer is viewing the {AGENT_NAMES[payload.selected_agent]}."
        if payload.selected_agent
        else "No agent is currently selected."
    )
    answer = await call_nvidia(
        PROJECT_KNOWLEDGE,
        f"{agent_context}\n\nQuestion: {payload.message}",
    )
    return {"answer": answer}


@router.post("/api/applicant/clarify")
async def ask_applicant_clarify(
    payload: ClarifyChatIn,
    user: dict[str, Any] = Depends(get_user),
) -> dict[str, str]:
    if user["role"] != "applicant":
        raise HTTPException(status_code=403, detail="Applicant access required")
    if payload.selected_agent is not None:
        raise HTTPException(status_code=400, detail="Agent selection is not used in applicant chat.")
    if contains_sensitive_details(payload.message):
        raise HTTPException(
            status_code=400,
            detail="Please don't enter personal identifiers or financial details. Clarify can answer using your stage statuses.",
        )

    user_filter = {"user_id": f"eq.{user['id']}", "select": "status"}
    kyc_rows, financial_rows, applications = await asyncio.gather(
        db_get("applicant_details", user_filter),
        db_get("financial_profiles", user_filter),
        db_get("loan_applications", {**user_filter, "order": "created_at.desc"}),
    )
    kyc_status = allowed_status(
        kyc_rows[0].get("status") if kyc_rows else None,
        KYC_STATUSES,
        "Not Submitted",
    )
    financial_status = allowed_status(
        financial_rows[0].get("status") if financial_rows else None,
        FINANCIAL_STATUSES,
        "Draft",
    )
    application_statuses = [
        allowed_status(application.get("status"), APPLICATION_STATUSES, "Unknown")
        for application in applications
    ]
    current_status = (
        "Applicant's current Credify stage statuses (retrieved for the authenticated user):\n"
        f"- Identity/KYC: {kyc_status}\n"
        f"- Financial profile: {financial_status}\n"
        "- Financing requests: "
        + (", ".join(application_statuses) if application_statuses else "No requests submitted")
    )
    answer = await call_nvidia(
        f"{APPLICANT_KNOWLEDGE}\n\n{current_status}",
        f"Applicant question: {payload.message}",
    )
    return {"answer": answer}
