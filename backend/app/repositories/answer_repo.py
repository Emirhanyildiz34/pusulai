"""UserAnswer repository."""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Sequence

from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import UserAnswer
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
        sql = text("""
            SELECT
                s.id AS subject_id,
                s.code AS subject_code,
                s.name AS subject_name,
                COUNT(ua.id) AS total_questions,
                SUM(CASE WHEN ua.result = 'CORRECT' THEN 1 ELSE 0 END) AS correct_count,
                SUM(CASE WHEN ua.result = 'WRONG' THEN 1 ELSE 0 END) AS wrong_count,
                SUM(CASE WHEN ua.result = 'SKIPPED' THEN 1 ELSE 0 END) AS blank_count
            FROM user_answers ua
            JOIN questions q ON q.id = ua.question_id
            JOIN topics t ON t.id = q.topic_id
            JOIN subjects s ON s.id = t.subject_id
            WHERE ua.user_id = :user_id
            GROUP BY s.id, s.code, s.name
            ORDER BY s.name ASC
        """)
        rows = (await self._db.execute(sql, {"user_id": user_id.hex})).mappings().all()
        return [dict(r) for r in rows]

    async def get_weak_topics(self, user_id: uuid.UUID, *, days: int = 30, min_answers: int = 5, limit: int = 10) -> list[dict[str, Any]]:
        """Find topics where user performs worst in the last N days."""
        sql = text("""
            SELECT
                t.id AS topic_id,
                t.name AS topic_name,
                s.name AS subject_name,
                COUNT(*) AS total,
                SUM(CASE WHEN ua.result = 'CORRECT' THEN 1 ELSE 0 END) AS correct,
                SUM(CASE WHEN ua.result = 'WRONG' THEN 1 ELSE 0 END) AS wrong,
                ROUND(100.0 * SUM(CASE WHEN ua.result = 'CORRECT' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 2) AS success_rate
            FROM user_answers ua
            JOIN questions q ON q.id = ua.question_id
            JOIN topics t ON t.id = q.topic_id
            JOIN subjects s ON s.id = t.subject_id
            WHERE ua.user_id = :user_id
              AND ua.answered_at >= datetime('now', '-' || :days || ' days')
            GROUP BY t.id, t.name, s.name
            HAVING COUNT(*) >= :min_answers
            ORDER BY success_rate ASC, wrong DESC
            LIMIT :limit
        """)
        rows = (await self._db.execute(sql, {
            "user_id": user_id.hex,
            "days": days,
            "min_answers": min_answers,
            "limit": limit,
        })).mappings().all()
        return [dict(r) for r in rows]

    async def get_mistakes(self, user_id: uuid.UUID, limit: int = 50) -> list[dict[str, Any]]:
        """Fetch the most recent mistakes (wrong answers) for the user."""
        sql = text("""
            SELECT
                ua.id AS answer_id,
                MAX(ua.answered_at) AS answered_at,
                ua.selected_option,
                q.id AS question_id,
                q.stem,
                q.image_url,
                q.option_a,
                q.option_b,
                q.option_c,
                q.option_d,
                q.option_e,
                q.correct_option,
                t.name AS topic_name,
                s.name AS subject_name,
                s.code AS subject_code,
                s.color_hex AS subject_color
            FROM user_answers ua
            JOIN questions q ON q.id = ua.question_id
            JOIN topics t ON t.id = q.topic_id
            JOIN subjects s ON s.id = t.subject_id
            WHERE ua.user_id = :user_id
              AND ua.result = 'WRONG'
              AND NOT EXISTS (
                  SELECT 1 FROM user_answers ua2
                  WHERE ua2.question_id = ua.question_id
                    AND ua2.user_id = :user_id
                    AND ua2.result = 'CORRECT'
              )
            GROUP BY q.id
            ORDER BY answered_at DESC
            LIMIT :limit
        """)
        rows = (await self._db.execute(sql, {
            "user_id": user_id.hex,
            "limit": limit
        })).mappings().all()
        return [dict(r) for r in rows]
