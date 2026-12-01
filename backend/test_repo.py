import asyncio
from app.db.session import SessionLocal
from app.repositories.question_repo import QuestionRepository
from app.core.constants import QuestionDifficulty

async def main():
    async with SessionLocal() as session:
        repo = QuestionRepository(session)
        # Try fetching for topic 156
        questions = await repo.get_by_topic(156, limit=5)
        print("Fetched questions:", len(questions))

if __name__ == "__main__":
    asyncio.run(main())
