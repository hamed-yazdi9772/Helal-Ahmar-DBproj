from fastapi import FastAPI

from app.api.routers import auth, crisis_map, teams
from app.core.config import settings

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    description="Backend API for the Helal Ahmar crisis management project",
)


app.include_router(
    auth.router,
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