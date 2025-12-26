from datetime import datetime
import uuid
from typing import TYPE_CHECKING, Optional
from sqlmodel import Field, Relationship, SQLModel
from enum import Enum

if TYPE_CHECKING:
    from .task import Task
    from .user import User
    from .task_participant import TaskParticipant


class LedgerActionType(str, Enum):
    """Types of actions that can create ledger entries"""
    AWARD_ON_COMPLETION = "AWARD_ON_COMPLETION"
    BONUS = "BONUS"
    ADJUSTMENT = "ADJUSTMENT"
    REVERSAL = "REVERSAL"


class RewardLedgerBase(SQLModel):
    """Base model for reward ledger entries"""
    task_id: Optional[int] = Field(default=None, foreign_key="task.id", nullable=True)
    user_id: uuid.UUID = Field(foreign_key="user.id", nullable=False)
    actor_id: uuid.UUID = Field(foreign_key="user.id", nullable=False)  # Who performed the action
    task_participant_id: Optional[int] = Field(default=None, foreign_key="taskparticipant.id", nullable=True)  # Note: SQLModel auto-generates table name as lowercase
    amount: int = Field(..., description="Positive for awards/bonuses, negative for reversals/penalties")
    unit: str = Field(default="TOKEN", max_length=20, description="Unit of currency, e.g., 'TOKEN' or 'COOKIE'")
    action_type: LedgerActionType = Field(..., description="Type of action that created this entry")
    previous_balance: int = Field(..., description="User's balance before this event")
    new_balance: int = Field(..., description="User's balance after this event")
    notes: Optional[str] = Field(default=None, max_length=500, description="Optional notes about this transaction")


class RewardLedger(RewardLedgerBase, table=True):
    """Immutable ledger table recording all reward-related events"""
    __tablename__ = "reward_ledger"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow, nullable=False, index=True)
    
    # Relationships
    task: Optional["Task"] = Relationship()
    # Note: We don't define relationships for user/actor to avoid ambiguity
    # Access user/actor data via joins in queries instead
    task_participant: Optional["TaskParticipant"] = Relationship()


class RewardLedgerPublic(RewardLedgerBase):
    """Public schema for ledger entries"""
    id: uuid.UUID
    created_at: datetime


class RewardLedgerCreate(SQLModel):
    """Schema for creating a new ledger entry"""
    task_id: Optional[int] = None
    user_id: uuid.UUID
    actor_id: uuid.UUID
    task_participant_id: Optional[int] = None
    amount: int
    unit: str = "TOKEN"
    action_type: LedgerActionType
    notes: Optional[str] = None


class RewardLedgerPublicWithNames(RewardLedgerPublic):
    """Ledger entry with user and actor names for display"""
    user_name: Optional[str] = None
    actor_name: Optional[str] = None
    task_title: Optional[str] = None


class RewardLedgerList(SQLModel):
    """Response schema for ledger list"""
    data: list[RewardLedgerPublicWithNames]
    count: int

