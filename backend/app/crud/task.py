import uuid
from datetime import datetime, timedelta
from typing import Any, List, Optional

from sqlmodel import Session, select

from app.crud.task_participant import create_task_participant
from app.guards.task import check_task_exists, check_user_already_participant
from app.guards.user import check_user_exists
from app.models import Task, TaskCreate, TaskUpdate, TaskPublic, TaskPublicWithParticipants
from app.core.config import settings


def create_task(*, session: Session, task_create: TaskCreate, current_user_id: uuid.UUID) -> Task:
    db_obj = Task.model_validate(task_create)
    # Set audit fields (only fields that exist in the model)
    now = datetime.utcnow()
    db_obj.created_at = now
    db_obj.updated_at = now
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj


def update_task(*, session: Session, db_task: Task, task_in: TaskUpdate, current_user_id: uuid.UUID) -> Any:
    task_data = task_in.model_dump(exclude_unset=True)
    db_task.sqlmodel_update(task_data)
    
    # Update audit fields (only fields that exist in the model)
    now = datetime.utcnow()
    db_task.updated_at = now
    
    session.add(db_task)
    session.commit()
    session.refresh(db_task)
    return db_task


def get_task_by_id(*, session: Session, id: int) -> Optional[Task]:
    # Only return non-deleted tasks
    statement = select(Task).where(Task.id == id, Task.deleted_at.is_(None))
    task = session.exec(statement).first()
    if task:
        # Ensure participants are loaded by accessing them within the session context
        # This will trigger lazy loading if needed, and since we're in the session, it will work
        try:
            _ = task.participants  # Access to trigger lazy loading
        except Exception:
            # If lazy loading fails, participants will be empty
            pass
    return task


def get_tasks(*, session: Session, skip: int = 0, limit: int = 100) -> List[Task]:
    # Only return non-deleted tasks
    statement = select(Task).where(Task.deleted_at.is_(None)).offset(skip).limit(limit)
    return session.exec(statement).all()


def delete_task(*, session: Session, db_task: Task, current_user_id: uuid.UUID) -> None:
    # Soft delete - track who deleted and when
    now = datetime.utcnow()
    db_task.deleted_at = now
    db_task.deleted_by = current_user_id
    session.add(db_task)
    session.commit()


def add_participant_to_task(*, session: Session, task_id: int, user_id: uuid.UUID, current_user_id: uuid.UUID) -> Any:
    task = check_task_exists(session=session, task_id=task_id)
    user = check_user_already_participant(session=session, task_id=task_id, user_id=user_id)
    create_task_participant(session=session, task_id=task_id, user_id=user_id, current_user_id=current_user_id)
    session.refresh(task)
    return task


def compute_task_flags(task: Task, participants: Optional[List] = None) -> tuple[bool, bool]:
    """
    Compute is_overdue and is_due_soon flags for a task.
    
    is_overdue: True if:
    - now > deadline AND
    - (task status is not COMPLETED or ARCHIVED, OR there exist participants not CONFIRMED)
    
    is_due_soon: True if:
    - deadline - now <= threshold (default 72 hours) AND
    - participation below minimum (joined < openings or no SUBMITTED/CONFIRMED yet)
    """
    now = datetime.utcnow()
    is_overdue = False
    is_due_soon = False
    
    if not task.deadline:
        return is_overdue, is_due_soon
    
    # Check if overdue
    if now > task.deadline:
        # Task is overdue if:
        # Status is not COMPLETED or ARCHIVED, OR there exist participants not CONFIRMED
        status_condition = task.status not in ["COMPLETED", "ARCHIVED"]
        participants_condition = False
        
        if participants is not None and len(participants) > 0:
            # Check if any participant is not CONFIRMED
            participants_condition = any(p.status != "CONFIRMED" for p in participants)
        elif participants is None:
            # Participants not loaded (list view) - use status only
            # If status is not COMPLETED/ARCHIVED, consider it overdue
            participants_condition = False
        
        is_overdue = status_condition or participants_condition
    
    # Check if due soon
    time_until_deadline = task.deadline - now
    threshold_hours = settings.TASK_DUE_SOON_THRESHOLD_HOURS
    threshold = timedelta(hours=threshold_hours)
    
    # Compare timedelta objects properly
    if timedelta(0) < time_until_deadline <= threshold:
        # Check participation below minimum
        if participants is not None and len(participants) > 0:
            joined_count = len([p for p in participants if p.status != "REJECTED"])
            has_submitted_or_confirmed = any(p.status in ["SUBMITTED", "CONFIRMED"] for p in participants)
            
            # Due soon if: joined < openings OR no SUBMITTED/CONFIRMED yet
            if joined_count < task.openings or not has_submitted_or_confirmed:
                is_due_soon = True
        elif participants is None:
            # Participants not loaded (e.g., in list view) - check if task is at risk based on status
            # If task is not completed/archived and deadline is approaching, mark as due soon
            if task.status not in ["COMPLETED", "ARCHIVED"]:
                is_due_soon = True
        else:
            # No participants at all - definitely at risk
            is_due_soon = True
    
    return is_overdue, is_due_soon


def enrich_task_with_flags(task: Task, task_public: TaskPublic | TaskPublicWithParticipants, participants: Optional[List] = None) -> TaskPublic | TaskPublicWithParticipants:
    """Add computed flags to a task public model."""
    is_overdue, is_due_soon = compute_task_flags(task, participants)
    task_public.is_overdue = is_overdue
    task_public.is_due_soon = is_due_soon
    return task_public