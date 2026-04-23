"""PM Dashboard API - FastAPI application."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import get_connection, run_migrations
from app.routers import tasks, persons, sources, dashboard, imports, export

app = FastAPI(title="PM Dashboard API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(persons.router, prefix="/api/v1")
app.include_router(sources.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(imports.router, prefix="/api/v1")
app.include_router(export.router, prefix="/api/v1")


@app.on_event("startup")
def startup():
    conn = get_connection()
    run_migrations(conn)


@app.get("/api/v1/health")
def health():
    return {"status": "ok"}
