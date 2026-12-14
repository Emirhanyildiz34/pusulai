"""Personal notes API routes (database-backed, per-user)."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db import get_db
from app.models.note import UserNote
from app.models.user import User

router = APIRouter(prefix="/notes", tags=["notes"])


class UserNoteCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    subject: str = Field(default="Genel", max_length=100)
    color: str = Field(default="#eef2ff", max_length=20)


class UserNoteResponse(BaseModel):
    id: int
    title: str
    content: str
    subject: str
    color: str
    created_at: datetime

    model_config = {"from_attributes": True}


@router.get("", response_model=list[UserNoteResponse])
async def list_my_notes(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(UserNote)
        .where(UserNote.user_id == user.id)
        .order_by(UserNote.created_at.desc(), UserNote.id.desc())
    )
    return result.scalars().all()


@router.post("", response_model=UserNoteResponse, status_code=status.HTTP_201_CREATED)
async def create_note(
    payload: UserNoteCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    note = UserNote(
        user_id=user.id,
        title=payload.title.strip(),
        content=payload.content.strip(),
        subject=(payload.subject or "Genel").strip() or "Genel",
        color=payload.color or "#eef2ff",
    )
    db.add(note)
    await db.commit()
    await db.refresh(note)
    return note


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(
    note_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(UserNote).where(UserNote.id == note_id, UserNote.user_id == user.id)
    )
    note = result.scalar_one_or_none()
    if note is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not bulunamadı.")
    await db.delete(note)
    await db.commit()
