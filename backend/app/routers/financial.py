from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException

from ..core.database import db_delete, db_get, db_insert, db_update
from ..core.dependencies import get_user
from ..schemas import FinancialAssetIn, FinancialProfileIn, IncomeSourceIn

router = APIRouter()

@router.get("/api/financial-profile")
async def get_financial_profile(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    rows = await db_get("financial_profiles", {"user_id": f"eq.{user['id']}"})
    if not rows:
        return {"status": "Draft", "profile": None, "sources": []}
    profile = rows[0]
    sources = await db_get("financial_income_sources", {"user_id": f"eq.{user['id']}", "profile_id": f"eq.{profile['id']}"})
    return {"status": profile["status"], "profile": profile, "sources": sources}

@router.put("/api/financial-profile")
async def save_financial_profile(payload: FinancialProfileIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    rows = await db_get("financial_profiles", {"user_id": f"eq.{user['id']}"})
    data = {"user_id": user["id"], **payload.model_dump(), "status": "Draft"}
    if rows:
        profile = rows[0]
        if profile["status"] not in ("Draft", "Needs Correction"):
            raise HTTPException(status_code=409, detail="Verified or submitted profiles cannot be edited")
        if profile["status"] == "Needs Correction":
            data["status"] = "Draft"
        return await db_update("financial_profiles", "id", profile["id"], data)
    data["id"] = str(uuid4())
    data["version"] = 1
    return await db_insert("financial_profiles", data)

async def editable_financial_profile(user_id: str) -> dict[str, Any]:
    profiles = await db_get("financial_profiles", {"user_id": f"eq.{user_id}"})
    if not profiles:
        raise HTTPException(status_code=400, detail="Create a financial profile before adding assets")
    profile = profiles[0]
    if profile["status"] not in ("Draft", "Needs Correction"):
        raise HTTPException(status_code=409, detail="Assets cannot be changed after profile submission")
    return profile

@router.get("/api/financial-assets")
async def list_financial_assets(user: dict[str, Any] = Depends(get_user)) -> list[dict[str, Any]]:
    assets = await db_get("financial_assets", {"user_id": f"eq.{user['id']}", "order": "created_at.desc"})
    for asset in assets:
        asset["documents"] = await db_get("financial_profile_documents", {"asset_id": f"eq.{asset['id']}"})
    return assets

@router.post("/api/financial-assets")
async def create_financial_asset(payload: FinancialAssetIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    profile = await editable_financial_profile(user["id"])
    data = {
        "id": str(uuid4()),
        "user_id": user["id"],
        "profile_id": profile["id"],
        **payload.model_dump(),
    }
    return await db_insert("financial_assets", data)

@router.patch("/api/financial-assets/{asset_id}")
async def update_financial_asset(asset_id: str, payload: FinancialAssetIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    await editable_financial_profile(user["id"])
    assets = await db_get("financial_assets", {"id": f"eq.{asset_id}"})
    if not assets or assets[0]["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Asset not found")
    return await db_update("financial_assets", "id", asset_id, payload.model_dump())

@router.delete("/api/financial-assets/{asset_id}")
async def delete_financial_asset(asset_id: str, user: dict[str, Any] = Depends(get_user)) -> dict[str, str]:
    await editable_financial_profile(user["id"])
    assets = await db_get("financial_assets", {"id": f"eq.{asset_id}"})
    if not assets or assets[0]["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Asset not found")
    documents = await db_get("financial_profile_documents", {"asset_id": f"eq.{asset_id}"})
    for document in documents:
        await db_update(
            "financial_profile_documents",
            "id",
            document["id"],
            {"asset_id": None, "document_type": "financial"},
        )
    await db_delete("financial_assets", "id", asset_id)
    return {"status": "deleted"}

@router.post("/api/financial-profile/submit")
async def submit_financial_profile(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    rows = await db_get("financial_profiles", {"user_id": f"eq.{user['id']}"})
    if not rows:
        raise HTTPException(status_code=400, detail="Create a financial profile first")
    profile = rows[0]
    if profile["status"] not in ("Draft", "Needs Correction"):
        raise HTTPException(status_code=409, detail="Profile has already been submitted")
    sources = await db_get("financial_income_sources", {"profile_id": f"eq.{profile['id']}"})
    if not sources:
        raise HTTPException(status_code=400, detail="Add at least one income source")
    return await db_update("financial_profiles", "id", profile["id"], {"status": "Submitted"})

@router.get("/api/income-sources")
async def income_sources(user: dict[str, Any] = Depends(get_user)) -> list[dict[str, Any]]:
    return await db_get("financial_income_sources", {"user_id": f"eq.{user['id']}"})

@router.post("/api/income-sources")
async def create_income_source(payload: IncomeSourceIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    profiles = await db_get("financial_profiles", {"user_id": f"eq.{user['id']}"})
    if not profiles:
        raise HTTPException(status_code=400, detail="Create a financial profile first")
    profile = profiles[0]
    if profile["status"] not in ("Draft", "Needs Correction"):
        raise HTTPException(status_code=409, detail="Profile cannot be edited")
    data = {"id": str(uuid4()), "user_id": user["id"], "profile_id": profile["id"], **payload.model_dump()}
    return await db_insert("financial_income_sources", data)

@router.patch("/api/income-sources/{source_id}")
async def update_income_source(source_id: str, payload: IncomeSourceIn, user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    rows = await db_get("financial_income_sources", {"id": f"eq.{source_id}"})
    if not rows or rows[0]["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Income source not found")
    return await db_update("financial_income_sources", "id", source_id, payload.model_dump())

@router.delete("/api/income-sources/{source_id}")
async def delete_income_source(source_id: str, user: dict[str, Any] = Depends(get_user)) -> dict[str, str]:
    rows = await db_get("financial_income_sources", {"id": f"eq.{source_id}"})
    if not rows or rows[0]["user_id"] != user["id"]:
        raise HTTPException(status_code=404, detail="Income source not found")
    await db_delete("financial_income_sources", "id", source_id)
    return {"status": "deleted"}
