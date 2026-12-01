"""Answer submission schemas."""

from pydantic import BaseModel, Field


class AnswerSubmitRequest(BaseModel):
    question_id: int
    selected_option: str | None = Field(default=None, max_length=1)  # A-E or None
    response_ms: int | None = None
    exam_id: int | None = None


class AnswerSubmitResponse(BaseModel):
    result: str  # CORRECT, WRONG, SKIPPED
    correct_option: str
    gained_xp: int
    user_xp: int
    user_level: int
    streak_days: int
    can_view_solution: bool
    solution_text: str | None = None


class BatchAnswerRequest(BaseModel):
    exam_id: int
    answers: list[AnswerSubmitRequest]


class BatchAnswerResponse(BaseModel):
    correct_count: int
    wrong_count: int
    blank_count: int
    net: float
    gained_xp: int
    user_xp: int
    user_level: int

from datetime import datetime

class MistakeResponse(BaseModel):
    answer_id: int
    answered_at: datetime
    selected_option: str | None
    question_id: int
    stem: str
    image_url: str | None
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    option_e: str
    correct_option: str
    topic_name: str
    subject_name: str
    subject_code: str | None = None
    subject_color: str | None = None
