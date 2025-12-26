from .user import User, UserBase, UserCreate, UserUpdate, UserPublic, UsersPublic, UserUpdateMe, UpdatePassword, UserRegister
from .team import Team, TeamBase, TeamCreate, TeamPublic, TeamsPublic
from .task import Task, TaskBase, TaskCreate, TaskCreateRequest, TaskUpdate, TaskPublic, TaskPublicWithParticipants, TasksPublic
from .task_participant import TaskParticipant, TaskParticipantBase, TaskParticipantPublic, TaskParticipantCreate, TaskParticipantUpdate, TaskParticipantsPublic, TaskSubmissionRequest, TaskReviewRequest
from .reward_transaction import RewardTransaction, RewardTransactionBase
from .reward_ledger import RewardLedger, RewardLedgerBase, RewardLedgerPublic, RewardLedgerCreate, RewardLedgerPublicWithNames, RewardLedgerList, LedgerActionType
from .notification import Notification, NotificationBase, NotificationPublic, NotificationsPublic, NotificationType

from sqlmodel import SQLModel, Field
from typing import Optional

class Message(SQLModel):
    message: str

class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"

class TokenPayload(SQLModel):
    sub: Optional[str] = None

class NewPassword(SQLModel):
    token: str
    new_password: str = Field(..., min_length=8, max_length=128)

