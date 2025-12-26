"""
CRUD operations for task submissions inbox
"""
import uuid
from typing import List, Optional
from datetime import datetime

from sqlmodel import Session, select, func, and_, or_

from app.models import Task, TaskParticipant, User
from app.models.task_submission import PendingSubmissionPublic, PendingSubmissionsList
from app.core.roles import has_role_or_higher, UserRole


def get_pending_submissions(
    session: Session,
    current_user_id: uuid.UUID,
    current_user_role: str,
    limit: int = 25,
    offset: int = 0,
    task_id: Optional[int] = None,
    participant_id: Optional[int] = None,
) -> tuple[List[PendingSubmissionPublic], int]:
    """
    Get all pending submissions that the current user can review.
    
    Returns submissions from tasks where the user is:
    - Task owner (created_by)
    - Manager/Admin/Super Admin (role-based)
    """
    # Build base query: Get all SUBMITTED participants
    base_statement = select(TaskParticipant).where(
        TaskParticipant.status == "SUBMITTED"
    )
    
    # Filter by task_id if provided
    if task_id:
        base_statement = base_statement.where(TaskParticipant.task_id == task_id)
    
    # Filter by participant_id if provided
    if participant_id:
        base_statement = base_statement.where(TaskParticipant.id == participant_id)
    
    # Get all participants first
    participants = session.exec(base_statement).all()
    
    # Filter by permissions and load related data
    submissions = []
    for participant in participants:
        # Load task
        task = session.get(Task, participant.task_id)
        if not task or task.deleted_at is not None:
            continue
        
        # Permission check: Only show tasks the user can manage
        can_manage_all = has_role_or_higher(current_user_role, UserRole.MANAGER)
        if not can_manage_all and task.created_by != current_user_id:
            continue
        
        # Load user
        user = session.get(User, participant.user_id)
        
        # Truncate submission notes to 200 chars
        notes_truncated = None
        if participant.submission_notes:
            notes_truncated = participant.submission_notes[:200] + "..." if len(participant.submission_notes) > 200 else participant.submission_notes
        
        submissions.append(
            PendingSubmissionPublic(
                task_id=task.id,
                task_title=task.title,
                participant_id=participant.id,
                participant_user_id=participant.user_id,
                participant_name=user.full_name if user else None,
                participant_email=user.email if user else None,
                submitted_at=participant.submitted_at or datetime.utcnow(),
                submission_notes=participant.submission_notes,
                submission_notes_truncated=notes_truncated,
                submission_url=participant.submission_url,
                has_file=bool(participant.completion_image_path),
                reward_tokens=task.reward_total_tokens,
            )
        )
    
    # Sort by submitted_at DESC
    submissions.sort(key=lambda x: x.submitted_at, reverse=True)
    
    # Get total count
    total_count = len(submissions)
    
    # Apply pagination
    submissions = submissions[offset : offset + limit]
    
    return submissions, total_count
