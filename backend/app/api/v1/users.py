"""User API routes."""

import json
import uuid
from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_admin_user
from app.core.formatting import mask_full_name, tr_today
from app.db import get_db
from app.models.activity import UserAnswer
from app.models.user import User, UserProfile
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


# ──────────────────────────── Admin Endpoints ────────────────────────────

class AdminUserItem(BaseModel):
    id: str
    email: str
    full_name: str | None
    grade_level: str | None
    target_exam: str | None
    xp: int
    level: int
    streak_days: int
    subscription: str
    answered_count: int
    created_at: datetime


class AdminUsersResponse(BaseModel):
    total_users: int
    joined_today: int
    total_answers: int
    active_streaks: int
    users: List[AdminUserItem]


@router.get("/admin/list", response_model=AdminUsersResponse)
async def admin_list_users(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin_user),
):
    users = (
        await db.execute(select(User).order_by(desc(User.created_at)))
    ).scalars().all()

    profiles_rows = (await db.execute(select(UserProfile))).scalars().all()
    profiles = {p.user_id: p for p in profiles_rows}

    answer_counts_rows = (
        await db.execute(
            select(UserAnswer.user_id, func.count(UserAnswer.id)).group_by(UserAnswer.user_id)
        )
    ).all()
    answer_counts = {uid: int(cnt) for uid, cnt in answer_counts_rows}

    today = tr_today()
    items: list[AdminUserItem] = []
    joined_today = 0
    active_streaks = 0
    for u in users:
        p = profiles.get(u.id)
        created_tr_date = u.created_at.date() if u.created_at else None
        if u.created_at and u.created_at.tzinfo is not None:
            from app.core.formatting import TR_TZ
            created_tr_date = u.created_at.astimezone(TR_TZ).date()
        if created_tr_date == today:
            joined_today += 1
        if (u.streak_days or 0) > 0:
            active_streaks += 1
        items.append(
            AdminUserItem(
                id=str(u.id),
                email=u.email,
                full_name=u.full_name,
                grade_level=p.grade_level if p else None,
                target_exam=p.target_exam if p else None,
                xp=u.xp or 0,
                level=u.level or 1,
                streak_days=u.streak_days or 0,
                subscription=u.subscription.value if hasattr(u.subscription, "value") else str(u.subscription),
                answered_count=answer_counts.get(u.id, 0),
                created_at=u.created_at,
            )
        )

    return AdminUsersResponse(
        total_users=len(items),
        joined_today=joined_today,
        total_answers=sum(answer_counts.values()),
        active_streaks=active_streaks,
        users=items,
    )


@router.delete("/admin/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_user(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin_user),
):
    if user_id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kendi admin hesabınızı silemezsiniz.",
        )
    target = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Üye bulunamadı.")
    await db.delete(target)
    await db.commit()
