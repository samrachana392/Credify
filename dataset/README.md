# Synthetic XGBoost scoring dataset

`synthetic_credit_training.csv` contains 5,000 deterministic, entirely generated rows.
It contains no real applicant or lender records. The generator is
`generate_synthetic_dataset.py`; the fixed default seed is `20261225`.

The eight model features exactly match the `indicators` consumed by
`backend/app/credit_model.py`:

- `declared_average_monthly_income`
- `csv_likely_income_per_observed_month`
- `monthly_household_expenses`
- `existing_monthly_loan_installments`
- `declared_income_after_expenses_and_existing_installments`
- `savings_balance`
- `income_history_months`
- `observed_month_count`

`synthetic_cashflow_stress_label` is a binary target sampled from a documented
heuristic using expense and installment ratios, savings coverage, income history,
statement coverage, and the difference between declared and statement-derived income.
It is a simulated teaching target, **not** an observed repayment/default outcome, a
validated credit-risk label, or evidence about Nepalese applicants.

The generator calculates the synthetic label probability with a logistic transform of
this rule:

```text
log_odds = -2.4
  + 5.0 * (monthly_installments / declared_income)
  + 4.0 * (monthly_expenses / declared_income - 0.45)
  - 0.1 * min(savings / (monthly_expenses + monthly_installments), 12)
  + 1.5 * max(0, (24 - income_history_months) / 24)
  + 1.1 * abs(statement_income - declared_income) / declared_income
  + 0.6 * (12 - observed_month_count) / 12
probability = sigmoid(log_odds)
```

The binary target is sampled from that probability using the fixed random seed.

## Regenerate and train

From the repository root, install `backend/requirements.txt`, then run:

```bash
python dataset/generate_synthetic_dataset.py
cd dataset
python -m train_xgboost
```

The trainer uses a deterministic 80/20 train/holdout split and saves a JSON XGBoost
booster to `backend/models/credify_xgboost_synthetic.json`. This bundled synthetic model
is loaded by the score agent by default when bank-statement data is available. Its
holdout metrics measure agreement with generated labels only; they are not real-world
validation.

The default model path is `backend/models/credify_xgboost_synthetic.json`, resolved from
the repository root. Set `CREDIFY_XGBOOST_MODEL_PATH` in `backend/.env` only to use a
different model, for example:

```dotenv
CREDIFY_XGBOOST_MODEL_PATH=backend/models/credify_xgboost_synthetic.json
```

Relative paths are resolved from the repository root. The agent checks the model's
objective and ordered feature names before inference. With this synthetic-only model,
the result is always marked `simulated` and explicitly not suitable for lending
decisions. Without a configured model the agent continues to return indicators and
`not_calibrated`. A real decision-support model would require lawful, consented,
representative outcome data, independent validation, and appropriate fairness and
governance review; this dataset cannot provide those.
