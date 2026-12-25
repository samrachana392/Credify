import os
import unittest
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException

os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_ANON_KEY", "test-anon-key")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")

from app.routers import clarify
from app.schemas import ClarifyChatIn


class MockNvidiaResponse:
    def raise_for_status(self):
        return None

    def json(self):
        return {"choices": [{"message": {"content": "The Income Agent reviews statement transactions."}}]}


class MockNvidiaClient:
    def __init__(self):
        self.request = None

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    async def post(self, url, headers, json):
        self.request = {"url": url, "headers": headers, "payload": json}
        return MockNvidiaResponse()


class ClarifyChatTests(unittest.IsolatedAsyncioTestCase):
    async def test_rejects_personal_or_financial_details_before_nvidia_call(self):
        payload = ClarifyChatIn(message="Explain this income: NPR 45000")

        with patch.dict(os.environ, {"NVIDIA_API_KEY": "test-key"}):
            with self.assertRaises(HTTPException) as raised:
                await clarify.ask_clarify(payload, {"id": "officer-id"})

        self.assertEqual(raised.exception.status_code, 400)

    async def test_sends_project_question_and_selected_agent_to_nvidia(self):
        client = MockNvidiaClient()
        payload = ClarifyChatIn(
            message="What does this agent check?",
            selected_agent="income",
        )

        with patch.dict(os.environ, {"NVIDIA_API_KEY": "test-key"}):
            with patch.object(clarify.httpx, "AsyncClient", return_value=client):
                result = await clarify.ask_clarify(payload, {"id": "officer-id"})

        self.assertEqual(result["answer"], "The Income Agent reviews statement transactions.")
        self.assertEqual(client.request["url"], "https://integrate.api.nvidia.com/v1/chat/completions")
        self.assertIn("The officer is viewing the Income Agent.", client.request["payload"]["messages"][1]["content"])
        self.assertIn("Question: What does this agent check?", client.request["payload"]["messages"][1]["content"])

    async def test_applicant_chat_uses_only_the_signed_in_users_stage_statuses(self):
        payload = ClarifyChatIn(message="What is my current KYC stage?")
        user = {"id": "applicant-id", "role": "applicant"}
        with patch.object(
            clarify,
            "db_get",
            new_callable=AsyncMock,
            side_effect=[
                [{"status": "Needs Correction"}],
                [{"status": "Verified"}],
                [{"status": "Information Requested"}],
            ],
        ) as get_rows:
            with patch.object(
                clarify,
                "call_nvidia",
                new_callable=AsyncMock,
                return_value="Your KYC needs an update.",
            ) as call_model:
                result = await clarify.ask_applicant_clarify(payload, user)

        self.assertEqual(result["answer"], "Your KYC needs an update.")
        self.assertEqual(get_rows.await_count, 3)
        for call in get_rows.await_args_list:
            self.assertEqual(call.args[1]["user_id"], "eq.applicant-id")
            self.assertEqual(call.args[1]["select"], "status")
        prompt = call_model.await_args.args[0]
        self.assertIn("Identity/KYC: Needs Correction", prompt)
        self.assertIn("Financial profile: Verified", prompt)
        self.assertIn("Financing requests: Information Requested", prompt)
        self.assertNotIn("applicant-id", prompt)
        self.assertNotIn("npr", prompt.lower())
        self.assertNotIn("45000", prompt)

    async def test_applicant_chat_rejects_non_applicant_role(self):
        payload = ClarifyChatIn(message="Explain my KYC stage")

        with self.assertRaises(HTTPException) as raised:
            await clarify.ask_applicant_clarify(payload, {"id": "officer-id", "role": "bank_officer"})

        self.assertEqual(raised.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
