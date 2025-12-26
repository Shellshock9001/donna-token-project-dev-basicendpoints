"""
Models for task submission inbox
"""
from datetime import datetime
from typing import Optional
import uuid
from sqlmodel import SQLModel


class PendingSubmissionPublic(SQLModel):
    """Public schema for a pending submission in the inbox"""
    task_id: int
    task_title: str
    participant_id: int
    participant_user_id: uuid.UUID
    participant_name: Optional[str] = None
    participant_email: Optional[str] = None
    submitted_at: datetime
    submission_notes: Optional[str] = None
    submission_notes_truncated: Optional[str] = None
    submission_url: Optional[str] = None
    has_file: bool = False
    reward_tokens: int


class PendingSubmissionsList(SQLModel):
    """Response schema for pending submissions list"""
    data: list[PendingSubmissionPublic]
    count: int

