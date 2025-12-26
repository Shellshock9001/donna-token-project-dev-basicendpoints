from datetime import datetime
import uuid
from typing import List, Optional, Any
from sqlmodel import Field, Relationship, SQLModel
from app.core.roles import UserRole, DEFAULT_ROLE
from .team import Team
from .task import Task
from .task_participant import TaskParticipant
from .reward_transaction import RewardTransaction
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from .notification import Notification




class UserBase(SQLModel):
    email: str = Field(unique=True, index=True, max_length=255)
    full_name: str = Field(..., max_length=255)
    role: str = Field(default=DEFAULT_ROLE.value, max_length=20)
    status: str = Field(default="ACTIVE", max_length=20)
    team_id: Optional[uuid.UUID] = Field(default=None, foreign_key="team.id")


class UserCreate(UserBase):
    password: str = Field(..., min_length=8, max_length=128)
    is_superuser: bool = False
    is_active: bool = True
    disabled: bool | None = None


class UserRegister(SQLModel):
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=8, max_length=128)
    full_name: Optional[str] = Field(default=None, max_length=255)


class UserUpdate(SQLModel):
    email: Optional[str] = Field(default=None, max_length=255)
    full_name: Optional[str] = Field(default=None, max_length=255)
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)
    role: Optional[str] = None
    status: Optional[str] = None
    is_active: Optional[bool] = None
    is_superuser: Optional[bool] = None
    team_id: Optional[uuid.UUID] = None


class UserUpdateMe(SQLModel):
    full_name: Optional[str] = Field(default=None, max_length=255)
    email: Optional[str] = Field(default=None, max_length=255)


class UpdatePassword(SQLModel):
    current_password: str = Field(..., min_length=8, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str = Field(..., max_length=255)
    # is_active exists in database but is IGNORED - ONLY status is used
    # We keep the column for backward compatibility but never read/write it
    is_active: bool = Field(default=False)
    is_superuser: bool = Field(default=False)
    token_balance: int = Field(default=0, description="Current token balance (aggregated from ledger)")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    team: Optional["Team"] = Relationship(
        back_populates="members",
        sa_relationship_kwargs={"foreign_keys": "User.team_id"}
    )

    managed_team: Optional["Team"] = Relationship(
        back_populates="manager",
        sa_relationship_kwargs={"foreign_keys": "Team.manager_id"}
    )
    
   # managed_team: Optional[Team] = Relationship(back_populates="manager")

    tasks_created: List[Task] = Relationship(back_populates="created_by_user")
    task_participations: List[TaskParticipant] = Relationship(back_populates="user")
    notifications: List["Notification"] = Relationship(back_populates="user")
    reward_transactions: List[RewardTransaction] = Relationship(back_populates="user")


class UserPublic(UserBase):
    id: uuid.UUID
    is_active: bool
    is_superuser: bool


class UsersPublic(SQLModel):
    data: List[UserPublic]
    count: int
