# TruthCheck AI backend

This folder contains the beginner-friendly FastAPI API and the scikit-learn training pipeline.

From this directory:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python ml/train.py
uvicorn app.main:app --reload
```

The demo CSV lives in `data/demo_news.csv`. Replace it with a CSV containing `title`, `text`, and `label` columns when training on a real dataset. Labels may be `fake`/`real`, `0`/`1`, or `FALSE`/`TRUE`. Training compares Logistic Regression, Multinomial Naive Bayes, and Linear SVM without fitting TF-IDF on the test split, then saves the highest-F1 pipeline to `ml/model/fake_news_pipeline.joblib` and metadata to `ml/model/model_metadata.json`.

The API exposes `/api/model-info` for the saved metadata. `/api/metrics` remains as a compatibility alias.
