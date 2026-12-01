"""User & Profile schemas."""

from pydantic import BaseModel


class UserProfileUpdate(BaseModel):
    grade_level: str | None = None
    target_exam: str | None = None
    selected_subjects: list[str] | None = None
    target_university: str | None = None
    target_department: str | None = None
    target_net_tyt: float | None = None
    target_net_ayt: float | None = None


class UserProfileResponse(BaseModel):
    grade_level: str | None
    target_exam: str | None
    selected_subjects: list[str]
    target_university: str | None
    target_department: str | None
    target_net_tyt: float
    target_net_ayt: float
    current_net: float
    onboarding_completed: bool
