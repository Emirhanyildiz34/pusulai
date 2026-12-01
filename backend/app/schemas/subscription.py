"""Subscription schemas."""

from pydantic import BaseModel


class PlanInfo(BaseModel):
    tier: str
    name: str
    features: list[str]
    daily_test_limit: int | None
    has_ai_analysis: bool
    can_join_nationwide: bool


class SubscriptionStatusResponse(BaseModel):
    current_tier: str
    expires_at: str | None
    daily_test_limit: int | None
    used_today: int


class UpgradeRequest(BaseModel):
    tier: str
