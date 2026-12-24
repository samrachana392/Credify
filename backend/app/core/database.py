from typing import Any

import httpx
from fastapi import HTTPException

from .config import SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL

def rest_headers() -> dict[str, str]:
    return {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
    }

async def db_get(table: str, params: dict[str, str] | None = None) -> list[dict[str, Any]]:
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.get(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers={**rest_headers(), "Prefer": "return=representation"},
            params=params or {},
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=response.text)
    return response.json()

async def db_insert(table: str, data: dict[str, Any]) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers={**rest_headers(), "Prefer": "return=representation"},
            json=data,
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=response.text)
    rows = response.json()
    return rows[0] if isinstance(rows, list) and rows else data

async def db_update(table: str, id_field: str, id_value: str, data: dict[str, Any]) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.patch(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers={**rest_headers(), "Prefer": "return=representation"},
            params={id_field: f"eq.{id_value}"},
            json=data,
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=response.text)
    rows = response.json()
    return rows[0] if isinstance(rows, list) and rows else data

async def db_delete(table: str, id_field: str, id_value: str) -> None:
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.delete(
            f"{SUPABASE_URL}/rest/v1/{table}",
            headers=rest_headers(),
            params={id_field: f"eq.{id_value}"},
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=response.text)
