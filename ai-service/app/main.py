from fastapi import FastAPI
from app.api.routes import api_router
from app.config import get_settings
from app.core.logging import configure_logging


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title="AI Mock Practice — AI Microservice",
        version="1.0.0",
        docs_url="/internal/docs",
        redoc_url=None,
    )
    app.include_router(api_router)
    return app


app = create_app()
