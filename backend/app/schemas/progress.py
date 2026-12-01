"""Progress & Analytics schemas."""

from pydantic import BaseModel, Field


class ProgressSummaryResponse(BaseModel):
    xp: int
    level: int
    streak_days: int
    tier: str
    solved_tests_today: int
    solved_questions_today: int
    notes_read_today: int
    weak_topics: list[dict]


class SubjectSuccessStats(BaseModel):
    subject_id: int
    subject_code: str
    subject_name: str
    total_questions: int
    correct_count: int
    wrong_count: int
    blank_count: int
    net: float
    success_rate: float
    performance_band: str  # critical, developing, good, strong


class SuccessRateResponse(BaseModel):
    user_id: str
    calculation_rule: str = Field(default="net = correct - wrong/4, success_rate = max(0, net) / total * 100")
    subjects: list[SubjectSuccessStats]
    weak_subjects: list[dict]
    summary: str


class AIReportResponse(BaseModel):
    report: str
    weak_topics: list[dict]
    study_plan: str
