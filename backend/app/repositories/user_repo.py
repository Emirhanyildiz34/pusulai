"""User-related repositories."""

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import LOGIN_RATE_LIMIT_MAX_ATTEMPTS, LOGIN_RATE_LIMIT_WINDOW_MINUTES
from app.models.user import LoginAttempt, User, UserProfile, UserSession
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    def __init__(self, db: AsyncSession):
        super().__init__(User, db)

    async def get_by_email(self, email: str) -> User | None:
        return (await self._db.execute(select(User).where(User.email == email))).scalar_one_or_none()

    async def email_exists(self, email: str) -> bool:
        return (await self.get_by_email(email)) is not None


class UserProfileRepository(BaseRepository[UserProfile]):
    def __init__(self, db: AsyncSession):
        super().__init__(UserProfile, db)

    async def get_by_user_id(self, user_id: uuid.UUID) -> UserProfile | None:
        return (await self._db.execute(
            select(UserProfile).where(UserProfile.user_id == user_id)
        )).scalar_one_or_none()


class UserSessionRepository(BaseRepository[UserSession]):
    def __init__(self, db: AsyncSession):
        super().__init__(UserSession, db)

    async def get_by_token_hash(self, token_hash: str) -> UserSession | None:
        return (await self._db.execute(
            select(UserSession).where(UserSession.refresh_token_hash == token_hash)
        )).scalar_one_or_none()

    async def revoke(self, session: UserSession) -> None:
        session.revoked = True
        await self._db.flush()


class LoginAttemptRepository(BaseRepository[LoginAttempt]):
    def __init__(self, db: AsyncSession):
        super().__init__(LoginAttempt, db)

    async def count_recent_failures(self, email: str) -> int:
        window_start = datetime.now(timezone.utc) - timedelta(minutes=LOGIN_RATE_LIMIT_WINDOW_MINUTES)
        stmt = select(func.count()).select_from(LoginAttempt).where(
            LoginAttempt.email == email,
            LoginAttempt.success == False,  # noqa: E712
            LoginAttempt.attempted_at >= window_start,
        )
        return (await self._db.execute(stmt)).scalar_one()

    async def is_rate_limited(self, email: str) -> bool:
        count = await self.count_recent_failures(email)
        return count >= LOGIN_RATE_LIMIT_MAX_ATTEMPTS

    async def record_attempt(self, email: str, success: bool) -> None:
        attempt = LoginAttempt(email=email, success=success)
        self._db.add(attempt)
        await self._db.flush()
