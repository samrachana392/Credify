from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from ..core.database import db_get, db_update
from ..core.dependencies import officer
from ..schemas import FinancingApplicationDecisionIn, ReviewIn

router = APIRouter()

@router.get("/api/officer/kyc")
async def officer_kyc(user: dict[str, Any] = Depends(officer)) -> list[dict[str, Any]]:
    return await db_get("applicant_details", {"order": "created_at.desc"})

@router.post("/api/officer/kyc/{user_id}/review")
async def review_kyc(user_id: str, payload: ReviewIn, user: dict[str, Any] = Depends(officer)) -> dict[str, Any]:
    if payload.status not in ("Submitted", "Under Review", "Verified", "Needs Correction", "Rejected"):
        raise HTTPException(status_code=400, detail="Invalid KYC status")
    data = {"status": payload.status, "reviewed_by": user["id"], "correction_reason": payload.correction_reason}
    return await db_update("applicant_details", "user_id", user_id, data)

@router.get("/api/officer/financial-profiles")
async def officer_profiles(user: dict[str, Any] = Depends(officer)) -> list[dict[str, Any]]:
    return await db_get("financial_profiles", {"order": "created_at.desc"})

@router.get("/api/officer/financial-profiles/{profile_id}")
async def officer_profile_detail(profile_id: str, user: dict[str, Any] = Depends(officer)) -> dict[str, Any]:
    profiles = await db_get("financial_profiles", {"id": f"eq.{profile_id}"})
    if not profiles:
        raise HTTPException(status_code=404, detail="Financial profile not found")
    profile = profiles[0]
    profile_user_id = profile["user_id"]
    sources = await db_get("financial_income_sources", {"profile_id": f"eq.{profile_id}"})
    documents = await db_get("financial_profile_documents", {"user_id": f"eq.{profile_user_id}", "document_type": "eq.financial"})
    assets = await db_get("financial_assets", {"profile_id": f"eq.{profile_id}", "order": "created_at.desc"})
    for asset in assets:
        asset["documents"] = await db_get("financial_profile_documents", {"asset_id": f"eq.{asset['id']}"})
    kyc_rows = await db_get("applicant_details", {"user_id": f"eq.{profile_user_id}"})
    identity_documents = await db_get("identity_documents", {"user_id": f"eq.{profile_user_id}"})
    return {
        "profile": profile,
        "sources": sources,
        "documents": documents,
        "assets": assets,
        "kyc": kyc_rows[0] if kyc_rows else None,
        "identity_documents": identity_documents,
    }

@router.post("/api/officer/financial-profiles/{profile_id}/review")
async def review_profile(profile_id: str, payload: ReviewIn, user: dict[str, Any] = Depends(officer)) -> dict[str, Any]:
    if payload.status not in ("Under Review", "Verified", "Needs Correction", "Rejected"):
        raise HTTPException(status_code=400, detail="Invalid financial profile status")
    data = {"status": payload.status, "reviewed_by": user["id"], "correction_reason": payload.correction_reason}
    updated = await db_update("financial_profiles", "id", profile_id, data)
    if payload.status == "Verified":
        rows = await db_get("financial_profiles", {"id": f"eq.{profile_id}"})
        if rows:
            await db_update("financial_profiles", "id", profile_id, {"version": rows[0].get("version", 1)})
    return updated

@router.get("/api/officer/applications")
async def officer_applications(user: dict[str, Any] = Depends(officer)) -> list[dict[str, Any]]:
    return await db_get("loan_applications", {"order": "created_at.desc"})

@router.get("/api/officer/applications/{application_id}")
async def officer_application(application_id: str, user: dict[str, Any] = Depends(officer)) -> dict[str, Any]:
    rows = await db_get("loan_applications", {"id": f"eq.{application_id}"})
    if not rows:
        raise HTTPException(status_code=404, detail="Application not found")
    application = rows[0]
    kyc = await db_get("applicant_details", {"user_id": f"eq.{application['user_id']}"})
    profile = await db_get("financial_profiles", {"id": f"eq.{application['financial_profile_id']}"})
    identity_documents = await db_get("identity_documents", {"user_id": f"eq.{application['user_id']}"})
    assessments = await db_get(
        "agent_assessments",
        {
            "application_id": f"eq.{application_id}",
            "order": "created_at.desc",
            "limit": "1",
        },
    )
    return {
        "application": application,
        "kyc": kyc[0] if kyc else None,
        "profile": profile[0] if profile else None,
        "snapshot": application["financial_snapshot"],
        "identity_documents": identity_documents,
        "assessment": assessments[0] if assessments else None,
    }

@router.post("/api/officer/applications/{application_id}/review")
async def review_application(
    application_id: str,
    payload: FinancingApplicationDecisionIn,
    user: dict[str, Any] = Depends(officer),
) -> dict[str, Any]:
    applications = await db_get("loan_applications", {"id": f"eq.{application_id}"})
    if not applications:
        raise HTTPException(status_code=404, detail="Financing request not found")

    assessments = await db_get(
        "agent_assessments",
        {
            "application_id": f"eq.{application_id}",
            "order": "created_at.desc",
            "limit": "1",
        },
    )
    if not assessments or assessments[0].get("status") != "completed":
        raise HTTPException(
            status_code=409,
            detail="A completed assessment is required before recording a financing decision.",
        )

    return await db_update(
        "loan_applications",
        "id",
        application_id,
        {
            "status": payload.status,
            "decision_reason": payload.reason,
            "reviewed_by": user["id"],
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
        },
    )
