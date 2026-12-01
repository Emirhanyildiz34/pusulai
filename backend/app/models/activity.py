"""User activity tracking ORM models."""

import uuid
from datetime import date, datetime

from sqlalchemy import BigInteger, Boolean, CheckConstraint, Date, DateTime, Enum, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.constants import AnswerResult
from app.db.base import Base


class UserAnswer(Base):
    __tablename__ = "user_answers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True)
    selected_option: Mapped[str | None] = mapped_column(String(1))  # A, B, C, D, E or None (skipped)
    result: Mapped[AnswerResult] = mapped_column(Enum(AnswerResult, name="answer_result"), nullable=False)
    response_ms: Mapped[int | None] = mapped_column(Integer)  # Response time in milliseconds
    exam_id: Mapped[int | None] = mapped_column(ForeignKey("exams.id", ondelete="SET NULL"))
    answered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class UserDailyUsage(Base):
    __tablename__ = "user_daily_usage"
    __table_args__ = (
        CheckConstraint("solved_tests_count >= 0", name="ck_usage_tests_non_negative"),
        CheckConstraint("solved_questions_count >= 0", name="ck_usage_questions_non_negative"),
        CheckConstraint("notes_read_count >= 0", name="ck_usage_notes_non_negative"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    usage_date: Mapped[date] = mapped_column(Date, primary_key=True)
    solved_tests_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    solved_questions_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    notes_read_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class AIQuestionSolution(Base):
    __tablename__ = "ai_question_solutions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    question_image_url: Mapped[str | None] = mapped_column(String, nullable=True)
    question_text: Mapped[str | None] = mapped_column(String, nullable=True)
    solution_text: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
