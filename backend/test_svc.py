import asyncio
from app.db.session import SessionLocal
from app.services.question_service import QuestionService

async def main():
    async with SessionLocal() as session:
        svc = QuestionService(session)
        questions = await svc.get_topic_questions(156, limit=5)
        print("Serialized questions:", len(questions))
        if questions:
            print(questions[0].dict())

if __name__ == "__main__":
    asyncio.run(main())
