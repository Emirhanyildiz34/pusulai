"""Daily challenge models."""

from datetime import date, datetime, timezone
import uuid

from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

class DailyChallenge(Base):
    __tablename__ = "daily_challenges"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True, autoincrement=True)
    target_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    grade_level: Mapped[int] = mapped_column(Integer, nullable=False)
    question_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("questions.id"), nullable=False)

    # Relationships
    question = relationship("Question")
    leaderboard = relationship("ChallengeLeaderboard", back_populates="challenge", cascade="all, delete-orphan")


class ChallengeLeaderboard(Base):
    __tablename__ = "challenge_leaderboards"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True, autoincrement=True)
    challenge_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("daily_challenges.id"), nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    
    # Anti-cheat mechanism: when user fetches the challenge, we create a record with started_at
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    
    # If completed
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    time_taken_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score: Mapped[int] = mapped_column(Integer, default=0)
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # If the user abandons/refreshes, the status can be marked as failed
    status: Mapped[str] = mapped_column(String(20), default="STARTED") # STARTED, COMPLETED, FAILED

    challenge = relationship("DailyChallenge", back_populates="leaderboard")
    user = relationship("User")
