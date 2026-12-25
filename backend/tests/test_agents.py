import csv
import json
import os
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from app.agents import (
    CsvValidationError,
    assessment_graph,
    compliance_agent,
    credit_scoring_agent,
    decision_agent,
    document_agent,
    generate_assessment_summaries,
    income_agent,
    parse_bank_statement_csv,
    run_assessment,
)
from app.credit_model import FEATURE_COLUMNS as CREDIT_MODEL_FEATURES


class MockOllamaResponse:
    def __init__(self, content):
        self.content = content

    def raise_for_status(self):
        return None

    def json(self):
        return {"message": {"content": self.content}}


class MockOllamaClient:
    def __init__(self, content):
        self.content = content
        self.request = None

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False

    async def post(self, url, json):
        self.request = {"url": url, "payload": json}
        return MockOllamaResponse(self.content)


class BankStatementCsvTests(unittest.TestCase):
    def test_parser_accepts_common_headers_and_excludes_duplicate_rows(self):
        content = (
            b"Transaction Date,Narration,Debit,Credit,Balance,Transaction ID\n"
            b"2026-01-03,Salary credit,,1000,1000,SAL-1\n"
            b"2026-01-04,Own transfer received,,500,1500,TRF-1\n"
            b"2026-01-05,Loan disbursement,,4000,5500,LOAN-1\n"
            b"2026-01-03,Salary credit,,1000,1000,SAL-1\n"
            b"not-a-date,Salary credit,,200,5700,BAD-1\n"
        )

        parsed = parse_bank_statement_csv(content)
        overlapping_statement = (
            b"Date,Description,Debit,Credit,Transaction ID\n"
            b"2026-01-03,Salary credit,,1000,SAL-1\n"
        )
        result = income_agent([
            {"file_name": "statement.csv", "content": content},
            {"file_name": "overlap.csv", "content": overlapping_statement},
        ])

        self.assertEqual(len(parsed["transactions"]), 3)
        self.assertEqual(parsed["duplicate_count"], 1)
        self.assertEqual(parsed["invalid_row_count"], 1)
        self.assertEqual(result["likely_income_total"], "1000.00")
        self.assertEqual(result["duplicate_transaction_count"], 2)
        self.assertEqual(result["internal_transfer_total_excluded"], "500.00")
        self.assertEqual(result["loan_deposit_total_excluded"], "4000.00")
        self.assertEqual(result["monthly_likely_income"], {"2026-01": "1000.00"})

    def test_income_output_includes_zero_income_months_and_reference_collisions(self):
        first = (
            b"Date,Description,Debit,Credit,Transaction ID\n"
            b"2026-01-03,Salary credit,,1000,REF-1\n"
            b"2026-02-03,Utility payment,100,,REF-2\n"
            b"2026-03-03,Utility payment,100,,REF-3\n"
        )
        second = (
            b"Date,Description,Debit,Credit,Transaction ID\n"
            b"2026-02-03,Salary credit,,200,REF-1\n"
        )

        result = income_agent([
            {"file_name": "first.csv", "content": first},
            {"file_name": "second.csv", "content": second},
        ])

        self.assertEqual(result["transaction_count"], 4)
        self.assertEqual(result["duplicate_transaction_count"], 0)
        self.assertEqual(result["monthly_likely_income"], {
            "2026-01": "1000.00",
            "2026-02": "200.00",
            "2026-03": "0.00",
        })
        self.assertEqual(result["income_month_count"], 2)

    def test_parser_rejects_missing_required_columns(self):
        with self.assertRaises(CsvValidationError):
            parse_bank_statement_csv(b"account,amount\nmain,100\n")

    def test_document_agent_result_is_explicitly_a_simulation(self):
        result = document_agent([{"id": "doc-1", "file_name": "citizenship.pdf"}])

        self.assertTrue(result["simulation"])
        self.assertEqual(result["status"], "simulated")
        self.assertEqual(result["documents"][0]["result"], "simulation_only")
        self.assertIn("have not been performed", result["summary"])

    def test_compliance_summary_reports_zero_flags_without_claiming_clearance(self):
        result = compliance_agent({"status": "Verified"}, [{"id": "identity-1"}], [], income_agent([]))

        self.assertEqual(result["flags"], [])
        self.assertIn("no flags from configured rules", result["summary"])
        self.assertNotIn("passed", result["summary"])

    def test_scoring_compliance_and_decision_agents_return_reviewable_results(self):
        income = income_agent([])
        credit = credit_scoring_agent(
            {
                "average_monthly_income": 50000,
                "monthly_household_expenses": 20000,
                "existing_monthly_loan_installments": 5000,
                "savings_balance": 10000,
            },
            income,
        )
        compliance = compliance_agent(None, [], [], income)
        decision = decision_agent({
            "document": document_agent([]),
            "income": income,
            "credit_scoring": credit,
            "compliance": compliance,
        })

        self.assertEqual(credit["status"], "not_calibrated")
        self.assertIsNone(credit["score"])
        self.assertEqual(compliance["status"], "completed")
        self.assertTrue(compliance["flags"])
        self.assertEqual(decision["status"], "manual_review_required")

    def test_synthetic_xgboost_prediction_is_explicitly_demo_only(self):
        income = {
            "status": "completed",
            "likely_income_total": "360000.00",
            "observed_month_count": 6,
        }
        with patch("app.agents.predict_synthetic_cashflow_stress", return_value=0.21) as predict:
            result = credit_scoring_agent(
                {
                    "average_monthly_income": 60000,
                    "monthly_household_expenses": 24000,
                    "existing_monthly_loan_installments": 6000,
                    "savings_balance": 30000,
                    "income_history_months": 24,
                },
                income,
            )

        self.assertEqual(result["status"], "simulated")
        self.assertTrue(result["simulation"])
        self.assertEqual(result["score"], 79)
        self.assertEqual(result["synthetic_cashflow_stress_probability"], 0.21)
        self.assertIn("not a calibrated credit score", result["summary"])
        self.assertEqual(predict.call_args.args[0]["csv_likely_income_per_observed_month"], 60000.0)
        self.assertEqual(predict.call_args.args[0]["observed_month_count"], 6.0)

    def test_bundled_synthetic_model_scores_when_statement_data_is_present(self):
        with patch.dict(os.environ, {"CREDIFY_XGBOOST_MODEL_PATH": ""}, clear=False):
            result = credit_scoring_agent(
                {
                    "average_monthly_income": 60000,
                    "monthly_household_expenses": 25000,
                    "existing_monthly_loan_installments": 5000,
                    "savings_balance": 30000,
                    "income_history_months": 36,
                },
                {
                    "status": "completed",
                    "likely_income_total": "300000.00",
                    "observed_month_count": 6,
                },
            )

        self.assertEqual(result["status"], "simulated")
        self.assertTrue(result["simulation"])
        self.assertIsInstance(result["score"], int)
        self.assertGreaterEqual(result["score"], 0)
        self.assertLessEqual(result["score"], 100)

    def test_synthetic_dataset_schema_matches_credit_scoring_model(self):
        dataset_path = Path(__file__).resolve().parents[2] / "dataset" / "synthetic_credit_training.csv"
        with dataset_path.open(newline="", encoding="utf-8") as file:
            reader = csv.DictReader(file)
            self.assertEqual(
                reader.fieldnames,
                [*CREDIT_MODEL_FEATURES, "synthetic_cashflow_stress_label"],
            )
            rows = list(reader)

        self.assertEqual(len(rows), 5000)
        self.assertEqual({row["synthetic_cashflow_stress_label"] for row in rows}, {"0", "1"})

    def test_langgraph_contains_all_five_agent_nodes(self):
        nodes = assessment_graph.get_graph().nodes

        for node in (
            "document_agent",
            "income_agent",
            "credit_scoring_agent",
            "compliance_agent",
            "decision_agent",
        ):
            self.assertIn(node, nodes)


class AssessmentGraphTests(unittest.IsolatedAsyncioTestCase):
    async def test_summary_generation_uses_local_ollama_and_sanitized_agent_data(self):
        agent_summaries = {
            "document": "Document checks completed.",
            "income": "Likely income was found.",
            "credit_scoring": "Indicators are available; no score was produced.",
            "compliance": "Review flags require officer attention.",
            "decision": "Manual review is required.",
        }
        client = MockOllamaClient(json.dumps({
            "overall_summary": "Review the evidence and findings manually.",
            "agent_summaries": agent_summaries,
        }))
        agent_results = {
            "document": {
                "status": "simulated",
                "summary": "Document simulation.",
                "simulation": True,
                "documents": [{"file_name": "private-citizenship-record.pdf"}],
            },
            "income": {
                "status": "completed",
                "likely_income_total": "1200.00",
                "invalid_files": ["private-bank-statement.csv"],
            },
        }

        with (
            patch("app.agents.httpx.AsyncClient", return_value=client),
            patch.dict(os.environ, {"OLLAMA_MODEL": "qwen3:1.7b"}, clear=False),
        ):
            result = await generate_assessment_summaries(agent_results)

        self.assertEqual(result["model"], "qwen3:1.7b")
        self.assertEqual(result["agent_summaries"], agent_summaries)
        self.assertEqual(client.request["url"], "http://127.0.0.1:11434/api/chat")
        prompt = client.request["payload"]["messages"][1]["content"]
        self.assertNotIn("private-citizenship-record.pdf", prompt)
        self.assertNotIn("private-bank-statement.csv", prompt)

    async def test_summary_generation_rejects_non_local_ollama_endpoint(self):
        with patch.dict(os.environ, {"OLLAMA_BASE_URL": "https://example.com"}, clear=False):
            with self.assertRaisesRegex(ValueError, "loopback"):
                await generate_assessment_summaries({})

    async def test_graph_runs_each_agent_and_logs_lifecycle(self):
        async def fake_db_get(table, _filters):
            if table == "loan_applications":
                return [{
                    "user_id": "user-1",
                    "financial_snapshot": {"financial_profile": {}, "financial_documents": []},
                }]
            return []

        with (
            patch("app.agents.db_get", side_effect=fake_db_get),
            patch("app.agents.db_update", new_callable=AsyncMock) as db_update,
            patch(
                "app.agents.generate_assessment_summaries",
                new_callable=AsyncMock,
                return_value={
                    "model": "qwen3:1.7b",
                    "overall_summary": "All findings require officer review.",
                    "agent_summaries": {
                        "document": "Document summary.",
                        "income": "Income summary.",
                        "credit_scoring": "Credit summary.",
                        "compliance": "Compliance summary.",
                        "decision": "Decision summary.",
                    },
                },
            ),
            self.assertLogs("uvicorn.error", level="INFO") as captured,
        ):
            await run_assessment("assessment-1", "application-1")

        self.assertIn("event=finished status=completed", captured.output[-1])
        messages = "\n".join(captured.output)
        for agent_name in (
            "Document Agent",
            "Income Agent",
            "Credit Scoring Agent",
            "Compliance Agent",
            "Decision Agent",
        ):
            self.assertIn(f"agent={agent_name} event=started", messages)
            self.assertIn(f"agent={agent_name} event=finished", messages)
        self.assertEqual(db_update.await_args.args[3]["status"], "completed")
        self.assertEqual(db_update.await_count, 6)
        final_results = db_update.await_args.args[3]["results"]
        self.assertEqual(final_results["summary_generation"]["provider"], "ollama")
        self.assertEqual(final_results["income"]["llm_summary"], "Income summary.")


if __name__ == "__main__":
    unittest.main()
