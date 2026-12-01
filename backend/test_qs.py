import asyncio
from sqlalchemy import select, func
from app.db.session import SessionLocal
from app.models.question import Question
from app.models.content import Topic

async def main():
    async with SessionLocal() as session:
        res = await session.execute(select(Question))
        questions = res.scalars().all()
        print("Total questions in DB:", len(questions))
        for q in questions[:5]:
            print(f"ID: {q.id}, Topic ID: {q.topic_id}, Difficulty: {q.difficulty}, Active: {q.is_active}")

        if questions:
            topic_res = await session.execute(select(Topic).where(Topic.id == questions[0].topic_id))
            topic = topic_res.scalar_one_or_none()
            if topic:
                print("Topic of first question:", topic.name)

if __name__ == "__main__":
    asyncio.run(main())
