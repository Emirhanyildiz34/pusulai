"""UserAnswer repository."""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Sequence

from sqlalchemy import case, exists, func, select
from sqlalchemy.orm import aliased
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import AnswerResult
from app.models.activity import UserAnswer
from app.models.content import Subject, Topic
from app.models.question import Question
from app.repositories.base import BaseRepository


class AnswerRepository(BaseRepository[UserAnswer]):
    def __init__(self, db: AsyncSession):
        super().__init__(UserAnswer, db)

    async def get_user_answers_for_exam(self, user_id: uuid.UUID, exam_id: int) -> Sequence[UserAnswer]:
        stmt = select(UserAnswer).where(
            UserAnswer.user_id == user_id,
            UserAnswer.exam_id == exam_id,
        )
        return (await self._db.execute(stmt)).scalars().all()

    async def get_subject_stats(self, user_id: uuid.UUID) -> list[dict[str, Any]]:
        """Aggregate correct/wrong/blank per subject for analytics."""
        stmt = (
            select(
                Subject.id.label("subject_id"),
                Subject.code.label("subject_code"),
                Subject.name.label("subject_name"),
                func.count(UserAnswer.id).label("total_questions"),
                func.sum(case((UserAnswer.result == AnswerResult.CORRECT, 1), else_=0)).label("correct_count"),
                func.sum(case((UserAnswer.result == AnswerResult.WRONG, 1), else_=0)).label("wrong_count"),
                func.sum(case((UserAnswer.result == AnswerResult.SKIPPED, 1), else_=0)).label("blank_count"),
            )
            .join(Question, Question.id == UserAnswer.question_id)
            .join(Topic, Topic.id == Question.topic_id)
            .join(Subject, Subject.id == Topic.subject_id)
            .where(UserAnswer.user_id == user_id)
            .group_by(Subject.id, Subject.code, Subject.name)
            .order_by(Subject.name.asc())
        )
        rows = (await self._db.execute(stmt)).mappings().all()
        return [dict(r) for r in rows]

    async def get_weak_topics(self, user_id: uuid.UUID, *, days: int = 30, min_answers: int = 1, limit: int = 10) -> list[dict[str, Any]]:
        """Find topics where user performs worst in the last N days."""
        since = datetime.now(timezone.utc) - timedelta(days=days)
        total_expr = func.count(UserAnswer.id)
        correct_expr = func.sum(case((UserAnswer.result == AnswerResult.CORRECT, 1), else_=0))
        wrong_expr = func.sum(case((UserAnswer.result == AnswerResult.WRONG, 1), else_=0))

        stmt = (
            select(
                Topic.id.label("topic_id"),
                Topic.name.label("topic_name"),
                Subject.name.label("subject_name"),
                total_expr.label("total"),
                correct_expr.label("correct"),
                wrong_expr.label("wrong"),
            )
            .join(Question, Question.id == UserAnswer.question_id)
            .join(Topic, Topic.id == Question.topic_id)
            .join(Subject, Subject.id == Topic.subject_id)
            .where(
                UserAnswer.user_id == user_id,
                UserAnswer.answered_at >= since,
            )
            .group_by(Topic.id, Topic.name, Subject.name)
            .having(total_expr >= min_answers, wrong_expr > 0)
        )
        rows = (await self._db.execute(stmt)).mappings().all()
        items = []
        for r in rows:
            total = int(r["total"] or 0)
            correct = int(r["correct"] or 0)
            wrong = int(r["wrong"] or 0)
            rate = round(100.0 * correct / total, 2) if total > 0 else 0.0
            items.append({
                "topic_id": r["topic_id"],
                "topic_name": r["topic_name"],
                "subject_name": r["subject_name"],
                "total": total,
                "correct": correct,
                "wrong": wrong,
                "success_rate": rate,
            })
        items.sort(key=lambda x: (x["success_rate"], -x["wrong"]))
        return items[:limit]

    async def get_mistakes(self, user_id: uuid.UUID, limit: int = 50) -> list[dict[str, Any]]:
        """Fetch the most recent mistakes (wrong answers not yet answered correctly)."""
        ua2 = aliased(UserAnswer)
        solved_correctly = exists(
            select(1).where(
                ua2.question_id == UserAnswer.question_id,
                ua2.user_id == user_id,
                ua2.result == AnswerResult.CORRECT,
            )
        )
        stmt = (
            select(
                UserAnswer.id.label("answer_id"),
                UserAnswer.answered_at.label("answered_at"),
                UserAnswer.selected_option.label("selected_option"),
                Question.id.label("question_id"),
                Question.stem.label("stem"),
                Question.image_url.label("image_url"),
                Question.option_a.label("option_a"),
                Question.option_b.label("option_b"),
                Question.option_c.label("option_c"),
                Question.option_d.label("option_d"),
                Question.option_e.label("option_e"),
                Question.correct_option.label("correct_option"),
                Topic.name.label("topic_name"),
                Subject.name.label("subject_name"),
                Subject.code.label("subject_code"),
                Subject.color_hex.label("subject_color"),
            )
            .join(Question, Question.id == UserAnswer.question_id)
            .join(Topic, Topic.id == Question.topic_id)
            .join(Subject, Subject.id == Topic.subject_id)
            .where(
                UserAnswer.user_id == user_id,
                UserAnswer.result == AnswerResult.WRONG,
                ~solved_correctly,
            )
            .order_by(UserAnswer.answered_at.desc())
            .limit(limit * 3)
        )
        rows = (await self._db.execute(stmt)).mappings().all()
        seen_qids: set[int] = set()
        results: list[dict[str, Any]] = []
        for r in rows:
            qid = r["question_id"]
            if qid in seen_qids:
                continue
            seen_qids.add(qid)
            results.append(dict(r))
            if len(results) >= limit:
                break
        return results
