"""Application-wide constants: enums, tier limits, gamification rules."""

import enum
from dataclasses import dataclass


# ──────────────────────────── Enums ────────────────────────────

class SubscriptionTier(str, enum.Enum):
    BASIC = "BASIC"
    PLUS = "PLUS"
    PRO = "PRO"


class QuestionDifficulty(str, enum.Enum):
    EASY = "EASY"
    MEDIUM = "MEDIUM"
    HARD = "HARD"


class AnswerResult(str, enum.Enum):
    CORRECT = "CORRECT"
    WRONG = "WRONG"
    SKIPPED = "SKIPPED"


class ExamType(str, enum.Enum):
    TOPIC_TEST = "TOPIC_TEST"
    MOCK_EXAM = "MOCK_EXAM"
    DAILY_QUIZ = "DAILY_QUIZ"
    NATIONWIDE = "NATIONWIDE"


# ──────────────────────────── Tier Limits ────────────────────────────

@dataclass(frozen=True)
class TierLimits:
    daily_test_limit: int | None       # None = sınırsız
    daily_bite_limit: int | None       # Günlük hap bilgi limiti
    can_view_solution: bool            # Çözüm metnini görebilir mi
    can_join_nationwide: bool           # Türkiye geneli denemeye katılabilir mi
    has_ai_analysis: bool              # AI analiz raporu alabilir mi
    streak_freeze_monthly: int | None  # Aylık freeze token (None = sınırsız)


TIER_LIMITS: dict[SubscriptionTier, TierLimits] = {
    SubscriptionTier.BASIC: TierLimits(
        daily_test_limit=None,       # Şimdilik ücretsiz & sınırsız
        daily_bite_limit=None,       # Sınırsız
        can_view_solution=True,      # Çözüm metni açık
        can_join_nationwide=True,    # Türkiye geneli deneme açık
        has_ai_analysis=True,        # AI analiz raporu açık
        streak_freeze_monthly=None,  # Sınırsız
    ),
    SubscriptionTier.PLUS: TierLimits(
        daily_test_limit=None,
        daily_bite_limit=None,
        can_view_solution=True,
        can_join_nationwide=True,
        has_ai_analysis=True,
        streak_freeze_monthly=None,
    ),
    SubscriptionTier.PRO: TierLimits(
        daily_test_limit=None,
        daily_bite_limit=None,
        can_view_solution=True,
        can_join_nationwide=True,
        has_ai_analysis=True,
        streak_freeze_monthly=None,
    ),
}


# ──────────────────────────── Gamification ────────────────────────────

XP_CORRECT_ANSWER = 10
XP_WRONG_ANSWER = 2
XP_SKIPPED_ANSWER = 0
XP_PER_LEVEL = 100
XP_STREAK_BONUS_MULTIPLIER = 0.1  # streak_days * 10% bonus

LOGIN_RATE_LIMIT_WINDOW_MINUTES = 15
LOGIN_RATE_LIMIT_MAX_ATTEMPTS = 10
