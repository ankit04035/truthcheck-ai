# TruthCheck AI

This package contains the completed TruthCheck AI web application. It analyzes pasted news text with a local TF-IDF machine-learning pipeline and returns a probabilistic pattern prediction. It does not independently verify facts. The requested ZIP filename is `ai-file-resizer-complete.zip`, but the included application is TruthCheck AI; no file-resizer functionality was present in the source project and no functionality was rewritten.

## Features

- React, Vite, Tailwind CSS, and Axios frontend
- FastAPI and Uvicorn backend
- SQLite history with save, reopen, delete, and clear actions
- TF-IDF preprocessing with Logistic Regression, Multinomial Naive Bayes, and Linear SVM comparison
- F1-based model selection with saved metadata and confusion matrix
- Model confidence threshold with an `UNCERTAIN` state
- Important model signals clearly labeled as non-evidence
- Model Performance page and beginner-friendly About page
- Local demo model included in the archive

## Architecture

```text
React/Vite frontend
        │ Axios JSON requests
        ▼
FastAPI API ─── SQLite history
        │
        ▼
Saved sklearn Pipeline
(TF-IDF + selected classifier)
```

## Technology stack

React 19, Vite, Tailwind CSS, Axios, Python 3.12+, FastAPI, Uvicorn, pandas, NumPy, scikit-learn, joblib, and SQLite.

## Folder structure

```text
ai-file-resizer/
├── frontend/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── .env.example
├── backend/
│   ├── app/
│   ├── data/demo_news.csv
│   ├── ml/
│   │   └── model/
│   ├── requirements.txt
│   └── .env.example
├── models/README.md
├── README.md
├── SETUP.md
├── RUN.md
├── MODEL_SETUP.md
├── LICENSE
└── .gitignore
```

## Prerequisites

- Python 3.12 or newer
- Node.js and npm
- A writable extraction directory

## Installation and environment configuration

Follow [SETUP.md](SETUP.md) for local Windows and Linux/macOS instructions. Environment templates are in [frontend/.env.example](frontend/.env.example) and [backend/.env.example](backend/.env.example). No API keys or external credentials are required.

### Environment variables

#### Frontend (`frontend/.env` or Vercel Environment Variables)
| Variable | Local default | Production value |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000/api` (dev fallback) | `https://<your-backend-domain>/api` (**required** in production builds) |

#### Backend (`backend/.env` or container host env vars)
| Variable | Default | Description |
| --- | --- | --- |
| `TRUSTCHECK_CORS_ORIGINS` | `https://truthcheck-ai-two.vercel.app,http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed browser origins |
| `TRUSTCHECK_CORS_ORIGIN_REGEX` | *(empty)* | Optional regex for preview origins (e.g. `^https://truthcheck-ai-[a-z0-9-]+\.vercel\.app$`) |
| `TRUSTCHECK_CONFIDENCE_THRESHOLD` | `0.75` | Predictions below this confidence display as `UNCERTAIN` |
| `TRUSTCHECK_DB_PATH` | `backend/app/database/truthcheck.sqlite3` | Optional SQLite file path (point to a persistent disk in containers) |

## Production deployment (Option A: Vercel frontend + containerized FastAPI backend)

This repository uses **Option A** (frontend on Vercel, FastAPI backend on an always-on/container host such as Render, Railway, Fly.io, or Cloud Run) because:
1. The ML stack (`scikit-learn`, `pandas`, `numpy`, `joblib`) exceeds comfortable serverless bundle sizes and benefits from keeping the pipeline cached in memory.
2. Saved analysis history uses SQLite (`truthcheck.sqlite3`), which requires a writable persistent filesystem rather than read-only serverless functions.

### 1. Deploy the FastAPI backend
You can deploy `backend/` using the included [backend/Dockerfile](backend/Dockerfile), [backend/Procfile](backend/Procfile), or the root [render.yaml](render.yaml) Blueprint:

- **Docker**:
  ```bash
  cd backend
  docker build -t truthcheck-ai-api .
  docker run -p 8000:8000 \
    -e TRUSTCHECK_CORS_ORIGINS="https://truthcheck-ai-two.vercel.app,http://localhost:5173" \
    truthcheck-ai-api
  ```
- **Render / Railway / PaaS**:
  - Root directory: `backend`
  - Build command: `pip install -r requirements.txt`
  - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - Health check path: `/health`
  - Set `TRUSTCHECK_CORS_ORIGINS=https://truthcheck-ai-two.vercel.app,http://localhost:5173,http://127.0.0.1:5173`

Verify the deployed backend responds with HTTP 200:
```bash
curl https://<your-backend-domain>/health
```

### 2. Configure & redeploy the frontend on Vercel
1. In the **Vercel Dashboard** for `truthcheck-ai-two`, open **Settings → General** and verify **Root Directory** is `frontend` (with Vite preset, build command `npm run build`, output directory `dist`).
2. Open **Settings → Environment Variables** and add:
   - `VITE_API_URL` = `https://<your-backend-domain>/api` (for Production and Preview).
3. Trigger a **Redeploy** (Vite bakes `VITE_API_URL` into the bundle at build time).

## Model setup

The distributable demo artifacts are included:

```text
backend/ml/model/fake_news_pipeline.joblib
backend/ml/model/model_metadata.json
```

See [MODEL_SETUP.md](MODEL_SETUP.md) for retraining, dataset format, model loading, and missing-model behavior. The demo dataset contains 12 examples and is not production-quality.

## Start the application

The exact commands are in [RUN.md](RUN.md). In short, start the backend in one terminal:

```powershell
cd backend
C:\Temp\truthcheck-venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend in another:

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1
```

Local URLs:

- Frontend: http://127.0.0.1:5173
- Backend: http://127.0.0.1:8000
- API documentation: http://127.0.0.1:8000/docs
- Model information: http://127.0.0.1:8000/api/model-info

## API

- `GET /health` and `GET /api/health` return service, model, and SQLite readiness status.
- `POST /api/predict` accepts `title` and `text`, and returns prediction, confidence, display status, model, counts, signals, and timestamp.
- `GET /api/model-info` returns the saved model metadata and evaluations.
- `GET /api/history` lists saved analyses.
- `POST /api/history` saves a completed prediction result.
- `DELETE /api/history/{id}` deletes one saved result.
- `DELETE /api/history` clears saved results.
- `GET /api/metrics` remains as a compatibility alias for model info.

## Training and evaluation

```powershell
cd backend
C:\Temp\truthcheck-venv\Scripts\python.exe ml\train.py
```

Training fits each TF-IDF vectorizer only on the training split, evaluates all three classifiers on the held-out split, prints a comparison table, and saves the highest-F1 pipeline. Metrics are calculated, never fabricated, and should be interpreted cautiously for the tiny demo dataset.

## Production build

```powershell
cd frontend
npm install
npm run build
npm run preview -- --host 127.0.0.1
```

## Troubleshooting

- Model missing: run `ml/train.py` from `backend`.
- Backend unavailable: start Uvicorn on port 8000 and check `/api/health`.
- OneDrive file-locking: create the Python environment under `C:\Temp` as shown above.
- Dataset errors: verify the requested title, text, and label columns and both label classes.
- CORS errors: set `TRUSTCHECK_CORS_ORIGINS` to the exact frontend origin.
- History errors: ensure the backend directory is writable; records are stored in a local SQLite file.

## Important limitations

`Prediction != Fact`. Model confidence is not certainty. The included demo dataset is too small for generalization claims. New topics, writing styles, label quality, class balance, and dataset bias can all affect results. Always compare important claims with reliable primary sources.

## Beginner guide

Machine learning learns patterns from examples. Classification assigns new text to learned categories. TF-IDF converts words and short phrases into weighted numbers. The classifiers learn relationships between those features and labels. A test set is held back to estimate performance on unseen examples. Confidence is a model score, not the chance that a claim is true. The frontend sends JSON through Axios to FastAPI, and FastAPI loads the saved joblib pipeline for prediction.

## Future improvements

Use a larger legally obtained dataset, add cross-validation and confidence calibration, evaluate on an independent test set, and consider URL analysis, source comparison, multilingual support, Transformer models, authentication, and external fact-checking APIs.
