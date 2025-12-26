import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import col, delete, func, select

from app import crud
from app.api.deps import (
    CurrentUser,
    SessionDep,
    get_current_active_superuser,
)
from app.api.permissions import (
    require_superuser,  # Legacy support
    require_admin,
    require_super_admin,
    require_manager,
)
from app.core.roles import UserRole, get_allowed_roles
from app.core.config import settings
from app.core.security import get_password_hash, verify_password
from app.guards.user import check_user_exists, check_unique_email
from app.guards.team import check_team_exists
from app.models import (
    Message,
    UpdatePassword,
    User,
    UserCreate,
    UserPublic,
    UserRegister,
    UsersPublic,
    UserUpdate,
    UserUpdateMe,
)
from app.utils import generate_new_account_email, send_email


router = APIRouter(prefix="/users", tags=["users"])


@router.get("/super-admin", response_model=UserPublic)
def get_super_admin(session: SessionDep) -> Any:
    """
    Get super admin contact information (for suspended users to contact)
    """
    from app.core.roles import UserRole
    
    # Find the first SUPER_ADMIN user
    statement = select(User).where(User.role == UserRole.SUPER_ADMIN.value).limit(1)
    super_admin = session.exec(statement).first()
    
    if not super_admin:
        # Fallback: find first admin or superuser
        statement = select(User).where(
            (User.role == UserRole.ADMIN.value) | (User.is_superuser == True)
        ).limit(1)
        super_admin = session.exec(statement).first()
    
    if not super_admin:
        raise HTTPException(status_code=404, detail="No admin found")
    
    return super_admin


@router.get(
    "/",
    response_model=UsersPublic,
)
def read_users(
    session: SessionDep,
    skip: int = 0,
    limit: int = 100,
    _ = Depends(require_superuser),
) -> UsersPublic:
    # Get total count for pagination
    count_statement = select(func.count()).select_from(User)
    count = session.exec(count_statement).one()

    # Get users with pagination
    statement = select(User).offset(skip).limit(limit)
    users = session.exec(statement).all()
    
    # Auto-fix any users where is_active doesn't match status
    # is_active = can log in
    # ACTIVE, INACTIVE → True
    # PENDING, SUSPENDED → False
    from sqlalchemy import text
    needs_commit = False
    for user in users:
        expected_is_active = user.status in ["ACTIVE", "INACTIVE"]
        if user.is_active != expected_is_active:
            session.execute(
                text('UPDATE "user" SET is_active = :is_active WHERE id = :user_id'),
                {"is_active": expected_is_active, "user_id": str(user.id)}
            )
            needs_commit = True
    if needs_commit:
        session.commit()
        # Re-fetch after fix
        users = session.exec(statement).all()
        for user in users:
            session.refresh(user)

    return UsersPublic(data=users, count=count)


@router.post(
    "/",
    response_model=UserPublic
)
def create_user(
    *,
    session: SessionDep,
    user_in: UserCreate,
    _ = Depends(require_superuser),
) -> UserPublic:
    """
    Create new user.
    """
    check_unique_email(session=session, email=user_in.email)

    user = crud.create_user(session=session, user_create=user_in)
    if settings.emails_enabled and user_in.email:
        email_data = generate_new_account_email(
            email_to=user_in.email, username=user_in.email, password=user_in.password
        )
        send_email(
            email_to=user_in.email,
            subject=email_data.subject,
            html_content=email_data.html_content,
        )
    return user


@router.patch("/me", response_model=UserPublic)
def update_user_me(
    *, session: SessionDep, user_in: UserUpdateMe, current_user: CurrentUser
) -> UserPublic:
    """
    Update own user.
    """

    if user_in.email:
        existing_user = crud.get_user_by_email(session=session, email=user_in.email)
        if existing_user and existing_user.id != current_user.id:
            check_unique_email(session=session, email=user_in.email)
    user_data = user_in.model_dump(exclude_unset=True)
    # If status is being updated, ensure is_active matches
    # ACTIVE and INACTIVE can log in (is_active=True)
    # SUSPENDED and PENDING cannot log in (is_active=False)
    if "status" in user_data:
        user_data["is_active"] = user_data["status"] in ["ACTIVE", "INACTIVE"]
    current_user.sqlmodel_update(user_data)
    # Explicitly set is_active from status
    if "status" in user_data:
        current_user.is_active = current_user.status in ["ACTIVE", "INACTIVE"]
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return current_user


@router.patch("/me/password", response_model=Message)
def update_password_me(
    *, session: SessionDep, body: UpdatePassword, current_user: CurrentUser
) -> Message:
    """
    Update own password.
    """
    if not verify_password(body.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect password")
    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=400, detail="New password cannot be the same as the current one"
        )
    hashed_password = get_password_hash(body.new_password)
    current_user.hashed_password = hashed_password
    session.add(current_user)
    session.commit()
    return Message(message="Password updated successfully")

@router.post("/me/team/{team_id}", response_model=UserPublic)
def add_user_to_team_me(*, session: SessionDep, team_id: uuid.UUID, current_user: CurrentUser) -> Any:
    """
    Add current user to a team.
    """
    team = check_team_exists(session=session, team_id=team_id)
    user = crud.add_user_to_team(session=session, user=current_user, team_id=team_id)
    return user

@router.get("/me", response_model=UserPublic)
def read_user_me(current_user: CurrentUser) -> Any:
    """
    Get current user.
    """
    return current_user


@router.delete("/me", response_model=Message)
def delete_user_me(session: SessionDep, current_user: CurrentUser) -> Any:
    """
    Delete own user.
    """
    if current_user.is_superuser:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    session.delete(current_user)
    session.commit()
    return Message(message="User deleted successfully")


@router.post("/signup", response_model=UserPublic)
def register_user(session: SessionDep, user_in: UserRegister) -> Any:
    check_unique_email(session=session, email=user_in.email)
    # Auto-activate users in local development, require approval in production
    # CRITICAL: Handle ALL scenarios - sync is_active from status
    if settings.ENVIRONMENT == "local":
        # ACTIVE → is_active=True
        user_create = UserCreate.model_validate(user_in, update={"status": "ACTIVE", "is_active": True})
    else:
        # PENDING → is_active=False
        user_create = UserCreate.model_validate(user_in, update={"status": "PENDING", "is_active": False})
    user = crud.create_user(session=session, user_create=user_create)
    return user


@router.get("/{user_id}", response_model=UserPublic)
def read_user_by_id(
    user_id: uuid.UUID, session: SessionDep, current_user: CurrentUser
) -> Any:
    user = session.get(User, user_id)
    if user == current_user:
        return user
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=403,
            detail="The user doesn't have enough privileges",
        )
    return user


@router.patch(
    "/{user_id}",
    dependencies=[Depends(get_current_active_superuser)],
    response_model=UserPublic,
)
def update_user(
    *,
    session: SessionDep,
    user_id: uuid.UUID,
    user_in: UserUpdate,
) -> Any:

    db_user = check_user_exists(session=session, user_id=user_id)
    if user_in.email:
        existing_user = crud.get_user_by_email(session=session, email=user_in.email)
        if existing_user and existing_user.id != user_id:
            check_unique_email(session=session, email=user_in.email)

    db_user = crud.update_user(session=session, db_user=db_user, user_in=user_in)
    return db_user

@router.patch(
    "/{user_id}/approve",
    dependencies=[Depends(require_superuser)],
    response_model=UserPublic,
)
def approve_user(*, session: SessionDep, user_id: uuid.UUID) -> UserPublic:
    user = crud.approve_user(session=session, user_id=user_id)
    return user

@router.patch(
    "/{user_id}/reject",
    dependencies=[Depends(require_superuser)],
    response_model=UserPublic,
)
def reject_user(*, session: SessionDep, user_id: uuid.UUID) -> UserPublic:
    user = crud.reject_user(session=session, user_id=user_id)
    return user
    


@router.delete("/{user_id}", dependencies=[Depends(get_current_active_superuser)])
def delete_user(session: SessionDep, current_user: CurrentUser, user_id: uuid.UUID) -> Message:
    """
    Delete a user.
    """
    user = check_user_exists(session=session, user_id=user_id)
    if user == current_user:
        raise HTTPException(
            status_code=403, detail="Super users are not allowed to delete themselves"
        )
    session.delete(user)
    session.commit()
    return Message(message="User deleted successfully")
