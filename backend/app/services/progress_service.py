"""Progress & Analytics service."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.repositories.answer_repo import AnswerRepository
from app.repositories.usage_repo import UsageRepository
from app.schemas.progress import ProgressSummaryResponse, SubjectSuccessStats, SuccessRateResponse
from app.services.gamification_service import GamificationService


class ProgressService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._answer_repo = AnswerRepository(db)
        self._usage_repo = UsageRepository(db)

    async def get_summary(self, user: User) -> ProgressSummaryResponse:
        usage = await self._usage_repo.get_today(user.id)
        weak = await self._answer_repo.get_weak_topics(user.id, limit=5)

        return ProgressSummaryResponse(
            xp=user.xp,
            level=user.level,
            streak_days=user.streak_days,
            tier=user.subscription.value,
            solved_tests_today=usage.solved_tests_count if usage else 0,
            solved_questions_today=usage.solved_questions_count if usage else 0,
            notes_read_today=usage.notes_read_count if usage else 0,
            weak_topics=weak,
        )


class AnalyticsService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._answer_repo = AnswerRepository(db)

    async def get_success_rates(self, user: User) -> SuccessRateResponse:
        rows = await self._answer_repo.get_subject_stats(user.id)

        subjects: list[SubjectSuccessStats] = []
        weak: list[dict] = []

        for row in rows:
            net = GamificationService.calculate_net(row["correct_count"], row["wrong_count"])
            rate = GamificationService.calculate_success_rate(net, row["total_questions"])
            band = GamificationService.performance_band(rate)

            subjects.append(SubjectSuccessStats(
                subject_id=row["subject_id"],
                subject_code=row["subject_code"],
                subject_name=row["subject_name"],
                total_questions=row["total_questions"],
                correct_count=row["correct_count"],
                wrong_count=row["wrong_count"],
                blank_count=row["blank_count"],
                net=net,
                success_rate=rate,
                performance_band=band,
            ))

            if rate < 60:
                weak.append({
                    "subject_name": row["subject_name"],
                    "success_rate": rate,
                    "net": net,
                    "priority": "high" if rate < 40 else "medium",
                })

        weak.sort(key=lambda x: x["success_rate"])

        if not subjects:
            summary = "Henüz çözülen soru verisi yok."
        elif not weak:
            summary = "Genel performans dengeli, kritik zayıf ders görünmüyor."
        else:
            top = ", ".join(w["subject_name"] for w in weak[:3])
            summary = f"Öncelikli geliştirilmesi gereken dersler: {top}."

        return SuccessRateResponse(
            user_id=str(user.id),
            subjects=subjects,
            weak_subjects=weak,
            summary=summary,
        )
