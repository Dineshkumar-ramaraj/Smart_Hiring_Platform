from fastapi import APIRouter
from app.api.routes.health import router as health_router
from app.api.routes.resume import router as resume_router
from app.api.routes.interview import router as interview_router
from app.api.routes.coding import router as coding_router
from app.api.routes.report import router as report_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(resume_router)
api_router.include_router(interview_router)
api_router.include_router(coding_router)
api_router.include_router(report_router)
