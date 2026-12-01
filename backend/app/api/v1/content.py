"""Content API routes: subjects, topics, micro-notes, daily bites."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.content import DailyBiteResponse, MicroNoteResponse, SubjectResponse, TopicResponse
from app.services.content_service import ContentService

router = APIRouter(tags=["content"])


# ── Subjects ──────────────────────────────────────────────

@router.get("/subjects", response_model=list[SubjectResponse])
async def list_subjects(
    target_grade: int | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ContentService(db)
    return await svc.list_subjects(user, target_grade)


@router.get("/subjects/{subject_id}/topics", response_model=list[TopicResponse])
async def list_topics(
    subject_id: int,
    target_grade: int | None = None,
    include_notes: bool = False,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ContentService(db)
    return await svc.list_topics(subject_id, user, target_grade, include_notes=include_notes)


# ── Micro Notes ───────────────────────────────────────────

@router.get("/topics/{topic_id}/notes", response_model=list[MicroNoteResponse])
async def get_notes(
    topic_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ContentService(db)
    return await svc.get_micro_notes(topic_id, user)


# ── Daily Bites ───────────────────────────────────────────

@router.get("/daily-bites/today", response_model=list[DailyBiteResponse])
async def today_bites(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = ContentService(db)
    return await svc.get_today_bites(user)
