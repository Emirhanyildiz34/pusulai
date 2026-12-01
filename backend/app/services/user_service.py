"""User service layer."""

import json
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserProfile
from app.repositories.user_repo import UserProfileRepository
from app.schemas.user import UserProfileUpdate


class UserService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self.profile_repo = UserProfileRepository(db)

    async def get_profile(self, user: User) -> UserProfile:
        profile = await self.profile_repo.get_by_user_id(user.id)
        if not profile:
            profile = UserProfile(user_id=user.id)
            self._db.add(profile)
            await self._db.commit()
            await self._db.refresh(profile)
        return profile

    async def update_profile(self, user: User, data: UserProfileUpdate) -> UserProfile:
        profile = await self.get_profile(user)

        if data.grade_level is not None:
            profile.grade_level = data.grade_level
        if data.target_exam is not None:
            profile.target_exam = data.target_exam
        if data.selected_subjects is not None:
            profile.selected_subjects = json.dumps(data.selected_subjects)
        if data.target_university is not None:
            profile.target_university = data.target_university
        if data.target_department is not None:
            profile.target_department = data.target_department
        if data.target_net_tyt is not None:
            profile.target_net_tyt = data.target_net_tyt
        if data.target_net_ayt is not None:
            profile.target_net_ayt = data.target_net_ayt

        profile.onboarding_completed = True

        await self._db.commit()
        await self._db.refresh(profile)
        return profile
