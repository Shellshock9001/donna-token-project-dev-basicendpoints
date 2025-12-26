"""
CRUD operations for notifications
"""
import uuid
from typing import List, Optional

from sqlmodel import Session, select, func

from app.models import Notification, NotificationPublic


def get_notifications(
    session: Session,
    user_id: uuid.UUID,
    skip: int = 0,
    limit: int = 100,
    unread_only: bool = False
) -> tuple[List[NotificationPublic], int]:
    """Get notifications for a user"""
    statement = select(Notification).where(Notification.user_id == user_id)
    
    if unread_only:
        statement = statement.where(Notification.is_read == False)
    
    statement = statement.order_by(Notification.created_at.desc())
    
    # Get count
    count_statement = select(func.count()).select_from(Notification).where(Notification.user_id == user_id)
    if unread_only:
        count_statement = count_statement.where(Notification.is_read == False)
    count = session.exec(count_statement).one()
    
    # Get results
    statement = statement.offset(skip).limit(limit)
    notifications = session.exec(statement).all()
    
    return [NotificationPublic.model_validate(n) for n in notifications], count


def mark_notification_read(
    session: Session,
    notification_id: uuid.UUID,
    user_id: uuid.UUID
) -> Optional[Notification]:
    """Mark a notification as read"""
    notification = session.get(Notification, notification_id)
    if not notification:
        return None
    
    # Verify it belongs to the user
    if notification.user_id != user_id:
        return None
    
    notification.is_read = True
    session.add(notification)
    session.commit()
    session.refresh(notification)
    return notification


def mark_all_notifications_read(
    session: Session,
    user_id: uuid.UUID
) -> int:
    """Mark all notifications for a user as read"""
    statement = select(Notification).where(
        Notification.user_id == user_id,
        Notification.is_read == False
    )
    notifications = session.exec(statement).all()
    
    count = 0
    for notification in notifications:
        notification.is_read = True
        session.add(notification)
        count += 1
    
    session.commit()
    return count


def get_unread_count(session: Session, user_id: uuid.UUID) -> int:
    """Get count of unread notifications for a user"""
    statement = select(func.count()).select_from(Notification).where(
        Notification.user_id == user_id,
        Notification.is_read == False
    )
    return session.exec(statement).one()

