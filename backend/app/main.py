from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import text
from app.database import get_db, engine, Base
from app.models import TrackedTicker, MarketData, StockSentiment
from app.schemas import TickerCreate, TickerResponse
from app.auth import verify_google_token
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI(title="Stockly Backend API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://stockly.quantajet.com"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    # Attempt to create tables if they don't exist
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Apply migration if column is missing
        try:
            await conn.execute(text("ALTER TABLE stock_sentiment ADD COLUMN user_email VARCHAR(255);"))
            print("Successfully migrated stock_sentiment: added user_email column.")
        except Exception:
            pass # Column already exists

@app.get("/api/watchlist", response_model=list[TickerResponse])
async def get_tickers(user_info: dict = Depends(verify_google_token), db: AsyncSession = Depends(get_db)):
    user_email = user_info.get("email")
    if not user_email:
        raise HTTPException(status_code=400, detail="Invalid user info")

    query = f"""
        SELECT 
            t.ticker, 
            t.added_by,
            m.price, 
            m.volume, 
            m.momentum,
            s.prediction, 
            s.confidence, 
            s.reasoning
        FROM tracked_tickers t
        LEFT JOIN market_data m ON t.ticker = m.ticker
        LEFT JOIN LATERAL (
            SELECT prediction, confidence, reasoning 
            FROM stock_sentiment s 
            WHERE s.ticker = t.ticker 
            ORDER BY created_at DESC 
            LIMIT 1
        ) s ON true
        WHERE t.added_by = :email
    """
    
    result = await db.execute(text(query), {"email": user_email})
    rows = result.mappings().all()
    
    response = []
    for row in rows:
        response.append(TickerResponse(
            ticker=row["ticker"],
            added_by=row["added_by"],
            price=float(row["price"]) if row["price"] is not None else None,
            volume=int(row["volume"]) if row["volume"] is not None else None,
            momentum=float(row["momentum"]) if row["momentum"] is not None else None,
            prediction=row["prediction"],
            confidence=float(row["confidence"]) if row["confidence"] is not None else None,
            reasoning=row["reasoning"]
        ))
    return response

@app.post("/api/watchlist", response_model=TickerResponse)
async def add_ticker(ticker_in: TickerCreate, user_info: dict = Depends(verify_google_token), db: AsyncSession = Depends(get_db)):
    user_email = user_info.get("email")
    if not user_email:
        raise HTTPException(status_code=400, detail="Invalid user info")

    ticker_str = ticker_in.ticker.upper().strip()
    
    stmt = select(TrackedTicker).where(TrackedTicker.ticker == ticker_str, TrackedTicker.added_by == user_email)
    result = await db.execute(stmt)
    existing_ticker = result.scalar_one_or_none()
    
    if existing_ticker:
        raise HTTPException(status_code=400, detail="Ticker already tracked")

    new_ticker = TrackedTicker(ticker=ticker_str, added_by=user_email)
    db.add(new_ticker)
    await db.commit()
    
    return TickerResponse(ticker=ticker_str, added_by=user_email)

@app.delete("/api/watchlist/{ticker}")
async def remove_ticker(ticker: str, user_info: dict = Depends(verify_google_token), db: AsyncSession = Depends(get_db)):
    user_email = user_info.get("email")
    if not user_email:
        raise HTTPException(status_code=400, detail="Invalid user info")

    stmt = select(TrackedTicker).where(TrackedTicker.ticker == ticker.upper(), TrackedTicker.added_by == user_email)
    result = await db.execute(stmt)
    existing = result.scalar_one_or_none()
    if not existing:
        raise HTTPException(status_code=404, detail="Ticker not found")

    await db.delete(existing)
    await db.commit()
    return {"detail": "Ticker removed"}

@app.get("/api/market-sentiment")
async def get_market_sentiment(user_info: dict = Depends(verify_google_token), db: AsyncSession = Depends(get_db)):
    """Returns the latest sentiment for the top 10 most-recently analyzed tickers (general market view)."""
    user_email = user_info.get("email")
    if not user_email:
        raise HTTPException(status_code=400, detail="Invalid user info")

    # Exclude any ticker that the CURRENT user is tracking.
    # We want them to see the general market feed (where user_email IS NULL)
    # MINUS the tickers they already have in their personal watchlist.
    query = """
        SELECT DISTINCT ON (ticker)
            ticker,
            prediction,
            confidence,
            reasoning,
            created_at
        FROM stock_sentiment
        WHERE user_email IS NULL 
          AND ticker NOT IN (
              SELECT DISTINCT ticker FROM tracked_tickers WHERE added_by = :user_email
          )
        ORDER BY ticker, created_at DESC
        LIMIT 10
    """
    result = await db.execute(text(query), {"user_email": user_email})
    rows = result.mappings().all()
    return [
        {
            "ticker": row["ticker"],
            "prediction": row["prediction"],
            "confidence": float(row["confidence"]) if row["confidence"] is not None else None,
            "reasoning": row["reasoning"],
            "created_at": row["created_at"].isoformat() if row["created_at"] else None,
        }
        for row in rows
    ]

