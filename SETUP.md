# Setup Guide

This archive contains the existing TruthCheck AI text-analysis application. The requested archive name is `ai-file-resizer-complete.zip`, but the included application is TruthCheck AI and should be run with the commands below.

## 1. Extract the ZIP

Extract the archive to a writable folder. Do not copy `node_modules`, `dist`, or a Python virtual environment from another machine; they are intentionally not included.

## 2. Install prerequisites

Install:

- Python 3.12 or newer
- Node.js and npm
- PowerShell on Windows, or a POSIX shell on Linux/macOS

## 3. Configure environment variables

Copy `frontend/.env.example` to `frontend/.env` if you need a non-default API URL. Copy `backend/.env.example` to `backend/.env` if you need custom CORS origins or a different confidence threshold. The defaults work for local development.

## 4. Install frontend dependencies

```powershell
cd frontend
npm install
```

## 5. Install backend dependencies

For a OneDrive-synced folder on Windows, use a virtual environment outside the synced directory to avoid file-locking problems:

```powershell
python -m venv C:\Temp\truthcheck-venv
C:\Temp\truthcheck-venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

From a normal local folder, a project-local environment also works:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Linux/macOS equivalent:

```bash
cd backend
python3 -m venv venv
. venv/bin/activate
pip install -r requirements.txt
```

## 6. Check the model

The demo model is included in `backend/ml/model/`. To retrain it or replace it with another compatible CSV, follow [MODEL_SETUP.md](MODEL_SETUP.md).

## 7. Start the backend

Windows with the external environment:

```powershell
cd backend
C:\Temp\truthcheck-venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Linux/macOS with an activated environment:

```bash
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## 8. Start the frontend

In a second terminal:

```powershell
cd frontend
npm run dev -- --host 127.0.0.1
```

## 9. Open the application

Open [http://127.0.0.1:5173](http://127.0.0.1:5173).

Useful endpoints:

- [API docs](http://127.0.0.1:8000/docs)
- [Health](http://127.0.0.1:8000/api/health)
- [Model info](http://127.0.0.1:8000/api/model-info)
