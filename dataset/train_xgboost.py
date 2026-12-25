import argparse
import csv
import math
import random
from pathlib import Path

import xgboost as xgb

from generate_synthetic_dataset import FEATURE_COLUMNS, TARGET_COLUMN


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = ROOT / "dataset" / "synthetic_credit_training.csv"
DEFAULT_MODEL = ROOT / "backend" / "models" / "credify_xgboost_synthetic.json"


def load_rows(path: Path) -> tuple[list[list[float]], list[int]]:
    features: list[list[float]] = []
    labels: list[int] = []
    with path.open(newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)
        expected = [*FEATURE_COLUMNS, TARGET_COLUMN]
        if reader.fieldnames != expected:
            raise ValueError(f"Dataset columns must exactly match: {', '.join(expected)}")
        for row in reader:
            row_features = [float(row[name]) for name in FEATURE_COLUMNS]
            if not all(math.isfinite(value) for value in row_features):
                raise ValueError("Dataset features must contain finite numeric values.")
            features.append(row_features)
            label = int(row[TARGET_COLUMN])
            if label not in (0, 1):
                raise ValueError(f"{TARGET_COLUMN} must contain only 0 or 1.")
            labels.append(label)
    if len(features) < 100:
        raise ValueError("Dataset must contain at least 100 rows.")
    if len(set(labels)) != 2:
        raise ValueError("Dataset must contain both synthetic target classes.")
    return features, labels


def auc_score(labels: list[int], probabilities: list[float]) -> float:
    positives = sum(labels)
    negatives = len(labels) - positives
    if not positives or not negatives:
        raise ValueError("Holdout must contain both target classes.")
    ordered = sorted(zip(probabilities, labels))
    positive_rank_sum = 0.0
    index = 0
    while index < len(ordered):
        end = index + 1
        while end < len(ordered) and ordered[end][0] == ordered[index][0]:
            end += 1
        average_rank = (index + 1 + end) / 2
        positive_rank_sum += average_rank * sum(label for _, label in ordered[index:end])
        index = end
    return (positive_rank_sum - positives * (positives + 1) / 2) / (positives * negatives)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train a demo-only XGBoost model on synthetic Credify data.")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--output", type=Path, default=DEFAULT_MODEL)
    parser.add_argument("--seed", type=int, default=20261225)
    parser.add_argument("--holdout-fraction", type=float, default=0.2)
    args = parser.parse_args()
    if not 0.1 <= args.holdout_fraction <= 0.4:
        raise ValueError("--holdout-fraction must be between 0.1 and 0.4.")

    features, labels = load_rows(args.dataset)
    indices = list(range(len(labels)))
    random.Random(args.seed).shuffle(indices)
    holdout_count = max(1, round(len(indices) * args.holdout_fraction))
    holdout_indices = indices[:holdout_count]
    training_indices = indices[holdout_count:]
    if len({labels[index] for index in holdout_indices}) != 2 or len({labels[index] for index in training_indices}) != 2:
        raise ValueError("Train and holdout sets must each contain both synthetic target classes.")

    training = xgb.DMatrix(
        [features[index] for index in training_indices],
        label=[labels[index] for index in training_indices],
        feature_names=list(FEATURE_COLUMNS),
    )
    holdout = xgb.DMatrix(
        [features[index] for index in holdout_indices],
        label=[labels[index] for index in holdout_indices],
        feature_names=list(FEATURE_COLUMNS),
    )
    model = xgb.train(
        {
            "objective": "binary:logistic",
            "eval_metric": "logloss",
            "max_depth": 3,
            "eta": 0.04,
            "subsample": 0.9,
            "colsample_bytree": 0.9,
            "lambda": 2.0,
            "seed": args.seed,
            "nthread": 2,
        },
        training,
        num_boost_round=180,
        evals=[(holdout, "synthetic_holdout")],
        verbose_eval=False,
    )
    probabilities = model.predict(holdout)
    predicted_labels = [int(probability >= 0.5) for probability in probabilities]
    holdout_labels = [labels[index] for index in holdout_indices]
    accuracy = sum(
        predicted == actual for predicted, actual in zip(predicted_labels, holdout_labels)
    ) / len(holdout_labels)
    brier_score = sum(
        (probability - actual) ** 2 for probability, actual in zip(probabilities, holdout_labels)
    ) / len(holdout_labels)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    model.save_model(args.output)
    print(f"Saved synthetic-only XGBoost model: {args.output}")
    print(f"Rows: {len(labels)} | train: {len(training_indices)} | synthetic holdout: {len(holdout_indices)}")
    print(f"Synthetic holdout ROC AUC: {auc_score(holdout_labels, list(probabilities)):.3f}")
    print(f"Synthetic holdout accuracy: {accuracy:.3f} | Brier score: {brier_score:.3f}")
    print("Metrics measure fit to generated labels only; they are not evidence of real-world credit performance.")


if __name__ == "__main__":
    main()
