import os
from typing import Any, Optional
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from ..agents import CsvValidationError, parse_bank_statement_csv
from ..core.config import SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL
from ..core.database import db_get, db_insert, db_update, rest_headers
from ..core.dependencies import get_user

router = APIRouter()

ALLOWED_DOCUMENT_TYPES = {"application/pdf", "image/jpeg", "image/png", "image/webp"}
CSV_DOCUMENT_TYPES = {"text/csv", "text/plain", "application/csv", "application/vnd.ms-excel", "application/octet-stream"}

@router.post("/api/documents/{category}")
async def upload_document(
    category: str,
    file: UploadFile = File(...),
    asset_id: Optional[str] = Form(None),
    user: dict[str, Any] = Depends(get_user),
) -> dict[str, Any]:
    if category not in ("identity", "financial", "asset"):
        raise HTTPException(status_code=400, detail="Invalid document category")
    if category == "asset":
        if not asset_id:
            raise HTTPException(status_code=400, detail="An asset is required for ownership evidence")
        assets = await db_get("financial_assets", {"id": f"eq.{asset_id}"})
        if not assets or assets[0]["user_id"] != user["id"]:
            raise HTTPException(status_code=404, detail="Asset not found")
        profiles = await db_get("financial_profiles", {"user_id": f"eq.{user['id']}"})
        if not profiles or profiles[0]["status"] not in ("Draft", "Needs Correction"):
            raise HTTPException(status_code=409, detail="Assets cannot be changed after profile submission")
    original_name = os.path.basename(file.filename or "document")
    is_csv = original_name.lower().endswith(".csv")
    if is_csv and category != "financial":
        raise HTTPException(status_code=400, detail="CSV files can only be uploaded as financial evidence")
    if is_csv and file.content_type not in CSV_DOCUMENT_TYPES | {None}:
        raise HTTPException(status_code=400, detail="Unsupported CSV file type")
    if not is_csv and file.content_type not in ALLOWED_DOCUMENT_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF, JPG, JPEG, PNG, WebP, and financial CSV files are allowed")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size must not exceed 10 MB")
    if is_csv:
        try:
            parse_bank_statement_csv(content)
        except CsvValidationError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error

    document_id = str(uuid4())
    mime_type = "text/csv" if is_csv else file.content_type
    storage_path = f"{category}/{user['id']}/{document_id}-{original_name}"
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            f"{SUPABASE_URL}/storage/v1/object/credify-documents/{storage_path}",
            headers={
                "apikey": SUPABASE_SERVICE_ROLE_KEY,
                "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                "Content-Type": mime_type,
            },
            content=content,
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"Storage upload failed: {response.text}")

    data = {
        "id": document_id,
        "user_id": user["id"],
        "file_name": original_name,
        "mime_type": mime_type,
        "file_size": len(content),
        "storage_bucket": "credify-documents",
        "storage_path": storage_path,
        "document_type": category,
    }
    if category == "asset":
        data["asset_id"] = asset_id
    table = "identity_documents" if category == "identity" else "financial_profile_documents"
    return await db_insert(table, data)

@router.get("/api/documents")
async def list_documents(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    identity = await db_get("identity_documents", {"user_id": f"eq.{user['id']}"})
    financial = await db_get("financial_profile_documents", {"user_id": f"eq.{user['id']}"})
    return {"identity": identity, "financial": financial}

@router.post("/api/documents/{document_id}/signed-url")
async def signed_document_url(document_id: str, user: dict[str, Any] = Depends(get_user)) -> dict[str, str]:
    for table in ("identity_documents", "financial_profile_documents"):
        rows = await db_get(table, {"id": f"eq.{document_id}"})
        if rows:
            row = rows[0]
            if row["user_id"] != user["id"] and user["role"] != "bank_officer":
                raise HTTPException(status_code=403, detail="Document access denied")
            async with httpx.AsyncClient(timeout=30) as client:
                response = await client.post(
                    f"{SUPABASE_URL}/storage/v1/object/sign/credify-documents",
                    headers=rest_headers(),
                    json={"expiresIn": 3600, "paths": [row["storage_path"]]},
                )
            if response.status_code >= 400:
                raise HTTPException(status_code=502, detail=response.text)
            signed = response.json()[0]
            return {"url": f"{SUPABASE_URL}/storage/v1{signed['signedURL']}"}
    raise HTTPException(status_code=404, detail="Document not found")
