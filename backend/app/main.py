from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .core.config import FRONTEND_URL
from .routers import applications, assessments, clarify, documents, financial, identity, officer

app = FastAPI(title="Credify API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        FRONTEND_URL,
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(identity.router)
app.include_router(documents.router)
app.include_router(financial.router)
app.include_router(applications.router)
app.include_router(assessments.router)
app.include_router(officer.router)
app.include_router(clarify.router)
