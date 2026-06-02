import argparse
import json
import os
from pathlib import Path

import pandas as pd
from datasets import Dataset
from dotenv import load_dotenv
from openai import OpenAI
from ragas import evaluate
from ragas.llms import llm_factory


def load_metrics():
    try:
        from ragas.metrics import (
            answer_relevancy,
            context_precision,
            context_recall,
            faithfulness,
        )

        return [faithfulness, answer_relevancy, context_precision, context_recall]
    except ImportError:
        from ragas.metrics import (
            Faithfulness,
            LLMContextPrecisionWithReference,
            LLMContextRecall,
            ResponseRelevancy,
        )

        return [
            Faithfulness(),
            ResponseRelevancy(),
            LLMContextPrecisionWithReference(),
            LLMContextRecall(),
        ]


def normalize_rows(rows):
    normalized = []

    for row in rows:
        normalized.append(
            {
                "question": row["question"],
                "answer": row["answer"],
                "contexts": row["contexts"],
                "ground_truth": row.get("ground_truth") or row.get("reference", ""),
                "reference": row.get("reference") or row.get("ground_truth", ""),
                "domain": row.get("domain", ""),
                "id": row.get("id", ""),
                "expected_source_ids": ", ".join(row.get("expected_source_ids", [])),
                "retrieved_source_ids": ", ".join(row.get("retrieved_source_ids", [])),
            }
        )

    return normalized


def build_llm(model):
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is required in backend/.env to run RAGAS scoring.")

    client = OpenAI(
        api_key=api_key,
        base_url=os.environ.get("RAGAS_OPENAI_BASE_URL", "https://api.groq.com/openai/v1"),
    )

    return llm_factory(model, provider="openai", client=client)


def main():
    parser = argparse.ArgumentParser(description="Run RAGAS evaluation for the domain-specific RAG app.")
    parser.add_argument("--dataset", default="ragas_eval/datasets/ragas_dataset.json")
    parser.add_argument("--out", default="ragas_eval/results/ragas_results.csv")
    parser.add_argument("--summary", default="ragas_eval/results/ragas_summary.json")
    parser.add_argument("--model", default=os.environ.get("RAGAS_EVAL_MODEL", "llama-3.1-8b-instant"))
    args = parser.parse_args()

    load_dotenv(Path(__file__).resolve().parents[1] / ".env")

    dataset_path = Path(args.dataset)
    rows = json.loads(dataset_path.read_text(encoding="utf-8"))
    normalized_rows = normalize_rows(rows)

    dataset = Dataset.from_list(normalized_rows)
    metrics = load_metrics()
    llm = build_llm(args.model)

    result = evaluate(
        dataset,
        metrics=metrics,
        llm=llm,
        raise_exceptions=False,
        show_progress=True,
    )

    result_df = result.to_pandas()
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    result_df.to_csv(out_path, index=False)

    metric_columns = [
        column
        for column in result_df.columns
        if column not in {
            "question",
            "answer",
            "contexts",
            "ground_truth",
            "reference",
            "domain",
            "id",
            "expected_source_ids",
            "retrieved_source_ids",
        }
    ]

    summary = {
        "dataset": str(dataset_path),
        "samples": len(result_df),
        "model": args.model,
        "metrics": {
            column: None if pd.isna(result_df[column].mean()) else float(result_df[column].mean())
            for column in metric_columns
        },
    }

    summary_path = Path(args.summary)
    summary_path.parent.mkdir(parents=True, exist_ok=True)
    summary_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print(json.dumps(summary, indent=2))
    print(f"Detailed RAGAS results saved to {out_path}")
    print(f"RAGAS summary saved to {summary_path}")


if __name__ == "__main__":
    main()
