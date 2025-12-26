"""
API routes for notifications
"""
import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException

from app import crud
from app.api.deps import CurrentUser, SessionDep
from app.models import NotificationPublic, NotificationsPublic

router = APIRouter(prefix="/notification", tags=["notification"])


@router.get(
    "/",
    response_model=NotificationsPublic,
)
def get_my_notifications(
    session: SessionDep,
    current_user: CurrentUser,
    skip: int = 0,
    limit: int = 100,
    unread_only: bool = False,
) -> NotificationsPublic:
    """Get notifications for the current user"""
    notifications, count = crud.get_notifications(
        session=session,
        user_id=current_user.id,
        skip=skip,
        limit=limit,
        unread_only=unread_only,
    )
    return NotificationsPublic(data=notifications, count=count)


@router.get(
    "/unread-count",
)
def get_unread_count(
    session: SessionDep,
    current_user: CurrentUser,
) -> dict:
    """Get count of unread notifications"""
    count = crud.get_unread_count(session=session, user_id=current_user.id)
    return {"count": count}


@router.post(
    "/{notification_id}/read",
    response_model=NotificationPublic,
)
def mark_notification_read(
    notification_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
) -> NotificationPublic:
    """Mark a notification as read"""
    notification = crud.mark_notification_read(
        session=session,
        notification_id=notification_id,
        user_id=current_user.id
    )
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    return NotificationPublic.model_validate(notification)


@router.post(
    "/read-all",
)
def mark_all_notifications_read(
    session: SessionDep,
    current_user: CurrentUser,
) -> dict:
    """Mark all notifications as read for the current user"""
    count = crud.mark_all_notifications_read(session=session, user_id=current_user.id)
    return {"marked_read": count}

