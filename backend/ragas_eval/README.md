# RAGAS Evaluation Setup

This folder evaluates the domain-specific RAG chatbot with RAGAS.

RAGAS is used for RAG metrics such as faithfulness, response relevancy, context precision, and context recall.

## 1. Install Python Dependencies

Use Python 3.10, 3.11, or 3.12 for best compatibility with RAGAS. On this system, use Python 3.12 explicitly:

```powershell
cd backend
py -3.12 -m venv .venv-ragas
.\.venv-ragas\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r ragas_eval\requirements.txt
```

If `python -m pip install ...` tries to build `scikit-network` and asks for Microsoft Visual C++ Build Tools, it means the wrong Python version is active. Delete the venv and recreate it with `py -3.12`.

Your `backend/.env` must contain:

```text
GROQ_API_KEY=...
```

Optional:

```text
RAGAS_EVAL_MODEL=llama-3.1-8b-instant
RAGAS_OPENAI_BASE_URL=https://api.groq.com/openai/v1
```

## 2. Make Sure Backend Documents Are Seeded

```powershell
cd backend
npm.cmd run seed:backend-docs
```

## 3. Build the RAGAS Dataset

This calls your actual RAG pipeline and stores questions, answers, retrieved contexts, references, and source IDs.

```powershell
npm.cmd run ragas:dataset
```

The dataset generator is locked to the education domain and will always output education-only samples.

Dataset output:

```text
backend/ragas_eval/datasets/ragas_dataset.json
```

## 4. Run RAGAS

```powershell
python ragas_eval\evaluate_ragas.py
```

Outputs:

```text
backend/ragas_eval/results/ragas_results.csv
backend/ragas_eval/results/ragas_summary.json
```

## Notes

- The RAGAS evaluator uses Groq through the OpenAI-compatible API endpoint.
- The evaluation dataset is generated from your real backend RAG flow, not from fake static answers.
- Keep the domain filter enabled for accurate domain-specific evaluation.
