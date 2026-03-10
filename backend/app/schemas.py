from pydantic import BaseModel
from typing import Optional

class TickerCreate(BaseModel):
    ticker: str

class TickerResponse(BaseModel):
    ticker: str
    added_by: str
    price: Optional[float] = None
    volume: Optional[int] = None
    momentum: Optional[float] = None
    prediction: Optional[str] = None
    confidence: Optional[float] = None
    reasoning: Optional[str] = None
