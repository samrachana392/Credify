# Credify

Credify is a pre-agentic fintech application for collecting, reviewing, and preserving alternative financial information for Nepal.

## Setup

1. Apply all SQL migrations in `supabase/migrations/` from the Supabase SQL editor, in filename order. This includes the agent assessment table migration.
2. Create a Python environment and install backend dependencies:
   ```bash
   cd backend
   python -m pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
3. Configure `frontend/.env` from `frontend/.env.example`, then start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

The backend reads Supabase credentials from `backend/.env`.
Assessment summaries use a local Ollama model. Start Ollama with `ollama serve` and configure `OLLAMA_MODEL` in `backend/.env` (default: `qwen3:1.7b`). The backend only accepts Ollama URLs on the local loopback interface.

The backend API is organized under `backend/app/` by shared core services, schemas, and route groups. The frontend keeps the Vite entry point in `frontend/src/main.jsx`, with applicant and bank-officer screens under `frontend/src/features/`.

Applicants should upload bank statement CSVs under Documents → Financial evidence before submitting a financing request; the request uses an immutable financial snapshot. Starting an assessment opens a dedicated officer page that shows agent progress and results as they finish, with selectable agent details and a local Ollama-generated summary. LangGraph orchestrates the five agents, and lifecycle events are logged in the backend terminal. Document checks remain simulated, and the XGBoost score remains unavailable until a validated model is configured.

To provision a bank officer, update the profile after the user registers:
```sql
update public.profiles set role = 'bank_officer' where email = 'officer@example.com';
```
