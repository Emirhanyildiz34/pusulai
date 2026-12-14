"""Exam service — exam listing, start, finish, leaderboard."""

import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, NotFoundError
from app.core.formatting import mask_full_name
from app.models.exam import ExamParticipation
from app.models.user import User
from app.repositories.exam_repo import ExamParticipationRepository, ExamRepository
from app.repositories.user_repo import UserRepository
from app.schemas.exam import ExamDetailResponse, ExamFinishRequest, ExamListItem, ExamResultResponse, ExamStartResponse, LeaderboardItem
from app.services.entitlement_service import EntitlementService
from app.services.gamification_service import GamificationService


class ExamService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._exam_repo = ExamRepository(db)
        self._participation_repo = ExamParticipationRepository(db)
        self._user_repo = UserRepository(db)
        self._entitlement = EntitlementService(db)

    async def list_exams(self, user: User, exam_type: str | None = None) -> list[ExamListItem]:
        from app.core.constants import ExamType, SubscriptionTier
        is_pro = EntitlementService.get_tier(user) in (SubscriptionTier.PLUS, SubscriptionTier.PRO)
        et = ExamType(exam_type) if exam_type else None
        exams = await self._exam_repo.get_available(include_pro=is_pro, exam_type=et)

        result = []
        for e in exams:
            count = await self._exam_repo.get_question_count(e.id)
            result.append(ExamListItem(
                id=e.id,
                title=e.title,
                exam_type=e.exam_type.value,
                subject_id=e.subject_id,
                is_pro_only=e.is_pro_only,
                is_nationwide=e.is_nationwide,
                question_count=count,
                duration_minutes=e.duration_minutes,
            ))
        return result

    async def get_exam(self, exam_id: int, user: User) -> ExamDetailResponse:
        exam = await self._exam_repo.get_by_id(exam_id)
        if not exam:
            raise NotFoundError("Sınav")

        if exam.is_nationwide:
            self._entitlement.enforce_nationwide(user)

        qids = await self._exam_repo.get_question_ids(exam_id)
        return ExamDetailResponse(
            id=exam.id,
            title=exam.title,
            exam_type=exam.exam_type.value,
            question_ids=qids,
            duration_minutes=exam.duration_minutes,
            is_nationwide=exam.is_nationwide,
        )

    async def start_exam(self, exam_id: int, user: User) -> ExamStartResponse:
        exam = await self._exam_repo.get_by_id(exam_id)
        if not exam:
            raise NotFoundError("Sınav")

        if exam.is_nationwide:
            self._entitlement.enforce_nationwide(user)

        # Check for existing participation
        existing = await self._participation_repo.get_user_participation(user.id, exam_id)
        if existing and existing.finished_at:
            raise ForbiddenError("Bu sınava zaten katıldınız")

        if existing and not existing.finished_at:
            # Resume existing participation
            qids = await self._exam_repo.get_question_ids(exam_id)
            return ExamStartResponse(
                participation_id=existing.id,
                exam_id=exam_id,
                question_ids=qids,
                duration_minutes=exam.duration_minutes,
            )

        # Enforce test limit for non-nationwide exams
        if not exam.is_nationwide:
            await self._entitlement.enforce_test_limit(user)

        participation = ExamParticipation(
            user_id=user.id,
            exam_id=exam_id,
        )
        await self._participation_repo.create(participation)
        await self._db.commit()

        qids = await self._exam_repo.get_question_ids(exam_id)
        return ExamStartResponse(
            participation_id=participation.id,
            exam_id=exam_id,
            question_ids=qids,
            duration_minutes=exam.duration_minutes,
        )

    async def finish_exam(
        self,
        user: User,
        participation_id: int,
        correct_count: int,
        wrong_count: int,
        blank_count: int,
        duration_seconds: int,
    ) -> ExamResultResponse:
        participation = await self._participation_repo.get_by_id(participation_id)
        if not participation or participation.user_id != user.id:
            raise NotFoundError("Katılım")

        if participation.finished_at:
            raise ForbiddenError("Bu sınav zaten tamamlanmış")

        net = GamificationService.calculate_net(correct_count, wrong_count)

        participation.correct_count = correct_count
        participation.wrong_count = wrong_count
        participation.blank_count = blank_count
        participation.net = Decimal(str(net))
        participation.score = max(0, int(net * 10))
        participation.duration_seconds = duration_seconds
        participation.finished_at = datetime.now(timezone.utc)

        await self._db.commit()

        # Update user's current_net based on all completed exams
        from sqlalchemy import select, func
        from app.models.user import UserProfile
        
        avg_stmt = select(func.avg(ExamParticipation.net)).where(
            ExamParticipation.user_id == user.id,
            ExamParticipation.finished_at.is_not(None)
        )
        avg_val = (await self._db.execute(avg_stmt)).scalar()
        if avg_val is not None:
            prof_stmt = select(UserProfile).where(UserProfile.user_id == user.id)
            prof = (await self._db.execute(prof_stmt)).scalar_one_or_none()
            if prof:
                prof.current_net = Decimal(str(round(float(avg_val), 2)))
                await self._db.commit()

        total = await self._participation_repo.count_participants(participation.exam_id)

        return ExamResultResponse(
            correct_count=correct_count,
            wrong_count=wrong_count,
            blank_count=blank_count,
            net=net,
            score=participation.score,
            rank=participation.rank,
            total_participants=total,
        )

    async def get_leaderboard(self, exam_id: int, limit: int = 50) -> list[LeaderboardItem]:
        entries = await self._participation_repo.get_leaderboard(exam_id, limit=limit)
        result = []
        for i, entry in enumerate(entries, 1):
            user = await self._user_repo.get_by_id(entry.user_id)
            raw_name = user.full_name or user.email.split("@")[0] if user else "Bilinmeyen"
            name = mask_full_name(raw_name, fallback="Bilinmeyen")
            result.append(LeaderboardItem(
                rank=i,
                user_name=name,
                net=float(entry.net),
                duration_seconds=entry.duration_seconds,
            ))
        return result

    async def get_exam_questions(self, exam_id: int, user: User):
        from app.schemas.question import QuestionResponse
        from app.services.question_service import QuestionService
        from app.core.constants import SubscriptionTier

        exam = await self._exam_repo.get_by_id(exam_id)
        if not exam:
            raise NotFoundError("Sınav")

        # Check nationwide exam access limits
        if exam.is_nationwide:
            self._entitlement.enforce_nationwide(user)
        else:
            # For non-nationwide exams, check Pro subscription limit if it's pro-only
            if exam.is_pro_only:
                tier = EntitlementService.get_tier(user)
                if tier == SubscriptionTier.BASIC:
                    raise ForbiddenError("Bu sınav sadece PLUS/PRO üyelere özeldir.")

        # Check if participation is started
        participation = await self._participation_repo.get_user_participation(user.id, exam_id)
        if not participation:
            raise ForbiddenError("Bu sınava henüz başlamadınız. Önce sınavı başlatın.")

        qids = await self._exam_repo.get_question_ids(exam_id)
        q_svc = QuestionService(self._db)
        return await q_svc.get_questions_by_ids(qids)
