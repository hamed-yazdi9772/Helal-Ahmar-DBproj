
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routers import auth, users, crisis_map, teams
from app.core.config import settings

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    description="Backend API for the Helal Ahmar crisis management project",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(
    auth.router,
    prefix=settings.API_PREFIX,
)

app.include_router(
    users.router,
    prefix=settings.API_PREFIX,
)

app.include_router(
    crisis_map.router,
    prefix=settings.API_PREFIX,
)

app.include_router(
    teams.router,
    prefix=settings.API_PREFIX,
)


@app.get("/")
def root():
    return {
        "message": "Helal Ahmar Backend is running"
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "ok"
    }
