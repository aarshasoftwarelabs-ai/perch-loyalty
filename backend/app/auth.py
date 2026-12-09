import os
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db
from .models import Merchant

SECRET_KEY = os.environ.get("PERCH_SECRET_KEY", "perch-local-dev-secret-key-change-in-prod")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 7

security = HTTPBearer(auto_error=False)


def ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def compute_subscription_state(merchant: Merchant) -> Tuple[bool, Optional[int]]:
    if merchant.is_super_admin or merchant.email == "demo@nexuscafe.com":
        return True, None
    if merchant.subscription_status == "suspended":
        return False, 0
    if merchant.trial_ends_at is not None:
        now = datetime.now(timezone.utc)
        end = ensure_utc(merchant.trial_ends_at)
        seconds_left = (end - now).total_seconds()
        if seconds_left <= 0:
            return False, 0
        days_left = max(1, int((seconds_left + 86399) // 86400))
        return True, days_left
    return True, None


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def create_access_token(merchant_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    payload = {"sub": str(merchant_id), "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_merchant(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> Merchant:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        merchant_id = int(payload.get("sub", 0))
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    merchant = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not merchant:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Merchant not found",
        )
    return merchant


def get_active_merchant(merchant: Merchant = Depends(get_current_merchant)) -> Merchant:
    is_active, _ = compute_subscription_state(merchant)
    if not is_active:
        raise HTTPException(
            status_code=402,
            detail="Your BitePass trial or subscription has expired. Contact BitePass support to renew.",
        )
    return merchant


def get_super_admin(merchant: Merchant = Depends(get_current_merchant)) -> Merchant:
    if not merchant.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Admin access required",
        )
    return merchant
