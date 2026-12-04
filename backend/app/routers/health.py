from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db

router = APIRouter(prefix="", tags=["Health"])


@router.get("/health")
async def health_check():
    """Health check endpoint to verify backend status, environment, and detector configuration."""
    return {
        "status": "healthy",
        "service": "visioncart-ai",
        "environment": settings.ENVIRONMENT,
        "detector": settings.DETECTOR_MODE,
        "model": settings.MODEL_PATH,
        "detector_mode": settings.DETECTOR_MODE,
        "detector_device": settings.DETECTOR_DEVICE,
    }


@router.get("/health/ready")
async def readiness_check(db: AsyncSession = Depends(get_db)):
    """Readiness check verifying database connectivity."""
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection failed.",
        ) from exc
    return {
        "status": "ready",
        "database": "connected",
        "detector_mode": settings.DETECTOR_MODE,
        "detector_device": settings.DETECTOR_DEVICE,
    }

