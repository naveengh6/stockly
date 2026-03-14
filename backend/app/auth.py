from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from google.oauth2 import id_token
from google.auth.transport import requests
import os
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.database import get_db
from app.models import User

security = HTTPBearer()
CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "244262057259-ec0b104erl009oncjejq7uvq4hbb7c8c.apps.googleusercontent.com")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Security(security), db: AsyncSession = Depends(get_db)):
    token = credentials.credentials
    try:
        idinfo = id_token.verify_oauth2_token(token, requests.Request(), CLIENT_ID)
        user_email = idinfo.get("email", "").lower()
        user_name = idinfo.get("name", "")
        
        stmt = select(User).where(User.email == user_email)
        result = await db.execute(stmt)
        user = result.scalar_one_or_none()
        
        if not user:
            status = "pending"
            role = "user"
            # Fallback for the creator: If they are in the ALLOWED_EMAILS env variable, they naturally become the first active Admin
            allowed_env = os.getenv("ALLOWED_EMAILS", "")
            if allowed_env and user_email in [e.strip().lower() for e in allowed_env.split(",") if e.strip()]:
                status = "active"
                role = "admin"
                
            user = User(email=user_email, name=user_name, status=status, role=role)
            db.add(user)
            await db.commit()
            await db.refresh(user)
            
        return user
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

def require_active_user(user: User = Depends(get_current_user)):
    if user.status != "active":
        raise HTTPException(status_code=403, detail="Account pending approval")
    return user

def require_admin_user(user: User = Depends(require_active_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user
