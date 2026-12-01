import asyncio; from app.db.session import async_session_maker; from sqlalchemy import select; from app.models.question import Question; async def main():
    async with async_session_maker() as session:
        res = await session.execute(select(Question)); print('Total questions:', len(res.scalars().all()))
asyncio.run(main())
