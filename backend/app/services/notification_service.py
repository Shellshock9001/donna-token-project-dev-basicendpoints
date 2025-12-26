"""
Notification service for creating and sending notifications
"""
import json
import uuid
from typing import List, Optional

from sqlmodel import Session, select

from app.models import Notification, Task, TaskParticipant, User
from app.crud.user import get_user_by_id
from app.core.roles import UserRole, has_role_or_higher


def create_notification(
    session: Session,
    user_id: uuid.UUID,
    notification_type: str,
    task_id: Optional[int] = None,
    task_participant_id: Optional[int] = None,
    payload: Optional[dict] = None
) -> Notification:
    """Create a notification record"""
    notification = Notification(
        user_id=user_id,
        type=notification_type,
        task_id=task_id,
        task_participant_id=task_participant_id,
        payload=json.dumps(payload) if payload else None,
        is_read=False
    )
    session.add(notification)
    session.commit()
    session.refresh(notification)
    return notification


def notify_task_submitted(
    session: Session,
    task: Task,
    participant: TaskParticipant,
    submitter: User
) -> List[Notification]:
    """
    Notify task owner and managers when a task is submitted.
    
    Recipients:
    - Task owner (task.created_by)
    - Team Manager / Manager / Admin for the task's team (if applicable)
    """
    notifications = []
    
    # Notify task owner
    if task.created_by != submitter.id:
        payload = {
            "task_title": task.title,
            "task_id": task.id,
            "submitter_name": submitter.full_name,
            "submitter_id": str(submitter.id),
            "participant_id": participant.id,
        }
        notification = create_notification(
            session=session,
            user_id=task.created_by,
            notification_type="SUBMITTED_PENDING_REVIEW",
            task_id=task.id,
            task_participant_id=participant.id,
            payload=payload
        )
        notifications.append(notification)
    
    # Notify managers/admins (for now, just notify task owner if they're a manager)
    # In a more complex system, you'd query for team managers, etc.
    task_owner = get_user_by_id(session=session, user_id=task.created_by)
    if task_owner and has_role_or_higher(task_owner.role, UserRole.TEAM_MANAGER):
        # Task owner is already notified above, skip duplicate
        pass
    
    return notifications


def notify_task_confirmed(
    session: Session,
    task: Task,
    participant: TaskParticipant,
    reviewer: User,
    reward_amount: int
) -> Notification:
    """
    Notify participant when their submission is confirmed.
    """
    payload = {
        "task_title": task.title,
        "task_id": task.id,
        "status": "CONFIRMED",
        "tokens_awarded": reward_amount,
        "reviewer_name": reviewer.full_name,
    }
    
    notification = create_notification(
        session=session,
        user_id=participant.user_id,
        notification_type="COMPLETION_CONFIRMED",
        task_id=task.id,
        task_participant_id=participant.id,
        payload=payload
    )
    
    return notification


def notify_task_rejected(
    session: Session,
    task: Task,
    participant: TaskParticipant,
    reviewer: User
) -> Notification:
    """
    Notify participant when their submission is rejected.
    """
    payload = {
        "task_title": task.title,
        "task_id": task.id,
        "status": "REJECTED",
        "reviewer_name": reviewer.full_name,
        "review_notes": participant.review_notes,
    }
    
    notification = create_notification(
        session=session,
        user_id=participant.user_id,
        notification_type="COMPLETION_REJECTED",
        task_id=task.id,
        task_participant_id=participant.id,
        payload=payload
    )
    
    return notification

