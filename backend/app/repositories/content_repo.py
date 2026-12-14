"""Content repositories: Subject, Topic, MicroNote, DailyBite."""

from datetime import date
from typing import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.formatting import tr_today
from app.models.content import DailyBite, MicroNote, Subject, Topic
from app.repositories.base import BaseRepository


class SubjectRepository(BaseRepository[Subject]):
    def __init__(self, db: AsyncSession):
        super().__init__(Subject, db)

    async def get_all_ordered(self) -> Sequence[Subject]:
        stmt = select(Subject).order_by(Subject.sort_order.asc(), Subject.name.asc())
        return (await self._db.execute(stmt)).scalars().all()

    async def get_by_code(self, code: str) -> Subject | None:
        return (await self._db.execute(
            select(Subject).where(Subject.code == code)
        )).scalar_one_or_none()


class TopicRepository(BaseRepository[Topic]):
    def __init__(self, db: AsyncSession):
        super().__init__(Topic, db)

    async def get_by_subject(self, subject_id: int) -> Sequence[Topic]:
        stmt = select(Topic).where(Topic.subject_id == subject_id).order_by(Topic.sort_order.asc())
        return (await self._db.execute(stmt)).scalars().all()

    async def get_by_slug(self, slug: str) -> Topic | None:
        return (await self._db.execute(
            select(Topic).where(Topic.slug == slug)
        )).scalar_one_or_none()


class MicroNoteRepository(BaseRepository[MicroNote]):
    def __init__(self, db: AsyncSession):
        super().__init__(MicroNote, db)

    async def get_by_topic(self, topic_id: int, *, include_pro: bool = False) -> Sequence[MicroNote]:
        stmt = select(MicroNote).where(MicroNote.topic_id == topic_id)
        if not include_pro:
            stmt = stmt.where(MicroNote.is_pro_only == False)  # noqa: E712
        stmt = stmt.order_by(MicroNote.sort_order.asc())
        return (await self._db.execute(stmt)).scalars().all()


class DailyBiteRepository(BaseRepository[DailyBite]):
    def __init__(self, db: AsyncSession):
        super().__init__(DailyBite, db)

    async def get_today(self, *, include_pro: bool = False) -> Sequence[DailyBite]:
        today = tr_today()
        stmt = select(DailyBite).where(DailyBite.bite_date == today)
        if not include_pro:
            stmt = stmt.where(DailyBite.is_pro_only == False)  # noqa: E712
        return (await self._db.execute(stmt)).scalars().all()

    async def get_by_date(self, target_date: date, *, include_pro: bool = False) -> Sequence[DailyBite]:
        stmt = select(DailyBite).where(DailyBite.bite_date == target_date)
        if not include_pro:
            stmt = stmt.where(DailyBite.is_pro_only == False)  # noqa: E712
        return (await self._db.execute(stmt)).scalars().all()
