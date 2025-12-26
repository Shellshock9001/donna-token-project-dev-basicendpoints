from datetime import datetime
import uuid
from typing import TYPE_CHECKING, Optional
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from .user import User
    from .task import Task


class RewardTransactionBase(SQLModel):
    amount_tokens: int
    month: str
    transaction_type: str = Field(..., max_length=10)


class RewardTransaction(RewardTransactionBase, table=True):
    id: int = Field(default=None, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="user.id", nullable=False)
    task_id: int = Field(foreign_key="task.id", nullable=False)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    user: "User" = Relationship(back_populates="reward_transactions")
    task: Optional["Task"] = Relationship()
