import uuid
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import QuestionDifficulty
from app.core.exceptions import NotFoundError
from app.models.question import Question, QuestionReport
from app.repositories.content_repo import TopicRepository
from app.repositories.question_repo import QuestionRepository
from app.schemas.question import AdminQuestionReportDetail, QuestionReportResponse, QuestionResponse


class QuestionService:
    def __init__(self, db: AsyncSession):
        self._db = db
        self._question_repo = QuestionRepository(db)
        self._topic_repo = TopicRepository(db)

    async def get_topic_questions(
        self,
        topic_id: int,
        *,
        difficulty: str | None = None,
        limit: int = 20,
    ) -> list[QuestionResponse]:
        topic = await self._topic_repo.get_by_id(topic_id)
        if not topic:
            raise NotFoundError("Konu")

        diff = QuestionDifficulty(difficulty) if difficulty else None
        questions = await self._question_repo.get_by_topic(topic_id, difficulty=diff, limit=limit)

        return [
            QuestionResponse(
                id=q.id,
                topic_id=q.topic_id,
                stem=q.stem,
                image_url=q.image_url,
                option_a=q.option_a,
                option_b=q.option_b,
                option_c=q.option_c,
                option_d=q.option_d,
                option_e=q.option_e,
                difficulty=q.difficulty.value,
            )
            for q in questions
        ]

    async def get_questions_by_ids(self, question_ids: list[int]) -> list[QuestionResponse]:
        if not question_ids:
            return []
        questions = await self._question_repo.get_by_ids(question_ids)
        q_map = {q.id: q for q in questions}
        
        result = []
        for qid in question_ids:
            if qid in q_map:
                q = q_map[qid]
                result.append(
                    QuestionResponse(
                        id=q.id,
                        topic_id=q.topic_id,
                        stem=q.stem,
                        image_url=q.image_url,
                        option_a=q.option_a,
                        option_b=q.option_b,
                        option_c=q.option_c,
                        option_d=q.option_d,
                        option_e=q.option_e,
                        difficulty=q.difficulty.value,
                    )
                )
        return result

    async def report_question(
        self,
        question_id: int,
        user_id: uuid.UUID,
        reason_type: str,
        description: str | None = None,
    ) -> QuestionReportResponse:
        question = await self._question_repo.get_by_id(question_id)
        if not question:
            raise NotFoundError("Soru")

        report = QuestionReport(
            question_id=question_id,
            user_id=user_id,
            reason_type=reason_type,
            description=description.strip() if description else None,
            status="PENDING",
        )
        self._db.add(report)
        await self._db.commit()
        await self._db.refresh(report)

        return QuestionReportResponse(
            id=report.id,
            question_id=report.question_id,
            reason_type=report.reason_type,
            description=report.description,
            status=report.status,
            message="Bildiriminiz başarıyla iletildi. Kontrol ekibimiz inceleyecektir.",
        )

    async def get_user_reports(self, user_id: uuid.UUID) -> list[QuestionReportResponse]:
        from sqlalchemy import select
        stmt = select(QuestionReport).where(QuestionReport.user_id == user_id).order_by(QuestionReport.created_at.desc())
        reports = (await self._db.execute(stmt)).scalars().all()
        return [
            QuestionReportResponse(
                id=r.id,
                question_id=r.question_id,
                reason_type=r.reason_type,
                description=r.description,
                status=r.status,
                message="",
            )
            for r in reports
        ]

    async def get_admin_reports(self, status: str | None = None) -> list[AdminQuestionReportDetail]:
        from sqlalchemy import select, outerjoin
        from app.models.user import User
        from app.models.content import Topic, Subject

        stmt = (
            select(QuestionReport, Question, User, Topic, Subject)
            .join(Question, QuestionReport.question_id == Question.id)
            .outerjoin(User, QuestionReport.user_id == User.id)
            .outerjoin(Topic, Question.topic_id == Topic.id)
            .outerjoin(Subject, Topic.subject_id == Subject.id)
            .order_by(QuestionReport.created_at.desc())
        )
        if status and status.upper() != "ALL":
            stmt = stmt.where(QuestionReport.status == status.upper())

        rows = (await self._db.execute(stmt)).all()
        results: list[AdminQuestionReportDetail] = []
        for report, question, user, topic, subject in rows:
            results.append(
                AdminQuestionReportDetail(
                    id=report.id,
                    question_id=report.question_id,
                    user_id=str(report.user_id) if report.user_id else None,
                    user_email=user.email if user else None,
                    user_name=user.full_name if user else None,
                    reason_type=report.reason_type,
                    description=report.description,
                    status=report.status,
                    created_at=report.created_at,
                    question_stem=question.stem,
                    option_a=question.option_a,
                    option_b=question.option_b,
                    option_c=question.option_c,
                    option_d=question.option_d,
                    option_e=question.option_e,
                    correct_option=question.correct_option,
                    solution_text=question.solution_text,
                    image_url=question.image_url,
                    difficulty=question.difficulty.value if hasattr(question.difficulty, "value") else str(question.difficulty),
                    is_active=question.is_active,
                    topic_name=topic.name if topic else None,
                    subject_name=subject.name if subject else None,
                )
            )
        return results

    async def update_report_status(self, report_id: int, status: str) -> dict:
        from sqlalchemy import select
        stmt = select(QuestionReport).where(QuestionReport.id == report_id)
        report = (await self._db.execute(stmt)).scalar_one_or_none()
        if not report:
            raise NotFoundError("Bildirim")

        report.status = status.upper().strip()
        await self._db.commit()
        await self._db.refresh(report)
        return {"id": report.id, "status": report.status, "message": f"Durum '{report.status}' olarak güncellendi."}

    async def quick_update_question(
        self,
        question_id: int,
        correct_option: str | None = None,
        is_active: bool | None = None,
    ) -> dict:
        question = await self._question_repo.get_by_id(question_id)
        if not question:
            raise NotFoundError("Soru")

        if correct_option is not None:
            question.correct_option = correct_option.upper().strip()
        if is_active is not None:
            question.is_active = is_active

        await self._db.commit()
        await self._db.refresh(question)
        return {
            "question_id": question.id,
            "correct_option": question.correct_option,
            "is_active": question.is_active,
            "message": "Soru bilgileri başarıyla güncellendi."
        }


