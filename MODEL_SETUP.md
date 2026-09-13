# Model Setup

The archive includes the small demo model and metadata:

```text
backend/ml/model/
├── fake_news_pipeline.joblib
└── model_metadata.json
```

The backend loads `fake_news_pipeline.joblib` from that exact relative directory. If the file is missing, `POST /api/predict` returns HTTP 503 with a setup message instead of fabricating a result.

## Retrain the included demo model

```powershell
cd backend
C:\Temp\truthcheck-venv\Scripts\python.exe ml\train.py
```

The script compares Logistic Regression, Multinomial Naive Bayes, and Linear SVM. It saves the pipeline with the highest calculated test-set F1 score and writes its metrics to `model_metadata.json`.

## Use another CSV

Place a compatible CSV in `backend/data/` and run:

```powershell
C:\Temp\truthcheck-venv\Scripts\python.exe ml\train.py --dataset data/news.csv --title-column title --text-column text --label-column label
```

Required columns are title, text, and label by default. Labels may be `fake`/`real`, `0`/`1`, or `FALSE`/`TRUE`.

The included dataset has only 12 demo rows. Its metrics are for testing the workflow, not production accuracy. Use a legally obtained, representative, carefully labeled dataset for serious evaluation.
