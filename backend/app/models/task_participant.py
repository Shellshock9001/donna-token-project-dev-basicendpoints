from datetime import datetime
import uuid
from typing import TYPE_CHECKING, Optional
from sqlmodel import Field, Relationship, SQLModel
from sqlalchemy import UniqueConstraint

if TYPE_CHECKING:
    from .task import Task
    from .user import User


class TaskParticipantBase(SQLModel):
    status: str = Field(..., max_length=20)
    joined_at: Optional[datetime] = Field(default_factory=datetime.utcnow)
    submitted_at: Optional[datetime] = None
    confirmed_at: Optional[datetime] = None
    completion_image_path: Optional[str] = None
    reward_tokens_awarded: Optional[int] = None
    last_status_change_at: Optional[datetime] = Field(default_factory=datetime.utcnow)
    last_updated_by_id: Optional[uuid.UUID] = Field(default=None)  # Audit field - stores user ID but no FK relationship
    # Submission fields
    submission_notes: Optional[str] = Field(default=None, max_length=2000, description="User's description of what they did")
    submission_url: Optional[str] = Field(default=None, max_length=500, description="Optional link to proof (repo, doc, dashboard)")
    # Review fields
    review_notes: Optional[str] = Field(default=None, max_length=2000, description="Manager's comments on confirm/reject")
    reviewed_by_id: Optional[uuid.UUID] = Field(default=None, description="Who confirmed/rejected (manager/admin)")


class TaskParticipant(TaskParticipantBase, table=True):
    __table_args__ = (UniqueConstraint('task_id', 'user_id'),)
    
    id: int = Field(default=None, primary_key=True)
    task_id: int = Field(foreign_key="task.id", nullable=False)
    user_id: uuid.UUID = Field(foreign_key="user.id", nullable=False)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    task: "Task" = Relationship(back_populates="participants")
    user: "User" = Relationship(back_populates="task_participations")


class TaskParticipantPublic(TaskParticipantBase):
    id: int
    task_id: int
    user_id: uuid.UUID
    created_at: datetime
    last_status_change_at: Optional[datetime] = None

class TaskParticipantsPublic(SQLModel):
    data: list[TaskParticipantPublic]
    count: int


class TaskParticipantCreate(SQLModel):
    task_id: int
    user_id: uuid.UUID


class TaskParticipantUpdate(SQLModel):
    status: Optional[str] = None
    submitted_at: Optional[datetime] = None
    confirmed_at: Optional[datetime] = None
    completion_image_path: Optional[str] = None
    reward_tokens_awarded: Optional[int] = None
    submission_notes: Optional[str] = None
    submission_url: Optional[str] = None
    review_notes: Optional[str] = None
    reviewed_by_id: Optional[uuid.UUID] = None


class TaskSubmissionRequest(SQLModel):
    """Request schema for submitting task completion"""
    submission_notes: str = Field(..., max_length=2000, description="Describe what you did")
    submission_url: Optional[str] = Field(default=None, max_length=500, description="Optional link to proof")
    completion_image_path: Optional[str] = Field(default=None, description="Path to uploaded completion proof image/PDF")


class TaskReviewRequest(SQLModel):
    """Request schema for manager review (confirm/reject)"""
    review_notes: Optional[str] = Field(default=None, max_length=2000, description="Manager's comments")
    reward_tokens_awarded: Optional[int] = Field(default=None, description="Tokens to award (for confirm only)")