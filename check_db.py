import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text

async def main():
    engine = create_async_engine('postgresql+asyncpg://stockly:stockly_pass@localhost:5432/stockly_db')
    async with engine.connect() as conn:
        res = await conn.execute(text("SELECT ticker FROM tracked_tickers;"))
        print(res.scalars().all())

asyncio.run(main())
