"""
Notification model for in-app notifications
"""
from datetime import datetime
import uuid
from typing import Optional
from sqlmodel import Field, Relationship, SQLModel

if True:  # TYPE_CHECKING workaround
    from .user import User
    from .task import Task
    from .task_participant import TaskParticipant


from enum import Enum

class NotificationType(str, Enum):
    """Notification type enum"""
    SUBMITTED_PENDING_REVIEW = "SUBMITTED_PENDING_REVIEW"
    COMPLETION_CONFIRMED = "COMPLETION_CONFIRMED"
    COMPLETION_REJECTED = "COMPLETION_REJECTED"


class NotificationBase(SQLModel):
    type: str = Field(..., max_length=50, description="Notification type")
    is_read: bool = Field(default=False, description="Whether the notification has been read")
    payload: Optional[str] = Field(default=None, max_length=2000, description="JSON/text payload with message details")


class Notification(NotificationBase, table=True):
    __tablename__ = "notification"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="user.id", nullable=False, index=True)
    task_id: Optional[int] = Field(default=None, foreign_key="task.id", nullable=True)
    task_participant_id: Optional[int] = Field(default=None, foreign_key="taskparticipant.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False, index=True)
    
    # Relationships
    user: "User" = Relationship(back_populates="notifications")
    task: Optional["Task"] = Relationship()
    task_participant: Optional["TaskParticipant"] = Relationship()


class NotificationPublic(NotificationBase):
    id: uuid.UUID
    user_id: uuid.UUID
    task_id: Optional[int]
    task_participant_id: Optional[int]
    created_at: datetime


class NotificationsPublic(SQLModel):
    data: list[NotificationPublic]
    count: int

