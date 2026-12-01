"""Exam repository."""

import uuid
from datetime import datetime, timezone
from typing import Sequence

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import ExamType
from app.models.exam import Exam, ExamParticipation, ExamQuestion
from app.repositories.base import BaseRepository


class ExamRepository(BaseRepository[Exam]):
    def __init__(self, db: AsyncSession):
        super().__init__(Exam, db)

    async def get_available(self, *, include_pro: bool = False, exam_type: ExamType | None = None) -> Sequence[Exam]:
        stmt = select(Exam)
        if not include_pro:
            stmt = stmt.where(Exam.is_pro_only == False)  # noqa: E712
        if exam_type:
            stmt = stmt.where(Exam.exam_type == exam_type)
        stmt = stmt.order_by(Exam.created_at.desc())
        return (await self._db.execute(stmt)).scalars().all()

    async def get_nationwide_active(self) -> Sequence[Exam]:
        now = datetime.now(timezone.utc)
        stmt = select(Exam).where(
            Exam.is_nationwide == True,  # noqa: E712
            Exam.starts_at <= now,
            Exam.ends_at >= now,
        )
        return (await self._db.execute(stmt)).scalars().all()

    async def get_question_ids(self, exam_id: int) -> list[int]:
        stmt = select(ExamQuestion.question_id).where(
            ExamQuestion.exam_id == exam_id
        ).order_by(ExamQuestion.ord.asc())
        rows = (await self._db.execute(stmt)).scalars().all()
        return list(rows)

    async def get_question_count(self, exam_id: int) -> int:
        stmt = select(func.count()).select_from(ExamQuestion).where(ExamQuestion.exam_id == exam_id)
        return (await self._db.execute(stmt)).scalar_one()


class ExamParticipationRepository(BaseRepository[ExamParticipation]):
    def __init__(self, db: AsyncSession):
        super().__init__(ExamParticipation, db)

    async def get_user_participation(self, user_id: uuid.UUID, exam_id: int) -> ExamParticipation | None:
        stmt = select(ExamParticipation).where(
            ExamParticipation.user_id == user_id,
            ExamParticipation.exam_id == exam_id,
        )
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def get_leaderboard(self, exam_id: int, *, limit: int = 100) -> Sequence[ExamParticipation]:
        stmt = select(ExamParticipation).where(
            ExamParticipation.exam_id == exam_id,
            ExamParticipation.finished_at.is_not(None),
        ).order_by(ExamParticipation.net.desc(), ExamParticipation.duration_seconds.asc()).limit(limit)
        return (await self._db.execute(stmt)).scalars().all()

    async def count_participants(self, exam_id: int) -> int:
        stmt = select(func.count()).select_from(ExamParticipation).where(
            ExamParticipation.exam_id == exam_id,
            ExamParticipation.finished_at.is_not(None),
        )
        return (await self._db.execute(stmt)).scalar_one()
