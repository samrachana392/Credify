from typing import Any

from fastapi import APIRouter, Depends

from ..core.database import db_get, db_insert, db_update
from ..core.dependencies import get_user
from ..schemas import KycIn, ProfileIn

router = APIRouter()

@router.get("/api/me")
async def me(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    rows = await db_get("profiles", {"id": f"eq.{user['id']}"})
    profile = rows[0] if rows else None
    return {**user, "profile": profile}

@router.post("/api/profiles")
async def upsert_profile(payload: ProfileIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    rows = await db_get("profiles", {"id": f"eq.{user['id']}"})
    role = rows[0]["role"] if rows else "applicant"
    data = {"id": user["id"], "email": user["email"], "role": role, **payload.model_dump(exclude_none=True)}
    if rows:
        return await db_update("profiles", "id", user["id"], data)
    return await db_insert("profiles", data)

@router.get("/api/kyc")
async def get_kyc(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    rows = await db_get("applicant_details", {"user_id": f"eq.{user['id']}"})
    return rows[0] if rows else {"status": "Not Submitted"}

@router.put("/api/kyc")
async def save_kyc(payload: KycIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    identity_documents = await db_get("identity_documents", {"user_id": f"eq.{user['id']}"})
    if not identity_documents:
        raise HTTPException(status_code=400, detail="Upload a citizenship document before submitting KYC")
    rows = await db_get("applicant_details", {"user_id": f"eq.{user['id']}"})
    data = {"user_id": user["id"], **payload.model_dump(), "status": "Submitted"}
    if rows:
        if rows[0].get("status") not in ("Needs Correction", "Not Submitted", "Rejected"):
            raise HTTPException(status_code=409, detail="KYC is already under review or verified")
        return await db_update("applicant_details", "user_id", user["id"], data)
    return await db_insert("applicant_details", data)
