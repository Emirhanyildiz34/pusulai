"""Question API routes."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_admin_user
from app.db import get_db
from app.models import User
from app.schemas.question import (
    AdminQuestionReportDetail,
    QuestionQuickUpdate,
    QuestionReportCreate,
    QuestionReportResponse,
    QuestionResponse,
    ReportStatusUpdate,
)
from app.services.question_service import QuestionService

router = APIRouter(prefix="/questions", tags=["questions"])


@router.get("/topic/{topic_id}", response_model=list[QuestionResponse])
async def get_topic_questions(
    topic_id: int,
    difficulty: str | None = Query(default=None, description="EASY, MEDIUM, HARD"),
    limit: int = Query(default=20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = QuestionService(db)
    return await svc.get_topic_questions(topic_id, difficulty=difficulty, limit=limit)


@router.get("/reports/my", response_model=list[QuestionReportResponse])
async def get_my_reports(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = QuestionService(db)
    return await svc.get_user_reports(user.id)


@router.post("/{question_id}/report", response_model=QuestionReportResponse)
async def report_question(
    question_id: int,
    data: QuestionReportCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = QuestionService(db)
    return await svc.report_question(
        question_id=question_id,
        user_id=user.id,
        reason_type=data.reason_type,
        description=data.description,
    )


# ──────────────────────────── Admin Endpoints ────────────────────────────

@router.get("/reports/admin", response_model=list[AdminQuestionReportDetail])
async def get_admin_reports(
    status: str | None = Query(default=None, description="ALL, PENDING, RESOLVED, REJECTED"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_admin_user),
):
    svc = QuestionService(db)
    return await svc.get_admin_reports(status=status)


@router.patch("/reports/{report_id}/status")
async def update_report_status(
    report_id: int,
    data: ReportStatusUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_admin_user),
):
    svc = QuestionService(db)
    return await svc.update_report_status(report_id, data.status)


@router.patch("/{question_id}/quick-update")
async def quick_update_question(
    question_id: int,
    data: QuestionQuickUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_admin_user),
):
    svc = QuestionService(db)
    return await svc.quick_update_question(
        question_id=question_id,
        correct_option=data.correct_option,
        is_active=data.is_active,
    )


