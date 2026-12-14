"""Daily challenge API routes."""

from datetime import date, datetime, timedelta, timezone
import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.formatting import mask_full_name
from app.db import get_db
from app.models.user import User
from app.models.challenge import DailyChallenge, ChallengeLeaderboard
from app.schemas.question import QuestionResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/challenges", tags=["challenges"])

class ChallengeResponse(BaseModel):
    id: int
    target_date: date
    question: QuestionResponse
    status: str
    
class SubmitChallengeRequest(BaseModel):
    challenge_id: int
    selected_option: str
    time_taken_ms: int

class LeaderboardEntry(BaseModel):
    rank: int
    full_name: str
    score: int
    time_taken_ms: int
    is_correct: bool
    
class ChallengeResultResponse(BaseModel):
    is_correct: bool
    score_gained: int
    correct_option: str
    
# Turkey stays permanently on UTC+3 (no DST)
TR_TZ = timezone(timedelta(hours=3))


@router.get("/today", response_model=ChallengeResponse)
async def get_today_challenge(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user)
):
    today = datetime.now(TR_TZ).date()
    # Find today's challenge
    result = await db.execute(
        select(DailyChallenge)
        .options(selectinload(DailyChallenge.question))
        .where(DailyChallenge.target_date == today)
    )
    challenge = result.scalars().first()
    
    if not challenge:
        from sqlalchemy.sql.expression import func
        from app.models.question import Question
        used_q_subq = select(DailyChallenge.question_id)
        q_res = await db.execute(
            select(Question)
            .where(Question.is_active == True, ~Question.id.in_(used_q_subq))  # noqa: E712
            .order_by(func.random())
            .limit(1)
        )
        random_q = q_res.scalar_one_or_none()
        if not random_q:
            q_res = await db.execute(
                select(Question).where(Question.is_active == True).order_by(func.random()).limit(1)  # noqa: E712
            )
            random_q = q_res.scalar_one_or_none()
        if random_q:
            challenge = DailyChallenge(
                question_id=random_q.id,
                target_date=today,
                grade_level=12
            )
            db.add(challenge)
            await db.commit()
            await db.refresh(challenge)
            result = await db.execute(
                select(DailyChallenge)
                .options(selectinload(DailyChallenge.question))
                .where(DailyChallenge.id == challenge.id)
            )
            challenge = result.scalars().first()
        else:
            raise HTTPException(status_code=404, detail="Günün sorusu henüz eklenmemiş.")
        
    # Check if user already started/completed
    lb_result = await db.execute(
        select(ChallengeLeaderboard)
        .where(and_(
            ChallengeLeaderboard.challenge_id == challenge.id,
            ChallengeLeaderboard.user_id == user.id
        ))
    )
    leaderboard_entry = lb_result.scalars().first()
    
    if not leaderboard_entry:
        # Create STARTED entry to prevent cheating
        leaderboard_entry = ChallengeLeaderboard(
            challenge_id=challenge.id,
            user_id=user.id,
            status="STARTED"
        )
        db.add(leaderboard_entry)
        await db.commit()
        
    return {
        "id": challenge.id,
        "target_date": challenge.target_date,
        "status": leaderboard_entry.status,
        "question": challenge.question
    }

@router.post("/submit", response_model=ChallengeResultResponse)
async def submit_challenge(
    payload: SubmitChallengeRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user)
):
    lb_result = await db.execute(
        select(ChallengeLeaderboard)
        .options(selectinload(ChallengeLeaderboard.challenge).selectinload(DailyChallenge.question))
        .where(and_(
            ChallengeLeaderboard.challenge_id == payload.challenge_id,
            ChallengeLeaderboard.user_id == user.id
        ))
    )
    entry = lb_result.scalars().first()
    
    if not entry:
        raise HTTPException(status_code=404, detail="Önce soruya başlamalısınız.")
        
    if entry.status == "COMPLETED":
        raise HTTPException(status_code=400, detail="Günün sorusunu zaten çözdünüz.")
        
    question = entry.challenge.question
    is_correct = (payload.selected_option.upper() == question.correct_option.upper())
    
    # Calculate score based on correctness and time (e.g. base 100 + time bonus max 50)
    score = 0
    if is_correct:
        # Assume 60 seconds (60000ms) is standard time
        time_bonus = max(0, 60000 - payload.time_taken_ms) // 1000 # 1 point per second saved
        score = 100 + min(50, time_bonus)
        
    entry.status = "COMPLETED"
    entry.is_correct = is_correct
    entry.time_taken_ms = payload.time_taken_ms
    entry.score = score
    entry.completed_at = datetime.now(timezone.utc)
    
    if score > 0:
        user.xp += score
        
    await db.commit()
    
    return {
        "is_correct": is_correct,
        "score_gained": score,
        "correct_option": question.correct_option
    }

@router.get("/{challenge_id}/leaderboard", response_model=List[LeaderboardEntry])
async def get_challenge_leaderboard(
    challenge_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(ChallengeLeaderboard)
        .options(selectinload(ChallengeLeaderboard.user))
        .where(and_(
            ChallengeLeaderboard.challenge_id == challenge_id,
            ChallengeLeaderboard.status == "COMPLETED",
        ))
        .order_by(
            ChallengeLeaderboard.is_correct.desc(),
            ChallengeLeaderboard.score.desc(),
            ChallengeLeaderboard.time_taken_ms.asc(),
        )
    )
    
    entries = result.scalars().all()
    
    response = []
    for rank, entry in enumerate(entries, 1):
        response.append({
            "rank": rank,
            "full_name": mask_full_name(entry.user.full_name, fallback="Gizli Kullanıcı"),
            "score": entry.score,
            "time_taken_ms": entry.time_taken_ms or 0,
            "is_correct": entry.is_correct,
        })
        
    return response
