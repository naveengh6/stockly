from sqlalchemy import Column, String, Numeric, BigInteger, DateTime, text
from app.database import Base

class TrackedTicker(Base):
    __tablename__ = "tracked_tickers"
    ticker = Column(String(10), primary_key=True)
    added_by = Column(String(255), nullable=False)
    created_at = Column(DateTime, server_default=text('CURRENT_TIMESTAMP'))

class MarketData(Base):
    __tablename__ = "market_data"
    ticker = Column(String(10), primary_key=True)
    price = Column(Numeric(10, 2), nullable=False)
    volume = Column(BigInteger, nullable=False)
    momentum = Column(Numeric(10, 2), nullable=False)
    updated_at = Column(DateTime, server_default=text('CURRENT_TIMESTAMP'))

class StockSentiment(Base):
    __tablename__ = "stock_sentiment"
    id = Column(BigInteger, primary_key=True, index=True)
    ticker = Column(String(10), nullable=False)
    user_email = Column(String(255), nullable=True)
    prediction = Column(String(10), nullable=False)
    confidence = Column(Numeric(4, 3), nullable=False)
    reasoning = Column(String, nullable=False)
    created_at = Column(DateTime, server_default=text('CURRENT_TIMESTAMP'))

class User(Base):
    __tablename__ = "users"
    id = Column(BigInteger, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=True)
    role = Column(String(50), server_default=text("'user'"), nullable=False)
    status = Column(String(50), server_default=text("'pending'"), nullable=False)
    group_name = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=text('CURRENT_TIMESTAMP'))
