"""User API routes."""

import json
from typing import List
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.formatting import mask_full_name
from app.db import get_db
from app.models.user import User
from app.schemas.user import UserProfileResponse, UserProfileUpdate
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/profile", response_model=UserProfileResponse)
async def get_profile(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = UserService(db)
    profile = await svc.get_profile(user)
    
    selected_subjects = []
    if profile.selected_subjects:
        try:
            selected_subjects = json.loads(profile.selected_subjects)
        except json.JSONDecodeError:
            pass
            
    return UserProfileResponse(
        grade_level=profile.grade_level,
        target_exam=profile.target_exam,
        selected_subjects=selected_subjects,
        target_university=profile.target_university,
        target_department=profile.target_department,
        target_net_tyt=float(profile.target_net_tyt),
        target_net_ayt=float(profile.target_net_ayt),
        current_net=float(profile.current_net),
        onboarding_completed=profile.onboarding_completed
    )


@router.put("/profile", response_model=UserProfileResponse)
async def update_profile(
    payload: UserProfileUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    svc = UserService(db)
    profile = await svc.update_profile(user, payload)
    
    selected_subjects = []
    if profile.selected_subjects:
        try:
            selected_subjects = json.loads(profile.selected_subjects)
        except json.JSONDecodeError:
            pass

    return UserProfileResponse(
        grade_level=profile.grade_level,
        target_exam=profile.target_exam,
        selected_subjects=selected_subjects,
        target_university=profile.target_university,
        target_department=profile.target_department,
        target_net_tyt=float(profile.target_net_tyt),
        target_net_ayt=float(profile.target_net_ayt),
        current_net=float(profile.current_net),
        onboarding_completed=profile.onboarding_completed
    )


class GlobalLeaderboardEntry(BaseModel):
    rank: int
    full_name: str
    xp: int
    level: int

@router.get("/leaderboard", response_model=List[GlobalLeaderboardEntry])
async def get_global_leaderboard(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Fetch top 50 users by XP
    result = await db.execute(
        select(User)
        .order_by(desc(User.xp))
        .limit(50)
    )
    top_users = result.scalars().all()
    
    leaderboard = []
    for rank, u in enumerate(top_users, 1):
        leaderboard.append(GlobalLeaderboardEntry(
            rank=rank,
            full_name=mask_full_name(u.full_name, fallback="Öğrenci"),
            xp=u.xp,
            level=u.level
        ))
        
    return leaderboard
