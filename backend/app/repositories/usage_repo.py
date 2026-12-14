"""User daily usage tracking repository."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.formatting import tr_today
from app.models.activity import UserDailyUsage
from app.repositories.base import BaseRepository


class UsageRepository(BaseRepository[UserDailyUsage]):
    def __init__(self, db: AsyncSession):
        super().__init__(UserDailyUsage, db)

    async def get_today(self, user_id: uuid.UUID) -> UserDailyUsage | None:
        today = tr_today()
        stmt = select(UserDailyUsage).where(
            UserDailyUsage.user_id == user_id,
            UserDailyUsage.usage_date == today,
        )
        return (await self._db.execute(stmt)).scalar_one_or_none()

    async def get_or_create_today(self, user_id: uuid.UUID) -> UserDailyUsage:
        usage = await self.get_today(user_id)
        if usage is None:
            usage = UserDailyUsage(user_id=user_id, usage_date=tr_today())
            self._db.add(usage)
            await self._db.flush()
        return usage

    async def increment_tests(self, user_id: uuid.UUID) -> None:
        usage = await self.get_or_create_today(user_id)
        usage.solved_tests_count += 1
        await self._db.flush()

    async def increment_questions(self, user_id: uuid.UUID, count: int = 1) -> None:
        usage = await self.get_or_create_today(user_id)
        usage.solved_questions_count += max(0, count)
        await self._db.flush()

    async def increment_notes(self, user_id: uuid.UUID) -> None:
        usage = await self.get_or_create_today(user_id)
        usage.notes_read_count += 1
        await self._db.flush()
