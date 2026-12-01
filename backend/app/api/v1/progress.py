"""Progress & Analytics API routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.progress import AIReportResponse, ProgressSummaryResponse, SuccessRateResponse
from app.services.entitlement_service import EntitlementService
from app.services.progress_service import AnalyticsService, ProgressService
from app.services.ai_analysis_service import AIAnalysisService

router = APIRouter(tags=["progress"])


@router.get("/progress/summary", response_model=ProgressSummaryResponse)
async def progress_summary(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ProgressService(db)
    return await svc.get_summary(user)


@router.get("/analytics/success-rate", response_model=SuccessRateResponse)
async def success_rate(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = AnalyticsService(db)
    return await svc.get_success_rates(user)


@router.post("/analytics/ai-report", response_model=AIReportResponse)
async def ai_report(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    entitlement = EntitlementService(db)
    entitlement.enforce_ai_analysis(user)

    svc = AIAnalysisService(db)
    return await svc.generate_report(user)
