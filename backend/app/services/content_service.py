"""Content service — subjects, topics, micro-notes, daily bites."""

from typing import Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import SubscriptionTier
from app.core.exceptions import NotFoundError
from app.core.formatting import tr_today
from app.models.content import DailyBite, MicroNote, Subject, Topic
from app.models.question import Question
from app.models.user import User
from app.repositories.content_repo import DailyBiteRepository, MicroNoteRepository, SubjectRepository, TopicRepository
from app.repositories.question_repo import QuestionRepository
from app.schemas.content import DailyBiteResponse, MicroNoteResponse, SubjectResponse, TopicResponse
from app.services.entitlement_service import EntitlementService


from app.repositories.user_repo import UserProfileRepository

class ContentService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._subject_repo = SubjectRepository(db)
        self._topic_repo = TopicRepository(db)
        self._note_repo = MicroNoteRepository(db)
        self._bite_repo = DailyBiteRepository(db)
        self._question_repo = QuestionRepository(db)
        self._profile_repo = UserProfileRepository(db)

    def _get_grade_from_profile(self, profile) -> int | None:
        if not profile or not profile.grade_level:
            return None
        gl = profile.grade_level
        if "9" in gl: return 9
        if "10" in gl: return 10
        if "11" in gl: return 11
        if "12" in gl: return 12
        return None

    def _filter_topics(self, topics: list[Topic], grade: int | None) -> list[Topic]:
        # Course and topic access is not restricted by the student's grade.
        return topics

    def _topic_category(self, subject_code: str, topic_name: str) -> str | None:
        if subject_code in {"TYT-SOS", "AYT-SOS"}:
            name = topic_name.casefold()
            if any(word in name for word in ("felsefe", "bilgi felsefesi", "varlık felsefesi", "siyaset felsefesi", "bilim felsefesi", "sanat felsefesi")):
                return "Felsefe"
            if any(word in name for word in ("coğraf", "coğrafi", "harita", "iklim", "nüfus", "yerleş", "ekonomik", "doğal", "biyo", "çevre", "afet", "kaynak", "bölge", "ulaşım", "enerji")):
                return "Coğrafya"
            if any(word in name for word in ("din", "islam", "islâm", "inanç", "ibadet", "ahlak ve değer", "kültür ve medeniyet", "kur'an")):
                return "Din Kültürü"
            return "Tarih"
        if subject_code in {"TYT-FEN", "AYT-FEN"}:
            name = topic_name.casefold()
            if any(word in name for word in ("hücre", "hücre", "biyoloji", "canlı", "gen", "fizyoloji", "ekoloji", "popülasyon", "komünite", "fotosentez", "solunum")):
                return "Biyoloji"
            if any(word in name for word in ("kimya", "atom", "gaz", "çözelti", "organik", "tepkime", "elektrokimya", "maddenin halleri", "periyodik")):
                return "Kimya"
            return "Fizik"
        return None

    def _subject_image(self, subject_code: str) -> str:
        image_by_code = {
            "AYT-MAT": "matematik.jpg",
            "TYT-MAT": "matematik.jpg",
            "AYT-TDE": "turk-dili-ve-edebiyati.jpg",
            "TYT-TUR": "turk-dili-ve-edebiyati.jpg",
            "AYT-SOS": "tarih.jpg",
            "TYT-SOS": "tarih.jpg",
            "AYT-FEN": "fizik.jpg",
            "TYT-FEN": "fizik.jpg",
        }
        return f"/subjects/{image_by_code.get(subject_code, 'matematik.jpg')}"

    async def list_subjects(self, user: User, target_grade: int | None = None) -> list[SubjectResponse]:
        subjects = await self._subject_repo.get_all_ordered()

        # Single aggregate query instead of ~600 N+1 queries
        counts_rows = (
            await self._db.execute(
                select(Topic.subject_id, Topic.id, func.count(Question.id))
                .join(Question, Question.topic_id == Topic.id)
                .where(Question.is_active == True)  # noqa: E712
                .group_by(Topic.subject_id, Topic.id)
            )
        ).all()

        subject_question_totals: dict[int, int] = {}
        subject_populated_topics: dict[int, int] = {}
        for subject_id, _topic_id, q_cnt in counts_rows:
            subject_question_totals[subject_id] = subject_question_totals.get(subject_id, 0) + q_cnt
            if q_cnt > 0:
                subject_populated_topics[subject_id] = subject_populated_topics.get(subject_id, 0) + 1

        result = []
        for s in subjects:
            q_count = subject_question_totals.get(s.id, 0)
            if q_count == 0:
                continue
            result.append(
                SubjectResponse(
                    id=s.id,
                    code=s.code,
                    name=s.name,
                    icon_emoji=s.icon_emoji,
                    color_hex=s.color_hex,
                    image_url=self._subject_image(s.code),
                    topic_count=subject_populated_topics.get(s.id, 0),
                    question_count=q_count,
                )
            )
        return result

    async def list_topics(
        self,
        subject_id: int,
        user: User,
        target_grade: int | None = None,
        include_notes: bool = False,
    ) -> list[TopicResponse]:
        subject = await self._subject_repo.get_by_id(subject_id)
        if not subject:
            raise NotFoundError("Ders")

        topics = await self._topic_repo.get_by_subject(subject_id)
        filtered_topics = self._filter_topics(list(topics), target_grade)
        topic_ids = [t.id for t in filtered_topics]
        if not topic_ids:
            return []

        # Single GROUP BY query for active question counts
        q_rows = (
            await self._db.execute(
                select(Question.topic_id, func.count(Question.id))
                .where(Question.topic_id.in_(topic_ids), Question.is_active == True)  # noqa: E712
                .group_by(Question.topic_id)
            )
        ).all()
        q_counts = {tid: cnt for tid, cnt in q_rows}

        topics_with_notes: set[int] = set()
        if include_notes:
            n_rows = (
                await self._db.execute(
                    select(MicroNote.topic_id)
                    .where(MicroNote.topic_id.in_(topic_ids))
                    .distinct()
                )
            ).all()
            topics_with_notes = {row[0] for row in n_rows}

        result = []
        for t in filtered_topics:
            count = q_counts.get(t.id, 0)
            if include_notes:
                if t.id not in topics_with_notes:
                    continue
            elif count == 0:
                continue
            result.append(TopicResponse(
                id=t.id,
                subject_id=t.subject_id,
                name=t.name,
                slug=t.slug,
                question_count=count,
                category=self._topic_category(subject.code, t.name),
            ))
        return result

    async def get_micro_notes(self, topic_id: int, user: User) -> list[MicroNoteResponse]:
        topic = await self._topic_repo.get_by_id(topic_id)
        if not topic:
            raise NotFoundError("Konu")

        is_pro = EntitlementService.get_tier(user) in (SubscriptionTier.PLUS, SubscriptionTier.PRO)
        notes = await self._note_repo.get_by_topic(topic_id, include_pro=is_pro)
        return [
            MicroNoteResponse(
                id=n.id,
                topic_id=n.topic_id,
                title=n.title,
                body=n.body,
                emoji=n.emoji,
                estimated_read_seconds=n.estimated_read_seconds,
            )
            for n in notes
        ]

    async def get_today_bites(self, user: User) -> list[DailyBiteResponse]:
        from datetime import date
        from sqlalchemy import func, select

        is_pro = EntitlementService.get_tier(user) != SubscriptionTier.BASIC
        bites = await self._bite_repo.get_today(include_pro=is_pro)
        if bites:
            return [
                DailyBiteResponse(
                    id=b.id,
                    title=b.title,
                    body=b.body,
                    emoji=b.emoji,
                    bite_date=str(b.bite_date),
                    topic_id=b.topic_id,
                )
                for b in bites
            ]

        # Fallback: pick 3 deterministic hap_bilgi micro_notes for today
        today = tr_today()
        total_hap = (
            await self._db.execute(
                select(func.count(MicroNote.id)).where(MicroNote.emoji == "💡")
            )
        ).scalar_one()
        if total_hap == 0:
            return []

        offset = (today.toordinal() * 3) % max(total_hap - 2, 1)
        hap_rows = (
            await self._db.execute(
                select(MicroNote)
                .where(MicroNote.emoji == "💡")
                .order_by(MicroNote.id.asc())
                .offset(offset)
                .limit(3)
            )
        ).scalars().all()
        return [
            DailyBiteResponse(
                id=n.id,
                title=n.title,
                body=n.body,
                emoji=n.emoji,
                bite_date=str(today),
                topic_id=n.topic_id,
            )
            for n in hap_rows
        ]
