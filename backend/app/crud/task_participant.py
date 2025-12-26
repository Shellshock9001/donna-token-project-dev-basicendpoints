import uuid
from datetime import datetime
from typing import Optional

from sqlmodel import Session, select

from app.guards.task_participant import (
    check_task_participant_exists,
    check_task_participant_exists_by_id,
    check_task_participant_not_exists,
    check_task_participant_not_completed,
)
from app.guards.user import check_user_exists
from app.guards.task import check_task_exists
from app.models import TaskParticipant


def create_task_participant(*, session: Session, task_id: int, user_id: uuid.UUID, status: str = "JOINED", current_user_id: uuid.UUID = None) -> TaskParticipant:
    check_task_participant_not_exists(session=session, task_id=task_id, user_id=user_id)
    now = datetime.utcnow()
    db_obj = TaskParticipant(
        task_id=task_id, 
        user_id=user_id, 
        status=status,
        joined_at=now if status == "JOINED" else None,
        last_status_change_at=now,
        last_updated_by_id=current_user_id or user_id
    )
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj

def get_task_participant_by_id(*, session: Session, id: int) -> TaskParticipant:
    return check_task_participant_exists_by_id(session=session, task_participant_id=id)

def get_task_participant_by_task_and_user(*, session: Session, task_id: int, user_id: uuid.UUID) -> TaskParticipant:
    return check_task_participant_exists(session=session, task_id=task_id, user_id=user_id)

def delete_task_participant(*, session: Session, id: int) -> None:
    db_task_participant = check_task_participant_exists_by_id(session=session, task_participant_id=id)
    session.delete(db_task_participant)
    session.commit()

def update_task_participant_status(
    *, 
    session: Session, 
    task_id: int, 
    user_id: uuid.UUID, 
    new_status: str,
    current_user_id: uuid.UUID,
    completion_image_path: Optional[str] = None,
    reward_tokens_awarded: Optional[int] = None
) -> TaskParticipant:
    """Update participant status with audit tracking"""
    db_task_participant = check_task_participant_exists(session=session, task_id=task_id, user_id=user_id)
    old_status = db_task_participant.status
    now = datetime.utcnow()
    
    db_task_participant.status = new_status
    db_task_participant.last_status_change_at = now
    db_task_participant.last_updated_by_id = current_user_id
    
    # Set status-specific timestamps
    if new_status == "SUBMITTED" and not db_task_participant.submitted_at:
        db_task_participant.submitted_at = now
    elif new_status == "CONFIRMED" and not db_task_participant.confirmed_at:
        db_task_participant.confirmed_at = now
        if reward_tokens_awarded is not None:
            db_task_participant.reward_tokens_awarded = reward_tokens_awarded
    
    if completion_image_path:
        db_task_participant.completion_image_path = completion_image_path
    
    session.add(db_task_participant)
    session.commit()
    session.refresh(db_task_participant)
    return db_task_participant

def mark_task_participant_submitted(
    *, 
    session: Session, 
    task_id: int, 
    user_id: uuid.UUID, 
    current_user_id: uuid.UUID,
    submission_notes: str,
    submission_url: Optional[str] = None,
    completion_image_path: Optional[str] = None
) -> TaskParticipant:
    """Mark participant as submitted (user action) with submission details"""
    db_task_participant = check_task_participant_not_completed(session=session, task_id=task_id, user_id=user_id)
    
    # Validate user is the participant
    if db_task_participant.user_id != current_user_id:
        from fastapi import HTTPException
        raise HTTPException(status_code=403, detail="Only the participant can submit their own completion")
    
    # Validate status is JOINED
    if db_task_participant.status != "JOINED":
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=f"Cannot submit task with status {db_task_participant.status}. Must be JOINED.")
    
    now = datetime.utcnow()
    db_task_participant.status = "SUBMITTED"
    db_task_participant.submitted_at = now
    db_task_participant.submission_notes = submission_notes
    db_task_participant.submission_url = submission_url
    db_task_participant.completion_image_path = completion_image_path
    db_task_participant.last_status_change_at = now
    db_task_participant.last_updated_by_id = current_user_id
    
    session.add(db_task_participant)
    session.commit()
    session.refresh(db_task_participant)
    return db_task_participant


def mark_task_participant_confirmed(
    *, 
    session: Session, 
    task_id: int, 
    user_id: uuid.UUID,
    current_user_id: uuid.UUID,
    reward_tokens_awarded: Optional[int] = None,
    review_notes: Optional[str] = None
) -> TaskParticipant:
    """Mark participant as confirmed (manager action) with review notes"""
    db_task_participant = check_task_participant_exists(session=session, task_id=task_id, user_id=user_id)
    
    # Validate status is SUBMITTED
    if db_task_participant.status != "SUBMITTED":
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=f"Cannot confirm task with status {db_task_participant.status}. Must be SUBMITTED.")
    
    now = datetime.utcnow()
    db_task_participant.status = "CONFIRMED"
    db_task_participant.confirmed_at = now
    db_task_participant.review_notes = review_notes
    db_task_participant.reviewed_by_id = current_user_id
    db_task_participant.last_status_change_at = now
    db_task_participant.last_updated_by_id = current_user_id
    
    if reward_tokens_awarded is not None:
        db_task_participant.reward_tokens_awarded = reward_tokens_awarded
    
    session.add(db_task_participant)
    session.commit()
    session.refresh(db_task_participant)
    return db_task_participant

def mark_task_participant_rejected(
    *, 
    session: Session, 
    task_id: int, 
    user_id: uuid.UUID,
    current_user_id: uuid.UUID,
    review_notes: Optional[str] = None
) -> TaskParticipant:
    """Mark participant as rejected (manager action) with review notes"""
    db_task_participant = check_task_participant_exists(session=session, task_id=task_id, user_id=user_id)
    
    # Validate status is SUBMITTED
    if db_task_participant.status != "SUBMITTED":
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail=f"Cannot reject task with status {db_task_participant.status}. Must be SUBMITTED.")
    
    now = datetime.utcnow()
    db_task_participant.status = "REJECTED"
    db_task_participant.review_notes = review_notes
    db_task_participant.reviewed_by_id = current_user_id
    db_task_participant.last_status_change_at = now
    db_task_participant.last_updated_by_id = current_user_id
    
    session.add(db_task_participant)
    session.commit()
    session.refresh(db_task_participant)
    return db_task_participant

def get_task_participants_by_task(*, session: Session, task_id: int) -> list[TaskParticipant]:
    check_task_exists(session=session, task_id=task_id)
    statement = select(TaskParticipant).where(TaskParticipant.task_id == task_id)
    return session.exec(statement).all()

def get_task_participants_by_user(*, session: Session, user_id: uuid.UUID) -> list[TaskParticipant]:
    check_user_exists(session=session, user_id=user_id)
    statement = select(TaskParticipant).where(TaskParticipant.user_id == user_id)
    return session.exec(statement).all()


