"""Content schemas: Subject, Topic, MicroNote, DailyBite."""

from pydantic import BaseModel


class SubjectResponse(BaseModel):
    id: int
    code: str
    name: str
    icon_emoji: str
    color_hex: str
    image_url: str | None = None
    topic_count: int = 0
    question_count: int = 0


class TopicResponse(BaseModel):
    id: int
    subject_id: int
    name: str
    slug: str
    question_count: int = 0
    category: str | None = None


class MicroNoteResponse(BaseModel):
    id: int
    topic_id: int
    title: str
    body: str
    emoji: str
    estimated_read_seconds: int


class DailyBiteResponse(BaseModel):
    id: int
    title: str
    body: str
    emoji: str
    bite_date: str
    topic_id: int | None
    grade_level: int | None = None
    topic_name: str | None = None
    subject_name: str | None = None
