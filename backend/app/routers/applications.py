from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException

from ..core.database import db_get, db_insert
from ..core.dependencies import get_user
from ..schemas import FinancingApplicationIn

router = APIRouter()

@router.get("/api/loan-applications")
async def my_applications(user: dict[str, Any] = Depends(get_user)) -> list[dict[str, Any]]:
    return await db_get("loan_applications", {"user_id": f"eq.{user['id']}", "order": "created_at.desc"})

@router.post("/api/loan-applications")
async def submit_application(payload: FinancingApplicationIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    kyc = await db_get("applicant_details", {"user_id": f"eq.{user['id']}"})
    if not kyc or kyc[0]["status"] != "Verified":
        raise HTTPException(status_code=400, detail="Verified KYC is required")
    profiles = await db_get("financial_profiles", {"user_id": f"eq.{user['id']}"})
    if not profiles or profiles[0]["status"] != "Verified":
        raise HTTPException(status_code=400, detail="Verified financial profile is required")
    profile = profiles[0]
    sources = await db_get("financial_income_sources", {"profile_id": f"eq.{profile['id']}"})
    documents = await db_get("financial_profile_documents", {"user_id": f"eq.{user['id']}", "document_type": "eq.financial"})
    assets = await db_get("financial_assets", {"user_id": f"eq.{user['id']}", "profile_id": f"eq.{profile['id']}"})
    requested_collateral = set(payload.selected_collateral_asset_ids)
    if len(requested_collateral) != len(payload.selected_collateral_asset_ids):
        raise HTTPException(status_code=400, detail="A collateral asset can only be selected once")
    user_assets = await db_get("financial_assets", {"user_id": f"eq.{user['id']}"})
    selected_assets = [asset for asset in user_assets if asset["id"] in requested_collateral]
    if len(selected_assets) != len(requested_collateral):
        raise HTTPException(status_code=400, detail="Selected collateral must belong to your account")
    if any(asset["already_pledged"] for asset in selected_assets):
        raise HTTPException(status_code=400, detail="An already pledged asset cannot be selected as collateral")
    if any(asset["ownership_status"] not in ("sole", "shared") for asset in selected_assets):
        raise HTTPException(status_code=400, detail="Only applicant-owned assets can be offered as collateral")
    for asset in selected_assets:
        ownership_documents = await db_get(
            "financial_profile_documents",
            {"asset_id": f"eq.{asset['id']}", "document_type": "eq.asset"},
        )
        if not ownership_documents:
            raise HTTPException(status_code=400, detail=f"Upload ownership evidence for {asset['asset_type']} before offering it as collateral")
    asset_snapshots = []
    for asset in assets:
        asset_documents = await db_get("financial_profile_documents", {"asset_id": f"eq.{asset['id']}"})
        asset_snapshots.append({
            **asset,
            "documents": asset_documents,
            "offered_as_collateral": asset["id"] in requested_collateral,
        })
    snapshot = {
        "financial_profile": profile,
        "financial_profile_version": profile.get("version", 1),
        "income_sources": sources,
        "financial_documents": documents,
        "financial_assets": asset_snapshots,
        "selected_collateral_asset_ids": payload.selected_collateral_asset_ids,
        "snapshot_created_at": datetime.now(timezone.utc).isoformat(),
    }
    data = {
        "id": str(uuid4()),
        "user_id": user["id"],
        "financial_profile_id": profile["id"],
        "financial_snapshot": snapshot,
        "status": "Submitted",
        **payload.model_dump(),
    }
    return await db_insert("loan_applications", data)
