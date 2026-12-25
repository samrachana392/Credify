import json
import math
import os
from functools import lru_cache
from pathlib import Path
from typing import Any


FEATURE_COLUMNS = (
    "declared_average_monthly_income",
    "csv_likely_income_per_observed_month",
    "monthly_household_expenses",
    "existing_monthly_loan_installments",
    "declared_income_after_expenses_and_existing_installments",
    "savings_balance",
    "income_history_months",
    "observed_month_count",
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MODEL_PATH = PROJECT_ROOT / "backend" / "models" / "credify_xgboost_synthetic.json"


@lru_cache(maxsize=4)
def _load_model(model_path: str, _modified_at_ns: int) -> Any:
    import xgboost as xgb

    booster = xgb.Booster()
    booster.load_model(model_path)
    if booster.feature_names != list(FEATURE_COLUMNS):
        raise ValueError(
            "XGBoost model features must exactly match the Credify scoring feature schema."
        )
    config = json.loads(booster.save_config())
    objective = config.get("learner", {}).get("objective", {}).get("name")
    if objective != "binary:logistic":
        raise ValueError("Credify scoring expects a binary:logistic XGBoost model.")
    return booster


def predict_synthetic_cashflow_stress(features: dict[str, float]) -> float | None:
    configured_path = os.getenv("CREDIFY_XGBOOST_MODEL_PATH", "").strip()
    model_path = Path(configured_path).expanduser() if configured_path else DEFAULT_MODEL_PATH
    if configured_path and not model_path.is_absolute():
        model_path = PROJECT_ROOT / model_path
    model_path = model_path.resolve()
    if not model_path.is_file():
        if configured_path:
            raise FileNotFoundError(f"Configured XGBoost model not found: {model_path}")
        return None

    modified_at_ns = model_path.stat().st_mtime_ns
    booster = _load_model(str(model_path), modified_at_ns)
    import xgboost as xgb

    row = [float(features[name]) for name in FEATURE_COLUMNS]
    matrix = xgb.DMatrix([row], feature_names=list(FEATURE_COLUMNS))
    probability = float(booster.predict(matrix)[0])
    if not math.isfinite(probability) or not 0 <= probability <= 1:
        raise ValueError("XGBoost returned a probability outside the expected range.")
    return probability
