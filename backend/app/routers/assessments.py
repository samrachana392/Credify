from typing import Any
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status

from ..agents import run_assessment
from ..core.database import db_get, db_insert
from ..core.dependencies import officer

router = APIRouter()


@router.post(
    "/api/officer/applications/{application_id}/assessment",
    status_code=status.HTTP_202_ACCEPTED,
)
async def start_application_assessment(
    application_id: str,
    background_tasks: BackgroundTasks,
    user: dict[str, Any] = Depends(officer),
) -> dict[str, Any]:
    applications = await db_get("loan_applications", {"id": f"eq.{application_id}"})
    if not applications:
        raise HTTPException(status_code=404, detail="Financing request not found")

    running = await db_get(
        "agent_assessments",
        {
            "application_id": f"eq.{application_id}",
            "status": "eq.running",
            "order": "created_at.desc",
            "limit": "1",
        },
    )
    if running:
        return running[0]

    try:
        assessment = await db_insert(
            "agent_assessments",
            {
                "id": str(uuid4()),
                "application_id": application_id,
                "requested_by": user["id"],
                "status": "running",
                "results": {},
            },
        )
    except HTTPException:
        running = await db_get(
            "agent_assessments",
            {
                "application_id": f"eq.{application_id}",
                "status": "eq.running",
                "order": "created_at.desc",
                "limit": "1",
            },
        )
        if not running:
            raise
        return running[0]
    background_tasks.add_task(run_assessment, assessment["id"], application_id)
    return assessment


@router.get("/api/officer/applications/{application_id}/assessment")
async def latest_application_assessment(
    application_id: str,
    user: dict[str, Any] = Depends(officer),
) -> dict[str, Any] | None:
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
    return assessments[0] if assessments else None
