import uuid
from typing import Any

from sqlmodel import Session, select
from sqlalchemy import update

from app.core.security import get_password_hash, verify_password
from app.core.roles import normalize_role
from app.models import User, UserCreate, UserUpdate

from app.guards.user import check_user_exists, check_unique_email, check_user_active, check_user_inactive

from app.guards.user import check_user_pending


def compute_is_active(status: str) -> bool:
    """
    Compute is_active from status.
    is_active = can log in
    - ACTIVE, INACTIVE → True (can log in)
    - PENDING, SUSPENDED → False (cannot log in)
    """
    return status in ["ACTIVE", "INACTIVE"]


def create_user(*, session: Session, user_create: UserCreate) -> User:
    """Create new user - is_active = can log in"""
    db_obj = User.model_validate(
        user_create, update={"hashed_password": get_password_hash(user_create.password)}
    )
    # is_active = can log in
    # ACTIVE, INACTIVE → True
    # PENDING, SUSPENDED → False
    db_obj.is_active = compute_is_active(db_obj.status)
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj


def update_user(*, session: Session, db_user: User, user_in: UserUpdate) -> Any:
    """
    Update user.
    Logic: is_active is computed from status (status is source of truth).
    - status="ACTIVE" or "INACTIVE" → is_active=True (can log in)
    - status="PENDING" or "SUSPENDED" → is_active=False (cannot log in)
    Uses raw SQL to ensure is_active persists correctly.
    """
    # Get update data
    update_data = user_in.model_dump(exclude_unset=True)
    extra_data = {}

    # Handle password
    if "password" in update_data:
        extra_data["hashed_password"] = get_password_hash(update_data.pop("password"))

    # Normalize role
    if "role" in update_data:
        update_data["role"] = normalize_role(update_data["role"])

    # Get user ID
    user_id = db_user.id

    # Determine final status
    final_status = update_data.pop("status", db_user.status)

    # Compute is_active from status - is_active = can log in
    # ACTIVE, INACTIVE → True
    # PENDING, SUSPENDED → False
    final_is_active = compute_is_active(final_status)

    # Remove is_active from input - we compute it, never accept it
    update_data.pop("is_active", None)

    # Update database using raw SQL to ensure persistence
    from sqlalchemy import text
    from app.core.db import engine as fresh_engine
    update_session = Session(fresh_engine)

    # Update status and is_active first - use separate statements
    update_session.execute(
        text('UPDATE "user" SET status = :status WHERE id = :user_id'),
        {"status": final_status, "user_id": str(user_id)}
    )
    update_session.commit()

    # Update is_active separately - use direct boolean value in SQL
    pg_bool = 'true' if final_is_active else 'false'
    update_session.execute(
        text(f'UPDATE "user" SET is_active = {pg_bool} WHERE id = :user_id'),
        {"user_id": str(user_id)}
    )
    update_session.commit()

    # Update other fields
    if extra_data:
        for key, value in extra_data.items():
            update_session.execute(
                text(f'UPDATE "user" SET {key} = :value WHERE id = :user_id'),
                {"value": value, "user_id": str(user_id)}
            )
        update_session.commit()

    if update_data:
        for key, value in update_data.items():
            update_session.execute(
                text(f'UPDATE "user" SET {key} = :value WHERE id = :user_id'),
                {"value": value, "user_id": str(user_id)}
            )
        update_session.commit()

    # Re-query user
    update_session.expire_all()
    db_user = update_session.exec(select(User).where(User.id == user_id)).first()
    update_session.close()

    # Force set is_active on returned object
    object.__setattr__(db_user, 'is_active', final_is_active)

    return db_user


def get_user_by_email(*, session: Session, email: str) -> User | None:
    statement = select(User).where(User.email == email)
    session_user = session.exec(statement).first()
    return session_user

def get_user_by_id(*, session: Session, user_id: uuid.UUID) -> User | None:
    statement = select(User).where(User.id == user_id)
    session_user = session.exec(statement).first()
    return session_user

def authenticate(*, session: Session, email: str, password: str) -> tuple[User | None, str | None]:
    """
    Authenticate user by email and password.
    Returns (User, None) on success, (None, error_message) on failure.
    Enforces status-based login rules:
    - PENDING: cannot log in
    - SUSPENDED: cannot log in
    - ACTIVE: can log in with full permissions
    - INACTIVE: can log in but has no permissions
    """
    db_user = get_user_by_email(session=session, email=email)
    if not db_user:
        return None, "Invalid credentials"
    
    if not verify_password(password, db_user.hashed_password):
        return None, "Invalid credentials"
    
    # Enforce login rules based on status (status is source of truth)
    if db_user.status == "PENDING":
        return None, "Your account is pending approval. Please contact admin."
    
    if db_user.status == "SUSPENDED":
        return None, "You have been suspended. Please contact admin."
    
    # Use compute_is_active to determine if login is allowed (consistent with create/update)
    if not compute_is_active(db_user.status):
        return None, "Account status does not permit login."
    
    return db_user, None

def approve_user(*, session: Session, user_id: uuid.UUID) -> User:
    """Approve PENDING user - set to ACTIVE"""
    user = check_user_exists(session=session, user_id=user_id)
    check_user_pending(user=user)
    user.status = "ACTIVE"
    user.is_active = True  # ACTIVE can log in
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

def reject_user(*, session: Session, user_id: uuid.UUID) -> User:
    """Reject PENDING user - set to INACTIVE"""
    user = check_user_exists(session=session, user_id=user_id)
    check_user_pending(user=user)
    user.status = "INACTIVE"
    user.is_active = True  # INACTIVE can log in but has no permissions
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

def activate_user(*, session: Session, user_id: uuid.UUID) -> User:
    """Activate INACTIVE user - set to ACTIVE"""
    user = check_user_exists(session=session, user_id=user_id)
    check_user_inactive(user=user)
    user.status = "ACTIVE"
    user.is_active = True  # ACTIVE can log in
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

def deactivate_user(*, session: Session, user_id: uuid.UUID) -> User:
    """Deactivate ACTIVE user - set to INACTIVE"""
    user = check_user_exists(session=session, user_id=user_id)
    check_user_active(user=user)
    user.status = "INACTIVE"
    user.is_active = True  # INACTIVE can log in but has no permissions
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

def suspend_user(*, session: Session, user_id: uuid.UUID) -> User:
    """Suspend user - set to SUSPENDED"""
    user = check_user_exists(session=session, user_id=user_id)
    user.status = "SUSPENDED"
    user.is_active = False  # SUSPENDED cannot log in
    session.add(user)
    session.commit()
    session.refresh(user)
    return user

def unsuspend_user(*, session: Session, user_id: uuid.UUID) -> User:
    """Unsuspend user - set to ACTIVE"""
    user = check_user_exists(session=session, user_id=user_id)
    if user.status != "SUSPENDED":
        raise ValueError("User is not suspended")
    user.status = "ACTIVE"
    user.is_active = True  # ACTIVE can log in
    session.add(user)
    session.commit()
    session.refresh(user)
    return user






