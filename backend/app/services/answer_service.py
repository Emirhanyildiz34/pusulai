"""Answer submission service — core quiz/test workflow."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import AnswerResult
from app.core.exceptions import NotFoundError
from app.models.activity import UserAnswer
from app.models.user import User
from app.repositories.answer_repo import AnswerRepository
from app.repositories.question_repo import QuestionRepository
from app.repositories.usage_repo import UsageRepository
from app.schemas.answer import AnswerSubmitResponse
from app.services.entitlement_service import EntitlementService
from app.services.gamification_service import GamificationService


class AnswerService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._question_repo = QuestionRepository(db)
        self._answer_repo = AnswerRepository(db)
        self._usage_repo = UsageRepository(db)
        self._entitlement = EntitlementService(db)
        self._gamification = GamificationService()

    async def submit_answer(
        self,
        user: User,
        question_id: int,
        selected_option: str | None,
        response_ms: int | None = None,
        exam_id: int | None = None,
    ) -> AnswerSubmitResponse:
        question = await self._question_repo.get_by_id(question_id)
        if question is None or not question.is_active:
            raise NotFoundError("Soru")

        # Determine result
        selected = (selected_option or "").strip().upper() or None
        if selected is None:
            result = AnswerResult.SKIPPED
        elif selected == question.correct_option.upper():
            result = AnswerResult.CORRECT
        else:
            result = AnswerResult.WRONG

        # Get max ID for user_answers manually due to SQLite schema
        from sqlalchemy import select, func
        max_id_res = await self._db.execute(select(func.max(UserAnswer.id)))
        max_id = max_id_res.scalar() or 0

        # Save answer
        answer = UserAnswer(
            id=max_id + 1,
            user_id=user.id,
            question_id=question.id,
            selected_option=selected,
            result=result,
            response_ms=response_ms,
            exam_id=exam_id,
        )
        await self._answer_repo.create(answer)

        # Award XP & update streak
        xp = self._gamification.calculate_xp(result.value)
        self._gamification.award_xp(user, xp)
        self._gamification.update_streak(user)

        # Track usage
        await self._usage_repo.increment_questions(user.id, 1)

        # Check solution visibility
        can_view = self._entitlement.can_view_solution(user)

        await self._db.commit()

        return AnswerSubmitResponse(
            result=result.value,
            correct_option=question.correct_option,
            gained_xp=xp,
            user_xp=user.xp,
            user_level=user.level,
            streak_days=user.streak_days,
            can_view_solution=can_view,
            solution_text=question.solution_text if can_view else None,
        )

    async def submit_batch(self, user: User, payload) -> None:
        from app.core.constants import AnswerResult
        from app.schemas.answer import BatchAnswerResponse
        
        correct_count = 0
        wrong_count = 0
        blank_count = 0
        total_xp = 0

        from sqlalchemy import select, func
        max_id_res = await self._db.execute(select(func.max(UserAnswer.id)))
        current_max_id = max_id_res.scalar() or 0

        for ans in payload.answers:
            question = await self._question_repo.get_by_id(ans.question_id)
            if not question:
                continue

            selected = (ans.selected_option or "").strip().upper() or None
            if selected is None:
                result = AnswerResult.SKIPPED
                blank_count += 1
            elif selected == question.correct_option.upper():
                result = AnswerResult.CORRECT
                correct_count += 1
            else:
                result = AnswerResult.WRONG
                wrong_count += 1

            current_max_id += 1
            # Save answer
            user_answer = UserAnswer(
                id=current_max_id,
                user_id=user.id,
                question_id=question.id,
                selected_option=selected,
                result=result,
                response_ms=ans.response_ms,
                exam_id=payload.exam_id,
            )
            await self._answer_repo.create(user_answer)

            # Calculate XP
            xp = self._gamification.calculate_xp(result.value)
            total_xp += xp

        # Award XP & update streak
        self._gamification.award_xp(user, total_xp)
        self._gamification.update_streak(user)

        # Track usage
        await self._usage_repo.increment_questions(user.id, len(payload.answers))

        await self._db.commit()

        net = GamificationService.calculate_net(correct_count, wrong_count)

        return BatchAnswerResponse(
            correct_count=correct_count,
            wrong_count=wrong_count,
            blank_count=blank_count,
            net=net,
            gained_xp=total_xp,
            user_xp=user.xp,
            user_level=user.level,
        )
