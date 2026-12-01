"""Exam schemas."""

from pydantic import BaseModel


class ExamListItem(BaseModel):
    id: int
    title: str
    exam_type: str
    subject_id: int | None
    is_pro_only: bool
    is_nationwide: bool
    question_count: int
    duration_minutes: int


class ExamDetailResponse(BaseModel):
    id: int
    title: str
    exam_type: str
    question_ids: list[int]
    duration_minutes: int
    is_nationwide: bool


class ExamStartResponse(BaseModel):
    participation_id: int
    exam_id: int
    question_ids: list[int]
    duration_minutes: int


class ExamFinishRequest(BaseModel):
    participation_id: int
    duration_seconds: int


class ExamResultResponse(BaseModel):
    correct_count: int
    wrong_count: int
    blank_count: int
    net: float
    score: int
    rank: int | None
    total_participants: int


class LeaderboardItem(BaseModel):
    rank: int
    user_name: str
    net: float
    duration_seconds: int
