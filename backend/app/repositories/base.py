"""Generic base repository with common CRUD operations.

All specific repositories inherit from this, getting type-safe
async CRUD for free. Keeps SQL out of service layer.
"""

from typing import Any, Generic, Sequence, Type, TypeVar

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import Base

ModelT = TypeVar("ModelT", bound=Base)


class BaseRepository(Generic[ModelT]):
    """Async repository providing generic CRUD for a SQLAlchemy model."""

    def __init__(self, model: Type[ModelT], db: AsyncSession):
        self._model = model
        self._db = db

    # ── Read ──────────────────────────────────────────────

    async def get_by_id(self, id_value: Any) -> ModelT | None:
        return (await self._db.execute(select(self._model).where(self._model.id == id_value))).scalar_one_or_none()

    async def get_all(self, *, offset: int = 0, limit: int = 100) -> Sequence[ModelT]:
        stmt = select(self._model).offset(offset).limit(limit)
        return (await self._db.execute(stmt)).scalars().all()

    async def get_by_field(self, field_name: str, value: Any) -> ModelT | None:
        column = getattr(self._model, field_name)
        return (await self._db.execute(select(self._model).where(column == value))).scalar_one_or_none()

    async def get_many_by_field(self, field_name: str, value: Any, *, offset: int = 0, limit: int = 100) -> Sequence[ModelT]:
        column = getattr(self._model, field_name)
        stmt = select(self._model).where(column == value).offset(offset).limit(limit)
        return (await self._db.execute(stmt)).scalars().all()

    async def count(self) -> int:
        stmt = select(func.count()).select_from(self._model)
        return (await self._db.execute(stmt)).scalar_one()

    async def exists(self, id_value: Any) -> bool:
        return (await self.get_by_id(id_value)) is not None

    # ── Write ─────────────────────────────────────────────

    async def create(self, entity: ModelT) -> ModelT:
        self._db.add(entity)
        await self._db.flush()
        return entity

    async def create_many(self, entities: list[ModelT]) -> list[ModelT]:
        self._db.add_all(entities)
        await self._db.flush()
        return entities

    async def update(self, entity: ModelT, data: dict[str, Any]) -> ModelT:
        for key, value in data.items():
            if hasattr(entity, key):
                setattr(entity, key, value)
        await self._db.flush()
        return entity

    async def delete(self, entity: ModelT) -> None:
        await self._db.delete(entity)
        await self._db.flush()

    # ── Transaction ───────────────────────────────────────

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
