import csv
import inspect
import io
import json
import logging
import os
import re
from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any, Awaitable, Callable, TypedDict
from urllib.parse import quote, urlparse

os.environ["LANGSMITH_TRACING"] = "false"
os.environ["LANGCHAIN_TRACING_V2"] = "false"

import httpx
from langgraph.graph import END, START, StateGraph

from .core.config import SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL
from .core.database import db_get, db_update
from .credit_model import FEATURE_COLUMNS as CREDIT_MODEL_FEATURES, predict_synthetic_cashflow_stress

logger = logging.getLogger("uvicorn.error")
ASSESSMENT_AGENT_KEYS = (
    "document",
    "income",
    "credit_scoring",
    "compliance",
    "decision",
)

MAX_CSV_ROWS = 50_000
MAX_TRANSACTION_AMOUNT = Decimal("999999999999.99")
COMPLIANCE_RULESET_VERSION = "credify-compliance-v1"
CSV_HEADER_ALIASES = {
    "date": {"date", "transactiondate", "txndate", "valuedate"},
    "description": {"description", "narration", "details", "particulars", "remarks", "transactiondetails"},
    "debit": {"debit", "debitamount", "withdrawal", "withdrawals", "withdrawalamount", "moneyout", "paidout"},
    "credit": {"credit", "creditamount", "deposit", "deposits", "depositamount", "moneyin", "paidin"},
    "amount": {"amount", "transactionamount"},
    "direction": {"direction", "type", "transactiontype", "drcr"},
    "balance": {"balance", "closingbalance", "runningbalance"},
    "reference": {"reference", "referenceid", "transactionid", "txnid", "chequeno"},
}
TRANSFER_TERMS = (
    "own transfer", "self transfer", "internal transfer", "fund transfer",
    "transfer to own", "transfer from own", "between accounts",
    "own account transfer", "account transfer", "transfer between own accounts",
)
LOAN_TERMS = ("loan disbursement", "loan disbursal", "loan proceeds", "loan credit", "credit facility")
INCOME_TERMS = (
    "salary", "payroll", "wage", "remittance", "agriculture", "crop sale",
    "farm sale", "sales", "merchant settlement", "rental income", "rent received",
)


class CsvValidationError(ValueError):
    pass


class AssessmentState(TypedDict, total=False):
    assessment_id: str
    application_id: str
    snapshot: dict[str, Any]
    identity_documents: list[dict[str, Any]]
    documents: list[dict[str, Any]]
    kyc: dict[str, Any] | None
    results: dict[str, dict[str, Any]]


def _header_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.strip().lower())


def _parse_date(value: str) -> str:
    cleaned = value.strip()
    try:
        return datetime.fromisoformat(cleaned.replace("Z", "+00:00")).date().isoformat()
    except ValueError:
        pass
    for date_format in (
        "%d/%m/%Y", "%d-%m-%Y", "%d/%m/%y", "%d-%m-%y",
        "%Y/%m/%d", "%d-%b-%Y", "%d-%b-%y", "%m/%d/%Y",
    ):
        try:
            return datetime.strptime(cleaned, date_format).date().isoformat()
        except ValueError:
            continue
    raise ValueError("invalid date")


def _parse_amount(value: str | None) -> Decimal:
    if not value or not value.strip():
        return Decimal("0")
    cleaned = re.sub(r"(?i)\b(?:NPR|Rs\.?)\s*", "", value.strip()).replace(",", "").strip()
    if cleaned.startswith("(") and cleaned.endswith(")"):
        cleaned = f"-{cleaned[1:-1]}"
    try:
        amount = Decimal(cleaned)
    except InvalidOperation as error:
        raise ValueError("invalid amount") from error
    if not amount.is_finite():
        raise ValueError("invalid amount")
    if abs(amount) > MAX_TRANSACTION_AMOUNT:
        raise ValueError("amount is outside the supported range")
    return amount


def _cell(row: dict[str, Any], headers: dict[str, str], field: str) -> str:
    value = row.get(headers.get(field, ""))
    return value.strip() if isinstance(value, str) else ""


def parse_bank_statement_csv(content: bytes) -> dict[str, Any]:
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise CsvValidationError("CSV must use UTF-8 encoding.") from error
    if not text.strip():
        raise CsvValidationError("CSV file is empty.")

    sample = text[:8192]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel

    reader = csv.DictReader(io.StringIO(text), dialect=dialect)
    if not reader.fieldnames:
        raise CsvValidationError("CSV must include a header row.")
    mapped_headers: dict[str, str] = {}
    for original in reader.fieldnames:
        key = _header_key(original or "")
        for field, aliases in CSV_HEADER_ALIASES.items():
            if key in aliases and field not in mapped_headers:
                mapped_headers[field] = original
    if "date" not in mapped_headers or "description" not in mapped_headers:
        raise CsvValidationError("CSV needs transaction date and description columns.")
    if not ({"debit", "credit"} & mapped_headers.keys()) and "amount" not in mapped_headers:
        raise CsvValidationError("CSV needs debit/credit columns or an amount column.")

    def rows():
        while True:
            try:
                yield next(reader)
            except StopIteration:
                return
            except csv.Error as error:
                raise CsvValidationError("CSV contains malformed or oversized fields.") from error

    transactions: list[dict[str, Any]] = []
    invalid_rows: list[int] = []
    seen_transactions: set[tuple[Any, ...]] = set()
    duplicate_count = 0
    for row_number, raw in enumerate(rows(), start=2):
        if row_number - 1 > MAX_CSV_ROWS:
            raise CsvValidationError(f"CSV cannot contain more than {MAX_CSV_ROWS} transactions.")
        if not raw or not any(isinstance(value, str) and value.strip() for value in raw.values()):
            continue
        try:
            transaction_date = _parse_date(_cell(raw, mapped_headers, "date"))
            description = _cell(raw, mapped_headers, "description")
            if not description:
                raise ValueError("missing description")
            debit = _parse_amount(_cell(raw, mapped_headers, "debit"))
            credit = _parse_amount(_cell(raw, mapped_headers, "credit"))
            if "amount" in mapped_headers and not ({"debit", "credit"} & mapped_headers.keys()):
                amount = _parse_amount(_cell(raw, mapped_headers, "amount"))
                direction = _cell(raw, mapped_headers, "direction").lower()
                if amount < 0 or direction in {"debit", "dr", "withdrawal", "withdraw"}:
                    debit, credit = abs(amount), Decimal("0")
                else:
                    debit, credit = Decimal("0"), amount
            if debit < 0 or credit < 0:
                raise ValueError("negative debit or credit")
        except (ValueError, InvalidOperation):
            invalid_rows.append(row_number)
            continue

        reference = _cell(raw, mapped_headers, "reference").lower()
        fingerprint = (
            ("reference", reference, transaction_date, debit.normalize(), credit.normalize())
            if reference else
            ("row", transaction_date, re.sub(r"\s+", " ", description.lower()),
             debit.normalize(), credit.normalize(), _cell(raw, mapped_headers, "balance"))
        )
        if fingerprint in seen_transactions:
            duplicate_count += 1
            continue
        seen_transactions.add(fingerprint)
        transactions.append({
            "date": transaction_date,
            "description": description,
            "debit": debit,
            "credit": credit,
            "reference_id": reference,
        })

    if not transactions and invalid_rows:
        raise CsvValidationError("No valid transactions were found. Check the date and amount columns.")
    if not transactions:
        raise CsvValidationError("CSV contains no transactions.")

    return {
        "transactions": transactions,
        "invalid_row_numbers": invalid_rows[:100],
        "invalid_row_count": len(invalid_rows),
        "duplicate_count": duplicate_count,
        "source_row_count": len(transactions) + len(invalid_rows) + duplicate_count,
    }


def document_agent(documents: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "status": "simulated",
        "simulation": True,
        "summary": "Document processing is simulated; OCR and content verification have not been performed.",
        "documents": [
            {
                "document_id": document.get("id"),
                "file_name": document.get("file_name"),
                "result": "simulation_only",
            }
            for document in documents
        ],
    }


def _classify_credit(description: str) -> str:
    normalized = re.sub(r"\s+", " ", description.lower())
    if any(term in normalized for term in LOAN_TERMS):
        return "loan_deposit"
    if any(term in normalized for term in TRANSFER_TERMS):
        return "internal_transfer"
    if any(term in normalized for term in INCOME_TERMS):
        return "likely_income"
    return "unclassified_credit"


def income_agent(statements: list[dict[str, Any]]) -> dict[str, Any]:
    if not statements:
        return {
            "status": "no_data",
            "summary": "No bank-statement CSV was included in this application snapshot.",
            "statement_count": 0,
            "transaction_count": 0,
            "monthly_likely_income": {},
        }

    monthly_income: dict[str, Decimal] = defaultdict(Decimal)
    monthly_all_credits: dict[str, Decimal] = defaultdict(Decimal)
    totals: dict[str, Decimal] = defaultdict(Decimal)
    observed_months: set[str] = set()
    transaction_count = invalid_row_count = duplicate_count = 0
    invalid_files: list[str] = []
    invalid_rows_by_file: dict[str, list[int]] = {}
    seen_transactions: set[tuple[Any, ...]] = set()
    for statement in statements:
        parsed = parse_bank_statement_csv(statement["content"])
        invalid_row_count += parsed["invalid_row_count"]
        duplicate_count += parsed["duplicate_count"]
        if parsed["invalid_row_count"]:
            invalid_files.append(statement["file_name"])
            invalid_rows_by_file[statement["file_name"]] = parsed["invalid_row_numbers"]
        for transaction in parsed["transactions"]:
            reference = transaction["reference_id"].strip().lower()
            fingerprint = (
                (
                    "reference", reference, transaction["date"],
                    transaction["debit"].normalize(), transaction["credit"].normalize(),
                ) if reference else
                (
                    "row",
                    transaction["date"],
                    re.sub(r"\s+", " ", transaction["description"].lower()),
                    transaction["debit"].normalize(),
                    transaction["credit"].normalize(),
                )
            )
            if fingerprint in seen_transactions:
                duplicate_count += 1
                continue
            seen_transactions.add(fingerprint)
            transaction_count += 1
            month = transaction["date"][:7]
            observed_months.add(month)
            monthly_income[month] += Decimal("0")
            monthly_all_credits[month] += Decimal("0")
            credit = transaction["credit"]
            if credit <= 0:
                continue
            monthly_all_credits[month] += credit
            category = _classify_credit(transaction["description"])
            totals[category] += credit
            if category == "likely_income":
                monthly_income[month] += credit

    amounts = [monthly_income[month] for month in sorted(observed_months)]
    mean_income = sum(amounts, Decimal("0")) / len(amounts) if amounts else Decimal("0")
    variability = None
    if len(amounts) > 1 and mean_income:
        squared_differences = sum((amount - mean_income) ** 2 for amount in amounts) / len(amounts)
        variability = round((float(squared_differences.sqrt() / mean_income)), 4)

    return {
        "status": "completed_with_warnings" if invalid_row_count or duplicate_count or invalid_files else "completed",
        "summary": "Transaction classifications are heuristic and require officer review.",
        "statement_count": len(statements),
        "transaction_count": transaction_count,
        "invalid_row_count": invalid_row_count,
        "duplicate_transaction_count": duplicate_count,
        "invalid_files": invalid_files,
        "invalid_rows_by_file": invalid_rows_by_file,
        "likely_income_total": str(totals["likely_income"].quantize(Decimal("0.01"))),
        "internal_transfer_total_excluded": str(totals["internal_transfer"].quantize(Decimal("0.01"))),
        "loan_deposit_total_excluded": str(totals["loan_deposit"].quantize(Decimal("0.01"))),
        "unclassified_credit_total": str(totals["unclassified_credit"].quantize(Decimal("0.01"))),
        "monthly_likely_income": {
            month: str(value.quantize(Decimal("0.01")))
            for month, value in sorted(monthly_income.items())
        },
        "monthly_all_credits": {
            month: str(value.quantize(Decimal("0.01")))
            for month, value in sorted(monthly_all_credits.items())
        },
        "income_month_count": sum(value > 0 for value in monthly_income.values()),
        "observed_month_count": len(observed_months),
        "income_variability_coefficient": variability,
        "variability_note": "Descriptive only; no calibrated seasonal-income threshold is applied.",
    }


def credit_scoring_agent(
    financial_profile: dict[str, Any],
    income_result: dict[str, Any],
) -> dict[str, Any]:
    declared_income = Decimal(str(financial_profile.get("average_monthly_income") or 0))
    expenses = Decimal(str(financial_profile.get("monthly_household_expenses") or 0))
    loan_installments = Decimal(str(financial_profile.get("existing_monthly_loan_installments") or 0))
    csv_income = Decimal(str(income_result.get("likely_income_total") or 0))
    months = max(int(income_result.get("observed_month_count") or 0), 1)
    observed_monthly_income = csv_income / months
    available_after_obligations = declared_income - expenses - loan_installments
    indicators = {
        "declared_average_monthly_income": str(declared_income.quantize(Decimal("0.01"))),
        "csv_likely_income_per_observed_month": str(observed_monthly_income.quantize(Decimal("0.01"))),
        "monthly_household_expenses": str(expenses.quantize(Decimal("0.01"))),
        "existing_monthly_loan_installments": str(loan_installments.quantize(Decimal("0.01"))),
        "declared_income_after_expenses_and_existing_installments": str(available_after_obligations.quantize(Decimal("0.01"))),
        "savings_balance": str(Decimal(str(financial_profile.get("savings_balance") or 0)).quantize(Decimal("0.01"))),
        "income_history_months": financial_profile.get("income_history_months", 0),
        "observed_month_count": int(income_result.get("observed_month_count") or 0),
    }
    model_features = {name: float(indicators[name]) for name in CREDIT_MODEL_FEATURES}
    simulated_stress_probability = predict_synthetic_cashflow_stress(model_features)
    has_statement_data = income_result.get("status") != "no_data" and indicators["observed_month_count"] > 0
    result = {
        "status": "not_calibrated",
        "model": "XGBoost",
        "score": None,
        "summary": "No validated XGBoost model is configured; no credit-risk score was produced.",
        "indicators": indicators,
    }
    if simulated_stress_probability is None:
        return result
    if not has_statement_data:
        result["summary"] = "Synthetic XGBoost model is configured, but statement data is missing; no demo score was produced."
        return result

    result.update({
        "status": "simulated",
        "simulation": True,
        "score": round((1 - simulated_stress_probability) * 100),
        "synthetic_cashflow_stress_probability": round(simulated_stress_probability, 4),
        "model": "XGBoost · synthetic-only training",
        "summary": (
            "Demo-only output trained on heuristic-generated synthetic labels. "
            "This is not a calibrated credit score or an estimate of real repayment "
            "behavior, and must not be used for lending decisions."
        ),
    })
    return result


def compliance_agent(
    kyc: dict[str, Any] | None,
    identity_documents: list[dict[str, Any]],
    documents: list[dict[str, Any]],
    income_result: dict[str, Any],
) -> dict[str, Any]:
    flags: list[dict[str, str]] = []
    if not kyc or kyc.get("status") != "Verified":
        flags.append({"rule_id": "KYC-001", "severity": "review", "message": "KYC is not marked verified."})
    if not identity_documents:
        flags.append({"rule_id": "DOC-001", "severity": "review", "message": "No identity document is attached to the application."})

    seen_files: set[tuple[str, int]] = set()
    duplicate_files = 0
    for document in documents:
        key = (str(document.get("file_name", "")).casefold(), int(document.get("file_size") or 0))
        if key in seen_files:
            duplicate_files += 1
        seen_files.add(key)
    if duplicate_files:
        flags.append({
            "rule_id": "DOC-002",
            "severity": "review",
            "message": f"{duplicate_files} possible duplicate file record(s) share a filename and size.",
        })
    if income_result.get("duplicate_transaction_count", 0):
        flags.append({
            "rule_id": "TXN-001",
            "severity": "review",
            "message": f"{income_result['duplicate_transaction_count']} duplicate transaction row(s) were excluded from income totals.",
        })
    if income_result.get("invalid_row_count", 0):
        flags.append({
            "rule_id": "TXN-002",
            "severity": "review",
            "message": f"{income_result['invalid_row_count']} transaction row(s) could not be parsed.",
        })
    if income_result.get("unclassified_credit_total", "0.00") != "0.00":
        flags.append({
            "rule_id": "TXN-003",
            "severity": "information",
            "message": "Some statement credits were not classified as income, transfers, or loan deposits.",
        })
    summary = (
        f"Rule-based checks completed; {len(flags)} flag(s) were raised and require human investigation."
        if flags else
        "Rule-based checks completed with no flags from configured rules; sanctions and PEP screening is not configured."
    )
    return {
        "status": "completed",
        "ruleset_version": COMPLIANCE_RULESET_VERSION,
        "flags": flags,
        "screenings": {
            "sanctions_pep": "not_configured",
            "note": "No external sanctions or PEP data source is configured.",
        },
        "summary": summary,
    }


def decision_agent(
    agent_results: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    flags = agent_results.get("compliance", {}).get("flags", [])
    failures = [
        name for name, result in agent_results.items()
        if result.get("status") == "failed"
    ]
    limitations = [
        "Document Agent output is simulated.",
        "XGBoost score is unavailable until a model is trained and validated.",
        "A bank officer must review the source evidence and all flags.",
    ]
    if failures:
        limitations.append(f"Agent(s) failed and need review: {', '.join(failures)}.")
    return {
        "status": "manual_review_required",
        "recommendation": "Manual review required; no automated approval or decline.",
        "summary": f"{len(flags)} compliance review flag(s) were raised. Review evidence and limitations before deciding.",
        "compliance_flag_count": len(flags),
        "failed_agents": failures,
        "limitations": limitations,
    }


async def _download_document(document: dict[str, Any]) -> bytes:
    storage_path = quote(str(document["storage_path"]), safe="/")
    bucket = quote(str(document.get("storage_bucket") or "credify-documents"), safe="")
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.get(
            f"{SUPABASE_URL}/storage/v1/object/{bucket}/{storage_path}",
            headers={
                "apikey": SUPABASE_SERVICE_ROLE_KEY,
                "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            },
        )
    if response.status_code >= 400:
        raise RuntimeError(f"Unable to read statement file ({response.status_code}).")
    return response.content


async def _run_agent(
    assessment_id: str,
    agent_name: str,
    operation: Callable[[], Awaitable[dict[str, Any]] | dict[str, Any]],
) -> dict[str, Any]:
    logger.info("assessment=%s agent=%s event=started", assessment_id, agent_name)
    try:
        output = operation()
        if inspect.isawaitable(output):
            output = await output
    except Exception as error:
        logger.exception("assessment=%s agent=%s event=failed", assessment_id, agent_name)
        return {"status": "failed", "error": str(error)[:500]}
    status = str(output.get("status", "completed"))
    logger.info("assessment=%s agent=%s event=finished status=%s", assessment_id, agent_name, status)
    return output


async def _persist_agent_result(
    state: AssessmentState,
    agent_key: str,
    result: dict[str, Any],
) -> dict[str, Any]:
    results = dict(state.get("results") or {})
    results[agent_key] = result
    await db_update(
        "agent_assessments",
        "id",
        state["assessment_id"],
        {"results": results},
    )
    return {"results": results}


async def _load_assessment_context(state: AssessmentState) -> dict[str, Any]:
    application_rows = await db_get(
        "loan_applications",
        {"id": f"eq.{state['application_id']}"},
    )
    if not application_rows:
        raise RuntimeError("Financing request not found.")
    application = application_rows[0]
    snapshot = application.get("financial_snapshot") or {}
    identity_documents = await db_get(
        "identity_documents",
        {"user_id": f"eq.{application['user_id']}"},
    )
    kyc_rows = await db_get(
        "applicant_details",
        {"user_id": f"eq.{application['user_id']}"},
    )
    documents = [*identity_documents, *(snapshot.get("financial_documents") or [])]
    for asset in snapshot.get("financial_assets") or []:
        documents.extend(asset.get("documents") or [])
    return {
        "snapshot": snapshot,
        "identity_documents": identity_documents,
        "documents": documents,
        "kyc": kyc_rows[0] if kyc_rows else None,
    }


async def _run_document_node(state: AssessmentState) -> dict[str, Any]:
    result = await _run_agent(
        state["assessment_id"],
        "Document Agent",
        lambda: document_agent(state.get("documents") or []),
    )
    return await _persist_agent_result(state, "document", result)


async def _run_income_node(state: AssessmentState) -> dict[str, Any]:
    async def run_income() -> dict[str, Any]:
        csv_documents = [
            document for document in (state.get("snapshot") or {}).get("financial_documents", [])
            if str(document.get("file_name", "")).lower().endswith(".csv")
        ]
        statements = []
        for document in csv_documents:
            statements.append({
                "file_name": document.get("file_name", "statement.csv"),
                "content": await _download_document(document),
            })
        return income_agent(statements)

    result = await _run_agent(state["assessment_id"], "Income Agent", run_income)
    return await _persist_agent_result(state, "income", result)


async def _run_credit_scoring_node(state: AssessmentState) -> dict[str, Any]:
    results = dict(state.get("results") or {})
    result = await _run_agent(
        state["assessment_id"],
        "Credit Scoring Agent",
        lambda: credit_scoring_agent(
            (state.get("snapshot") or {}).get("financial_profile") or {},
            results["income"],
        ),
    )
    return await _persist_agent_result(state, "credit_scoring", result)


async def _run_compliance_node(state: AssessmentState) -> dict[str, Any]:
    results = dict(state.get("results") or {})
    result = await _run_agent(
        state["assessment_id"],
        "Compliance Agent",
        lambda: compliance_agent(
            state.get("kyc"),
            state.get("identity_documents") or [],
            state.get("documents") or [],
            results["income"],
        ),
    )
    return await _persist_agent_result(state, "compliance", result)


async def _run_decision_node(state: AssessmentState) -> dict[str, Any]:
    results = dict(state.get("results") or {})
    result = await _run_agent(
        state["assessment_id"],
        "Decision Agent",
        lambda: decision_agent(results),
    )
    return await _persist_agent_result(state, "decision", result)


def build_assessment_graph():
    graph = StateGraph(AssessmentState)
    graph.add_node("load_context", _load_assessment_context)
    graph.add_node("document_agent", _run_document_node)
    graph.add_node("income_agent", _run_income_node)
    graph.add_node("credit_scoring_agent", _run_credit_scoring_node)
    graph.add_node("compliance_agent", _run_compliance_node)
    graph.add_node("decision_agent", _run_decision_node)
    graph.add_edge(START, "load_context")
    graph.add_edge("load_context", "document_agent")
    graph.add_edge("document_agent", "income_agent")
    graph.add_edge("income_agent", "credit_scoring_agent")
    graph.add_edge("credit_scoring_agent", "compliance_agent")
    graph.add_edge("compliance_agent", "decision_agent")
    graph.add_edge("decision_agent", END)
    return graph.compile()


assessment_graph = build_assessment_graph()


def _summary_source(agent_results: dict[str, dict[str, Any]]) -> dict[str, Any]:
    fields_by_agent = {
        "income": (
            "status", "summary", "statement_count", "transaction_count",
            "invalid_row_count", "duplicate_transaction_count", "likely_income_total",
            "internal_transfer_total_excluded", "loan_deposit_total_excluded",
            "unclassified_credit_total", "monthly_likely_income", "monthly_all_credits",
            "income_month_count", "observed_month_count", "income_variability_coefficient",
            "variability_note",
        ),
        "credit_scoring": ("status", "model", "score", "summary", "indicators"),
        "compliance": ("status", "ruleset_version", "flags", "screenings", "summary"),
        "decision": (
            "status", "recommendation", "summary", "compliance_flag_count",
            "failed_agents", "limitations",
        ),
    }
    source: dict[str, Any] = {}
    for agent_key in ASSESSMENT_AGENT_KEYS:
        result = agent_results.get(agent_key) or {}
        if agent_key == "document":
            source[agent_key] = {
                "status": result.get("status", "unavailable"),
                "summary": result.get("summary", ""),
                "simulation": result.get("simulation", False),
                "document_count": len(result.get("documents") or []),
            }
            continue
        source[agent_key] = {
            field: result[field]
            for field in fields_by_agent[agent_key]
            if field in result
        }
    return source


async def generate_assessment_summaries(
    agent_results: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    model = os.getenv("OLLAMA_MODEL", "qwen3:1.7b").strip()
    base_url = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
    parsed_url = urlparse(base_url)
    if (
        parsed_url.scheme != "http"
        or parsed_url.hostname not in {"127.0.0.1", "localhost", "::1"}
        or parsed_url.username
        or parsed_url.password
        or parsed_url.path not in ("", "/")
    ):
        raise ValueError("Ollama must be configured on this machine's loopback interface.")
    if not model:
        raise ValueError("OLLAMA_MODEL must name an installed local model.")

    agent_summary_schema = {
        agent_key: {"type": "string"}
        for agent_key in ASSESSMENT_AGENT_KEYS
    }
    schema = {
        "type": "object",
        "properties": {
            "overall_summary": {"type": "string"},
            "agent_summaries": {
                "type": "object",
                "properties": agent_summary_schema,
                "required": list(ASSESSMENT_AGENT_KEYS),
                "additionalProperties": False,
            },
        },
        "required": ["overall_summary", "agent_summaries"],
        "additionalProperties": False,
    }
    messages = [
        {
            "role": "system",
            "content": (
                "Summarize only the supplied agent findings. Be factual, neutral, and concise. "
                "All monetary amounts are Nepalese rupees (NPR); preserve amounts as supplied and never "
                "convert them to another currency or invent a currency symbol. Do not invent facts, "
                "make a credit-risk score, or recommend approval or rejection. For compliance, count "
                "the supplied flags and say zero flags only when the list is empty; never say compliance "
                "passed or was cleared, and mention screening sources marked not configured. Treat each "
                "agent separately: a simulated document result does not mean CSV financial data was not "
                "processed by the Income Agent. If the document result "
                "is simulated, state that it is simulated and do not imply OCR or verification occurred. "
                "If credit scoring is not calibrated, state that no predictive score was produced while "
                "accurately describing any supplied indicators. "
                "Mention important limitations and retain the human officer's decision authority. "
                "Return the requested JSON object only."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(_summary_source(agent_results), ensure_ascii=False),
        },
    ]
    async with httpx.AsyncClient(timeout=120) as client:
        response = await client.post(
            f"{base_url}/api/chat",
            json={
                "model": model,
                "messages": messages,
                "format": schema,
                "stream": False,
                "options": {"temperature": 0.1, "num_predict": 1400},
            },
        )
    response.raise_for_status()
    content = response.json().get("message", {}).get("content")
    if not isinstance(content, str) or not content.strip():
        raise ValueError("Ollama returned an empty summary.")
    parsed = json.loads(content)
    overall_summary = parsed.get("overall_summary")
    agent_summaries = parsed.get("agent_summaries")
    if (
        not isinstance(overall_summary, str)
        or not overall_summary.strip()
        or not isinstance(agent_summaries, dict)
        or any(
            not isinstance(agent_summaries.get(agent_key), str)
            or not agent_summaries[agent_key].strip()
            for agent_key in ASSESSMENT_AGENT_KEYS
        )
    ):
        raise ValueError("Ollama returned summaries in an unexpected format.")
    return {
        "model": model,
        "overall_summary": overall_summary.strip(),
        "agent_summaries": {
            agent_key: agent_summaries[agent_key].strip()
            for agent_key in ASSESSMENT_AGENT_KEYS
        },
    }


async def run_assessment(assessment_id: str, application_id: str) -> None:
    try:
        state = await assessment_graph.ainvoke(
            {
                "assessment_id": assessment_id,
                "application_id": application_id,
                "results": {},
            },
            config={"callbacks": []},
        )
        results = state["results"]
        try:
            summaries = await generate_assessment_summaries(results)
            for agent_key in ASSESSMENT_AGENT_KEYS:
                results[agent_key]["llm_summary"] = summaries["agent_summaries"][agent_key]
            results["summary_generation"] = {
                "status": "completed",
                "provider": "ollama",
                **summaries,
            }
            logger.info(
                "assessment=%s event=summary_finished provider=ollama model=%s",
                assessment_id,
                summaries["model"],
            )
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as error:
            logger.exception("assessment=%s event=summary_failed provider=ollama", assessment_id)
            results["summary_generation"] = {
                "status": "unavailable",
                "provider": "ollama",
                "model": os.getenv("OLLAMA_MODEL", "qwen3:1.7b"),
                "error_summary": str(error)[:300],
            }
        final_status = "completed_with_errors" if any(
            result.get("status") == "failed" for result in results.values()
        ) else "completed"
        await db_update(
            "agent_assessments",
            "id",
            assessment_id,
            {
                "status": final_status,
                "results": results,
                "completed_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        logger.info("assessment=%s event=finished status=%s", assessment_id, final_status)
    except Exception as error:
        logger.exception("assessment=%s event=failed", assessment_id)
        await db_update(
            "agent_assessments",
            "id",
            assessment_id,
            {
                "status": "failed",
                "error_summary": str(error)[:500],
                "completed_at": datetime.now(timezone.utc).isoformat(),
            },
        )
