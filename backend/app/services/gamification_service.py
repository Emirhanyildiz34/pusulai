"""Gamification service — XP, level, streak management."""

from datetime import date

from app.core.constants import XP_CORRECT_ANSWER, XP_PER_LEVEL, XP_SKIPPED_ANSWER, XP_WRONG_ANSWER
from app.core.formatting import tr_today
from app.models.user import User


class GamificationService:
    """Stateless gamification calculations. Operates on User model directly."""

    @staticmethod
    def calculate_xp(result: str) -> int:
        if result == "CORRECT":
            return XP_CORRECT_ANSWER
        elif result == "WRONG":
            return XP_WRONG_ANSWER
        return XP_SKIPPED_ANSWER

    @staticmethod
    def xp_to_level(xp: int) -> int:
        return max(1, xp // XP_PER_LEVEL + 1)

    @staticmethod
    def award_xp(user: User, xp: int) -> int:
        """Add XP and update level. Returns awarded XP."""
        user.xp += xp
        user.level = GamificationService.xp_to_level(user.xp)
        return xp

    @staticmethod
    def update_streak(user: User) -> None:
        """Update streak based on today's activity."""
        today = tr_today()

        if user.streak_last_date is None:
            user.streak_days = 1
            user.streak_last_date = today
            return

        delta = (today - user.streak_last_date).days

        if delta == 0:
            return  # Already counted today

        if delta == 1:
            user.streak_days += 1
            user.streak_last_date = today
            return

        # Missed days
        if delta > 1:
            if user.streak_freeze_tokens > 0:
                user.streak_freeze_tokens -= 1
                # Keep streak alive
            else:
                user.streak_days = 1  # Reset
            user.streak_last_date = today

    @staticmethod
    def calculate_net(correct: int, wrong: int) -> float:
        """YKS net formula: correct - wrong/4"""
        return round(correct - (wrong / 4.0), 2)

    @staticmethod
    def calculate_success_rate(net: float, total: int) -> float:
        if total <= 0:
            return 0.0
        bounded = max(net, 0.0)
        return round((bounded / total) * 100.0, 2)

    @staticmethod
    def performance_band(success_rate: float) -> str:
        if success_rate < 40:
            return "critical"
        if success_rate < 60:
            return "developing"
        if success_rate < 80:
            return "good"
        return "strong"
