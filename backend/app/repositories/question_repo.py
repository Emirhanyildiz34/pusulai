"""Question repository."""

from typing import Sequence

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import QuestionDifficulty
from app.models.question import Question
from app.repositories.base import BaseRepository


class QuestionRepository(BaseRepository[Question]):
    def __init__(self, db: AsyncSession):
        super().__init__(Question, db)

    async def get_by_topic(
        self,
        topic_id: int,
        *,
        difficulty: QuestionDifficulty | None = None,
        limit: int = 20,
    ) -> Sequence[Question]:
        stmt = select(Question).where(
            Question.topic_id == topic_id,
            Question.is_active == True,  # noqa: E712
        )
        if difficulty:
            stmt = stmt.where(Question.difficulty == difficulty)
        stmt = stmt.order_by(func.random()).limit(limit)
        return (await self._db.execute(stmt)).scalars().all()

    async def get_by_ids(self, ids: list[int]) -> Sequence[Question]:
        if not ids:
            return []
        stmt = select(Question).where(Question.id.in_(ids), Question.is_active == True)  # noqa: E712
        return (await self._db.execute(stmt)).scalars().all()

    async def count_by_topic(self, topic_id: int) -> int:
        stmt = select(func.count()).select_from(Question).where(
            Question.topic_id == topic_id,
            Question.is_active == True,  # noqa: E712
        )
        return (await self._db.execute(stmt)).scalar_one()

    async def count_by_subject(self, subject_id: int) -> int:
        from app.models.content import Topic
        stmt = (
            select(func.count())
            .select_from(Question)
            .join(Topic, Question.topic_id == Topic.id)
            .where(Topic.subject_id == subject_id, Question.is_active == True)
        )
        return (await self._db.execute(stmt)).scalar_one()

