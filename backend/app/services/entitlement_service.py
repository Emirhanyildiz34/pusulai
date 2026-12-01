"""Entitlement service — enforces subscription tier limits."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import TIER_LIMITS, SubscriptionTier, TierLimits
from app.core.exceptions import ForbiddenError, SubscriptionRequiredError, TestLimitExceededError
from app.models.user import User
from app.repositories.usage_repo import UsageRepository


class EntitlementService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._usage_repo = UsageRepository(db)

    @staticmethod
    def get_tier(user: User) -> SubscriptionTier:
        return SubscriptionTier(user.subscription.value if hasattr(user.subscription, "value") else str(user.subscription))

    @staticmethod
    def get_limits(user: User) -> TierLimits:
        tier = EntitlementService.get_tier(user)
        return TIER_LIMITS[tier]

    async def enforce_test_limit(self, user: User) -> None:
        limits = self.get_limits(user)
        if limits.daily_test_limit is None:
            return

        usage = await self._usage_repo.get_today(user.id)
        used = usage.solved_tests_count if usage else 0
        if used >= limits.daily_test_limit:
            raise TestLimitExceededError(limits.daily_test_limit, self.get_tier(user).value)

    def enforce_nationwide(self, user: User) -> None:
        limits = self.get_limits(user)
        if not limits.can_join_nationwide:
            raise SubscriptionRequiredError("PLUS", self.get_tier(user).value)

    def enforce_ai_analysis(self, user: User) -> None:
        limits = self.get_limits(user)
        if not limits.has_ai_analysis:
            raise SubscriptionRequiredError("PRO", self.get_tier(user).value)

    def can_view_solution(self, user: User) -> bool:
        return self.get_limits(user).can_view_solution
