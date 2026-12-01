"""Exam API routes."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.exam import ExamDetailResponse, ExamListItem, ExamResultResponse, ExamStartResponse, LeaderboardItem
from app.schemas.question import QuestionResponse
from app.services.exam_service import ExamService

router = APIRouter(prefix="/exams", tags=["exams"])


@router.get("", response_model=list[ExamListItem])
async def list_exams(
    exam_type: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ExamService(db)
    return await svc.list_exams(user, exam_type)


@router.get("/{exam_id}", response_model=ExamDetailResponse)
async def get_exam(
    exam_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ExamService(db)
    return await svc.get_exam(exam_id, user)


@router.post("/{exam_id}/start", response_model=ExamStartResponse)
async def start_exam(
    exam_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ExamService(db)
    return await svc.start_exam(exam_id, user)


@router.post("/{exam_id}/finish", response_model=ExamResultResponse)
async def finish_exam(
    exam_id: int,
    correct_count: int = Query(...),
    wrong_count: int = Query(...),
    blank_count: int = Query(...),
    participation_id: int = Query(...),
    duration_seconds: int = Query(...),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ExamService(db)
    return await svc.finish_exam(
        user=user,
        participation_id=participation_id,
        correct_count=correct_count,
        wrong_count=wrong_count,
        blank_count=blank_count,
        duration_seconds=duration_seconds,
    )


@router.get("/{exam_id}/leaderboard", response_model=list[LeaderboardItem])
async def leaderboard(
    exam_id: int,
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    svc = ExamService(db)
    return await svc.get_leaderboard(exam_id, limit)


@router.get("/{exam_id}/questions", response_model=list[QuestionResponse])
async def get_exam_questions(
    exam_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ExamService(db)
    return await svc.get_exam_questions(exam_id, user)
