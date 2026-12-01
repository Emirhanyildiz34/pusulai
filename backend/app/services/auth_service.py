"""Authentication service — register, login, refresh, logout.

All business logic is here; routes are thin controllers.
"""

import asyncio
import hashlib
from datetime import datetime, timedelta, timezone

from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.constants import SubscriptionTier
from app.core.exceptions import ConflictError, RateLimitError, UnauthorizedError
from app.core.security import create_access_token, create_refresh_token, decode_token, hash_password, verify_password
from app.models.user import User, UserSession
from app.repositories.user_repo import LoginAttemptRepository, UserRepository, UserSessionRepository, UserProfileRepository
from app.schemas.auth import MeResponse, TokenResponse


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._user_repo = UserRepository(db)
        self._session_repo = UserSessionRepository(db)
        self._attempt_repo = LoginAttemptRepository(db)
        self._profile_repo = UserProfileRepository(db)

    async def register(self, email: str, password: str, full_name: str | None = None, grade_level: str | None = None) -> TokenResponse:
        if await self._user_repo.email_exists(email):
            raise ConflictError("Bu e-posta adresi zaten kullanılıyor")

        pw_hash = await asyncio.to_thread(hash_password, password)
        user = User(
            email=email,
            full_name=full_name,
            password_hash=pw_hash,
            subscription=SubscriptionTier.BASIC,
        )
        await self._user_repo.create(user)
        
        # Create user profile
        from app.models.user import UserProfile
        from app.repositories.user_repo import UserProfileRepository
        profile = UserProfile(
            user_id=user.id,
            grade_level=grade_level,
            onboarding_completed=False,
        )
        profile_repo = UserProfileRepository(self._db)
        await profile_repo.create(profile)

        tokens = await self._create_session(user)
        await self._db.commit()
        return tokens

    async def login(self, email: str, password: str) -> TokenResponse:
        if await self._attempt_repo.is_rate_limited(email):
            raise RateLimitError()

        user = await self._user_repo.get_by_email(email)
        is_valid = user is not None and await asyncio.to_thread(verify_password, password, user.password_hash)
        if not is_valid:
            await self._attempt_repo.record_attempt(email, success=False)
            await self._db.commit()
            raise UnauthorizedError("E-posta veya şifre hatalı")

        await self._attempt_repo.record_attempt(email, success=True)
        tokens = await self._create_session(user)
        await self._db.commit()
        return tokens

    async def refresh(self, refresh_token: str) -> TokenResponse:
        try:
            claims = decode_token(refresh_token)
            if claims.get("type") != "refresh":
                raise UnauthorizedError("Geçersiz token tipi")
            sub = claims.get("sub")
            if not sub:
                raise UnauthorizedError("Geçersiz token")
        except JWTError as exc:
            raise UnauthorizedError("Geçersiz refresh token") from exc

        token_hash = _hash_token(refresh_token)
        session = await self._session_repo.get_by_token_hash(token_hash)
        now = datetime.now(timezone.utc)
        expires_at = session.expires_at if (session and session.expires_at and session.expires_at.tzinfo) else (session.expires_at.replace(tzinfo=timezone.utc) if (session and session.expires_at) else None)
        if session is None or session.revoked or (expires_at and expires_at < now):
            raise UnauthorizedError("Oturum süresi dolmuş veya iptal edilmiş")

        import uuid
        try:
            sub_uuid = uuid.UUID(sub)
        except ValueError:
            raise UnauthorizedError("Geçersiz kullanıcı ID formatı")
            
        user = await self._user_repo.get_by_id(sub_uuid)
        if user is None:
            raise UnauthorizedError("Kullanıcı bulunamadı")

        await self._session_repo.revoke(session)
        tokens = await self._create_session(user)
        await self._db.commit()
        return tokens

    async def logout(self, refresh_token: str) -> None:
        token_hash = _hash_token(refresh_token)
        session = await self._session_repo.get_by_token_hash(token_hash)
        if session:
            await self._session_repo.revoke(session)
            await self._db.commit()

    async def get_me(self, user: User) -> MeResponse:
        profile = await self._profile_repo.get_by_user_id(user.id)
        return MeResponse(
            id=str(user.id),
            email=user.email,
            full_name=user.full_name,
            subscription=user.subscription.value,
            xp=user.xp,
            level=user.level,
            streak_days=user.streak_days,
            grade_level=profile.grade_level if profile else None,
        )

    # ── Private ───────────────────────────────────────────

    async def _create_session(self, user: User) -> TokenResponse:
        access_token = create_access_token(str(user.id))
        refresh_token = create_refresh_token(str(user.id))

        session = UserSession(
            user_id=user.id,
            refresh_token_hash=_hash_token(refresh_token),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_days),
            revoked=False,
        )
        await self._session_repo.create(session)

        return TokenResponse(access_token=access_token, refresh_token=refresh_token)
