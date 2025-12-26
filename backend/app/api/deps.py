from collections.abc import Generator
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt.exceptions import InvalidTokenError
from pydantic import ValidationError
from sqlmodel import Session

from app.core import security
from app.core.config import settings
from app.core.db import engine
from app.models import TokenPayload, User

import uuid
from app.guards.team import check_team_exists
from app.guards.task import check_task_exists

reusable_oauth2 = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/login/access-token"
)


def get_db() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session


SessionDep = Annotated[Session, Depends(get_db)]
TokenDep = Annotated[str, Depends(reusable_oauth2)]


def get_current_user(session: SessionDep, token: TokenDep) -> User:
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[security.ALGORITHM]
        )
        token_data = TokenPayload(**payload)
    except (InvalidTokenError, ValidationError):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Could not validate credentials",
        )
    # CRITICAL: Always refresh user from database to get latest status
    # Don't use session.get() - it might return cached data
    # Use session.exec() with select() to force fresh database query
    from sqlmodel import select
    user = session.exec(select(User).where(User.id == token_data.sub)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # CRITICAL: Refresh from database to ensure we have latest status
    session.refresh(user)
    
    # Check status and return appropriate messages
    if user.status == "PENDING":
        raise HTTPException(
            status_code=400, 
            detail="Your account is pending approval. Please contact admin."
        )
    if user.status == "SUSPENDED":
        raise HTTPException(
            status_code=403, 
            detail="You have been suspended. Please contact admin."
        )
    
    # INACTIVE allowed: can access API but no permissions (RBAC will block)
    if user.status not in ["ACTIVE", "INACTIVE"]:
        raise HTTPException(
            status_code=400, 
            detail="Account status does not permit access."
        )
    
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_current_active_superuser(current_user: CurrentUser) -> User:
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=403, detail="The user doesn't have enough privileges"
        )
    return current_user


def get_current_team_owner(session: SessionDep, current_user: CurrentUser, team_id: uuid.UUID) -> User:
    if current_user.is_superuser:
        return current_user
    team = check_team_exists(session=session, team_id=team_id)
    if team.manager_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="The user is not the owner of the team"
        )
    return current_user




