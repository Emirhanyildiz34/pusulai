from datetime import datetime
from pydantic import BaseModel


class QuestionResponse(BaseModel):
    """Question shown to student (without correct answer)."""
    id: int
    topic_id: int
    stem: str
    image_url: str | None
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    option_e: str
    difficulty: str


class QuestionReportCreate(BaseModel):
    reason_type: str = "OTHER"
    description: str | None = None


class QuestionReportResponse(BaseModel):
    id: int
    question_id: int
    reason_type: str
    description: str | None = None
    status: str
    message: str = "Bildiriminiz başarıyla iletildi."


class AdminQuestionReportDetail(BaseModel):
    id: int
    question_id: int
    user_id: str | None = None
    user_email: str | None = None
    user_name: str | None = None
    reason_type: str
    description: str | None = None
    status: str
    created_at: datetime
    # Question details
    question_stem: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    option_e: str
    correct_option: str
    solution_text: str | None = None
    image_url: str | None = None
    difficulty: str
    is_active: bool
    # Topic & Subject info
    topic_name: str | None = None
    subject_name: str | None = None


class ReportStatusUpdate(BaseModel):
    status: str  # PENDING, RESOLVED, REJECTED


class QuestionQuickUpdate(BaseModel):
    correct_option: str | None = None
    is_active: bool | None = None


