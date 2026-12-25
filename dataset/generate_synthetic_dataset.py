import argparse
import csv
import math
import random
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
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
TARGET_COLUMN = "synthetic_cashflow_stress_label"
DEFAULT_OUTPUT = ROOT / "dataset" / "synthetic_credit_training.csv"


def round_to_hundred(value: float) -> int:
    return int(round(value / 100) * 100)


def generate_record(rng: random.Random) -> dict[str, int | float]:
    declared_income = round_to_hundred(min(max(rng.lognormvariate(math.log(65000), 0.55), 12000), 500000))
    expense_ratio = rng.triangular(0.2, 0.9, 0.48)
    expenses = round_to_hundred(declared_income * expense_ratio)
    installment_ratio = rng.triangular(0, 0.42, 0.08)
    installments = round_to_hundred(declared_income * installment_ratio)
    savings_months = rng.triangular(0, 18, 3)
    savings = round_to_hundred(expenses * savings_months)
    income_history_months = rng.randint(1, 180)
    observed_month_count = rng.randint(1, 12)
    statement_income_ratio = min(max(rng.lognormvariate(0, 0.28), 0.35), 2.2)
    statement_income = round_to_hundred(declared_income * statement_income_ratio)
    remaining_income = declared_income - expenses - installments

    debt_ratio = installments / declared_income
    observed_expense_ratio = expenses / declared_income
    savings_coverage = savings / max(expenses + installments, 1)
    income_gap_ratio = abs(statement_income - declared_income) / declared_income
    short_history_factor = max(0, (24 - income_history_months) / 24)
    short_statement_factor = (12 - observed_month_count) / 12

    log_odds = (
        -2.4
        + 5.0 * debt_ratio
        + 4.0 * (observed_expense_ratio - 0.45)
        - 0.1 * min(savings_coverage, 12)
        + 1.5 * short_history_factor
        + 1.1 * income_gap_ratio
        + 0.6 * short_statement_factor
    )
    stress_probability = 1 / (1 + math.exp(-log_odds))
    stress_label = int(rng.random() < stress_probability)

    return {
        "declared_average_monthly_income": declared_income,
        "csv_likely_income_per_observed_month": statement_income,
        "monthly_household_expenses": expenses,
        "existing_monthly_loan_installments": installments,
        "declared_income_after_expenses_and_existing_installments": remaining_income,
        "savings_balance": savings,
        "income_history_months": income_history_months,
        "observed_month_count": observed_month_count,
        TARGET_COLUMN: stress_label,
    }


def write_dataset(output_path: Path, row_count: int, seed: int) -> None:
    if row_count < 100:
        raise ValueError("Generate at least 100 rows for a train/holdout split.")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)
    with output_path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=[*FEATURE_COLUMNS, TARGET_COLUMN])
        writer.writeheader()
        writer.writerows(generate_record(rng) for _ in range(row_count))


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate a deterministic, fully synthetic Credify scoring dataset.")
    parser.add_argument("--rows", type=int, default=5000)
    parser.add_argument("--seed", type=int, default=20261225)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    write_dataset(args.output, args.rows, args.seed)
    print(f"Wrote {args.rows} synthetic rows to {args.output}")


if __name__ == "__main__":
    main()
