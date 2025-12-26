from datetime import datetime
import uuid
from typing import TYPE_CHECKING, List, Optional
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from .user import User
    from .task_participant import TaskParticipant

# Import TaskParticipantPublic for runtime use (not just TYPE_CHECKING)
from .task_participant import TaskParticipantPublic


class TaskBase(SQLModel):
    title: str = Field(..., max_length=255)
    description: Optional[str] = None
    required_skills: Optional[str] = None
    difficulty: str = Field(default="EASY")
    reward_total_tokens: int
    openings: int = Field(..., gt=0)
    status: str = Field(default="TO_START")
    deadline: Optional[datetime] = None


class TaskCreate(TaskBase):
    created_by: uuid.UUID


class TaskCreateRequest(TaskBase):
    """Schema for task creation from API requests (created_by set by server)"""
    pass


class TaskUpdate(SQLModel):
    title: Optional[str] = None
    description: Optional[str] = None
    required_skills: Optional[str] = None
    difficulty: Optional[str] = None
    reward_total_tokens: Optional[int] = None
    openings: Optional[int] = None
    status: Optional[str] = None
    deadline: Optional[datetime] = None


class Task(TaskBase, table=True):
    id: int = Field(default=None, primary_key=True)
    created_by: uuid.UUID = Field(foreign_key="user.id", nullable=False)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    deleted_at: Optional[datetime] = Field(default=None)
    deleted_by: Optional[uuid.UUID] = Field(default=None)  # Audit field - stores user ID but no FK relationship

    created_by_user: "User" = Relationship(back_populates="tasks_created")
    participants: List["TaskParticipant"] = Relationship(back_populates="task")


class TaskPublic(TaskBase):
    id: int
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime
    is_overdue: bool = False
    is_due_soon: bool = False
    pending_submissions_count: int = 0


class TaskPublicWithParticipants(TaskBase):
    id: int
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime
    participants: List[TaskParticipantPublic] = []
    is_overdue: bool = False
    is_due_soon: bool = False
    pending_submissions_count: int = 0


class TasksPublic(SQLModel):
    data: List[TaskPublic]
    count: int
