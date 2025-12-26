from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from app.api.deps import SessionDep
from app.core.security import get_password_hash
from app.models import (
    User,
    UserPublic,
)
from app.guards.user import check_unique_email

router = APIRouter(tags=["private"], prefix="/private")


class PrivateUserCreate(BaseModel):
    email: str
    password: str
    full_name: str
    is_verified: bool = False


@router.post("/users/", response_model=UserPublic)
def create_user(user_in: PrivateUserCreate, session: SessionDep) -> Any:
    """
    Create a new user.
    """
    from app.core.config import settings
    
    # CRITICAL: Set status and is_active based on environment
    if settings.ENVIRONMENT == "local":
        status = "ACTIVE"
        is_active = True
    else:
        status = "PENDING"
        is_active = False

    user = User(
        email=user_in.email,
        full_name=user_in.full_name,
        hashed_password=get_password_hash(user_in.password),
        status=status,
        is_active=is_active,
    )

    session.add(user)
    session.commit()
    session.refresh(user)

    return user
