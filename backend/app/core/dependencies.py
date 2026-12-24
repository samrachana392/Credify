from typing import Any

import httpx
from fastapi import Depends, Header, HTTPException

from .config import SUPABASE_ANON_KEY, SUPABASE_URL
from .database import db_get

async def get_user(authorization: str = Header(...)) -> dict[str, Any]:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1]
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.get(
            f"{SUPABASE_URL}/auth/v1/user",
            headers={"apikey": SUPABASE_ANON_KEY, "Authorization": f"Bearer {token}"},
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    user = response.json()
    rows = await db_get("profiles", {"id": f"eq.{user['id']}"})
    role = rows[0]["role"] if rows else "applicant"
    return {"id": user["id"], "email": user.get("email"), "role": role}

async def officer(user: dict[str, Any] = Depends(get_user)) -> dict[str, Any]:
    if user["role"] != "bank_officer":
        raise HTTPException(status_code=403, detail="Bank officer access required")
    return user
