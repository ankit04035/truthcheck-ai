# Run Commands

Start the backend in one terminal:

```powershell
cd backend
C:\Temp\truthcheck-venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

If using a project-local activated environment instead:

```powershell
cd backend
.\venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend in a second terminal:

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1
```

Open `http://127.0.0.1:5173`.

For a production frontend build:

```powershell
cd frontend
npm run build
npm run preview -- --host 127.0.0.1
```
