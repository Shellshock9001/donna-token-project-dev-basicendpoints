from fastapi import HTTPException
from sqlmodel import Session, select
from app.models import User
from uuid import UUID

def check_user_exists(session: Session, user_id: UUID) -> User:
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

def check_unique_email(session: Session, email: str) -> None:
    statement = select(User).where(User.email == email)
    existing_user = session.exec(statement).first()
    if existing_user:
        raise HTTPException(status_code=409, detail="Email already in use")
    
def check_user_active(user: User) -> None:
    """Check if user is active - uses status for RBAC/permissions"""
    if user.status != "ACTIVE":
        raise HTTPException(status_code=400, detail="Inactive user")
    
def check_user_inactive(user: User) -> User:
    """Check if user is inactive - uses status for RBAC/permissions"""
    if user.status == "ACTIVE":
        raise HTTPException(status_code=400, detail="User is already active")
    return user

def check_user_pending(user: User) -> User:
    if user.status != "PENDING":
        raise HTTPException(status_code=400, detail="User is not pending approval")
    return user