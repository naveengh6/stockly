from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from google.oauth2 import id_token
from google.auth.transport import requests
import os

security = HTTPBearer()
CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "244262057259-ec0b104erl009oncjejq7uvq4hbb7c8c.apps.googleusercontent.com")

async def verify_google_token(credentials: HTTPAuthorizationCredentials = Security(security)):
    token = credentials.credentials
    try:
        idinfo = id_token.verify_oauth2_token(token, requests.Request(), CLIENT_ID)
        
        # Enforce email allowlist if configured
        allowed_emails_env = os.getenv("ALLOWED_EMAILS")
        if allowed_emails_env:
            allowed_emails = [e.strip().lower() for e in allowed_emails_env.split(",") if e.strip()]
            user_email = idinfo.get("email", "").lower()
            if allowed_emails and user_email not in allowed_emails:
                raise HTTPException(status_code=403, detail="Email not authorized to access this application")
                
        return idinfo
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
