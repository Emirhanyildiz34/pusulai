"""Answer submission API routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.answer import AnswerSubmitRequest, AnswerSubmitResponse, BatchAnswerRequest, BatchAnswerResponse
from app.services.answer_service import AnswerService

router = APIRouter(prefix="/answers", tags=["answers"])


@router.post("/submit", response_model=AnswerSubmitResponse)
async def submit_answer(
    payload: AnswerSubmitRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = AnswerService(db)
    return await svc.submit_answer(
        user=user,
        question_id=payload.question_id,
        selected_option=payload.selected_option,
        response_ms=payload.response_ms,
        exam_id=payload.exam_id,
    )


@router.post("/batch", response_model=BatchAnswerResponse)
async def submit_batch(
    payload: BatchAnswerRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = AnswerService(db)
    return await svc.submit_batch(user=user, payload=payload)

from app.schemas.answer import MistakeResponse
from app.repositories.answer_repo import AnswerRepository
from typing import List

@router.get("/mistakes", response_model=List[MistakeResponse])
async def get_mistakes(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    repo = AnswerRepository(db)
    return await repo.get_mistakes(user_id=user.id, limit=50)
