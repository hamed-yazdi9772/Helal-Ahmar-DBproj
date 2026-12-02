from fastapi import FastAPI

app = FastAPI(
    title="Helal Ahmar Crisis Management API",
    description="Backend API for the Helal Ahmar crisis management project",
    version="0.1.0",
)


@app.get("/")
def root():
    return {"message": "Helal Ahmar Backend is running"}


@app.get("/api/health")
def health_check():
    return {"status": "ok"}