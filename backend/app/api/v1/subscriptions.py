"""Subscription API routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.constants import TIER_LIMITS, SubscriptionTier
from app.db import get_db
from app.models import User
from app.repositories.usage_repo import UsageRepository
from app.schemas.subscription import PlanInfo, SubscriptionStatusResponse, UpgradeRequest
from app.services.entitlement_service import EntitlementService

router = APIRouter(prefix="/subscription", tags=["subscription"])

# Static plan definitions
PLAN_FEATURES = {
    SubscriptionTier.BASIC: [
        "Soru çöz + notlar",
        "Günlük 1 hap bilgi",
        "Günlük 2 test",
    ],
    SubscriptionTier.PLUS: [
        "Sınırsız hap bilgi",
        "Günlük 10 test",
        "Çözüm metni görme",
        "Türkiye geneli deneme",
        "Aylık 2 streak freeze",
    ],
    SubscriptionTier.PRO: [
        "Tüm PLUS özellikleri",
        "Sınırsız test",
        "Yapay zeka analiz raporu",
        "Detaylı zayıf konu tespiti",
        "Kişisel çalışma planı",
        "Sınırsız streak freeze",
    ],
}


@router.get("/plans", response_model=list[PlanInfo])
async def list_plans():
    plans = []
    for tier in SubscriptionTier:
        limits = TIER_LIMITS[tier]
        plans.append(PlanInfo(
            tier=tier.value,
            name=tier.value.title(),
            features=PLAN_FEATURES[tier],
            daily_test_limit=limits.daily_test_limit,
            has_ai_analysis=limits.has_ai_analysis,
            can_join_nationwide=limits.can_join_nationwide,
        ))
    return plans


@router.get("/status", response_model=SubscriptionStatusResponse)
async def subscription_status(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    limits = EntitlementService.get_limits(user)
    usage_repo = UsageRepository(db)
    usage = await usage_repo.get_today(user.id)

    return SubscriptionStatusResponse(
        current_tier=user.subscription.value,
        expires_at=str(user.subscription_expires_at) if user.subscription_expires_at else None,
        daily_test_limit=limits.daily_test_limit,
        used_today=usage.solved_tests_count if usage else 0,
    )


@router.post("/upgrade", response_model=SubscriptionStatusResponse)
async def upgrade_subscription(
    payload: UpgradeRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    from datetime import datetime, timedelta, timezone
    from app.core.exceptions import AppError
    
    try:
        new_tier = SubscriptionTier(payload.tier.upper())
    except ValueError:
        raise AppError("Geçersiz üyelik paketi", code="VALIDATION_ERROR", status_code=400)

    user.subscription = new_tier
    user.subscription_expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    
    await db.commit()
    await db.refresh(user)

    limits = EntitlementService.get_limits(user)
    usage_repo = UsageRepository(db)
    usage = await usage_repo.get_today(user.id)

    return SubscriptionStatusResponse(
        current_tier=user.subscription.value,
        expires_at=str(user.subscription_expires_at) if user.subscription_expires_at else None,
        daily_test_limit=limits.daily_test_limit,
        used_today=usage.solved_tests_count if usage else 0,
    )
