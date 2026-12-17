# CIVILMATRIX — Engineering Mathematics to Structural Intelligence

An interactive educational engineering platform connecting **SPPU First-Year B.Tech Engineering Mathematics-I** with practical **Civil & Structural Engineering** simulations.

## Architecture
- **Frontend (`frontend/`)**: React 18 + TypeScript + Vite + Recharts + Three.js
- **Backend (`backend/`)**: FastAPI + NumPy + SciPy + SymPy

## Quick Start (Local)
### 1. Run Backend (FastAPI + NumPy/SciPy)
```powershell
cd d:\CivilMatrix\backend
.\.venv\Scripts\uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Run Frontend (Vite + React)
```powershell
cd d:\CivilMatrix\frontend
npm run dev
```

Or run both in one command using `.\start.ps1`.

