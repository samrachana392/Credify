import unittest
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException
from pydantic import ValidationError

from app.routers.officer import review_application
from app.schemas import FinancingApplicationDecisionIn


class FinancingApplicationDecisionSchemaTests(unittest.TestCase):
    def test_reason_is_trimmed(self):
        decision = FinancingApplicationDecisionIn(status="Approved", reason="  Reviewed and approved.  ")

        self.assertEqual(decision.reason, "Reviewed and approved.")

    def test_reason_must_not_be_blank(self):
        with self.assertRaises(ValidationError):
            FinancingApplicationDecisionIn(status="Rejected", reason="   ")

    def test_status_must_be_a_supported_officer_outcome(self):
        with self.assertRaises(ValidationError):
            FinancingApplicationDecisionIn(status="Submitted", reason="Review complete.")


class FinancingApplicationDecisionRouteTests(unittest.IsolatedAsyncioTestCase):
    @patch("app.routers.officer.db_update", new_callable=AsyncMock)
    @patch("app.routers.officer.db_get", new_callable=AsyncMock)
    async def test_decision_requires_a_completed_assessment(self, db_get, db_update):
        db_get.side_effect = [[{"id": "application-1"}], [{"status": "running"}]]
        payload = FinancingApplicationDecisionIn(status="Approved", reason="Manual review complete.")

        with self.assertRaises(HTTPException) as raised:
            await review_application("application-1", payload, {"id": "officer-1"})

        self.assertEqual(raised.exception.status_code, 409)
        db_update.assert_not_awaited()

    @patch("app.routers.officer.db_update", new_callable=AsyncMock)
    @patch("app.routers.officer.db_get", new_callable=AsyncMock)
    async def test_completed_assessment_decision_is_saved_with_reason(self, db_get, db_update):
        db_get.side_effect = [[{"id": "application-1"}], [{"status": "completed"}]]
        db_update.return_value = {"id": "application-1", "status": "Information Requested"}
        payload = FinancingApplicationDecisionIn(
            status="Information Requested",
            reason="Please provide an updated bank statement.",
        )

        result = await review_application("application-1", payload, {"id": "officer-1"})

        self.assertEqual(result["status"], "Information Requested")
        db_update.assert_awaited_once()
        saved = db_update.await_args.args[3]
        self.assertEqual(saved["decision_reason"], payload.reason)
        self.assertEqual(saved["reviewed_by"], "officer-1")
        self.assertIn("reviewed_at", saved)
