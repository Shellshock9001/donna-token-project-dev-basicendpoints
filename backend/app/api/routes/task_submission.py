"""
API routes for task submissions inbox
"""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session

from app.api.deps import CurrentUser, SessionDep
from app.api.permissions import require_manager
from app.crud import task_submission as submission_crud
from app.models.task_submission import PendingSubmissionsList

router = APIRouter(prefix="/task-submissions", tags=["task-submissions"])


@router.get(
    "/pending",
    response_model=PendingSubmissionsList,
    dependencies=[Depends(require_manager)],
)
def get_pending_submissions(
    session: SessionDep,
    current_user: CurrentUser,
    limit: int = Query(25, ge=1, le=100, description="Number of results per page"),
    offset: int = Query(0, ge=0, description="Number of results to skip"),
    task_id: Optional[int] = Query(None, description="Filter by task ID"),
    participant_id: Optional[int] = Query(None, description="Filter by participant ID"),
) -> PendingSubmissionsList:
    """
    Get all pending submissions that the current manager can review.
    
    Returns submissions from tasks where the user is:
    - Task owner (created_by)
    - Manager/Admin/Super Admin (role-based)
    """
    submissions, count = submission_crud.get_pending_submissions(
        session=session,
        current_user_id=current_user.id,
        current_user_role=current_user.role,
        limit=limit,
        offset=offset,
        task_id=task_id,
        participant_id=participant_id,
    )
    
    return PendingSubmissionsList(data=submissions, count=count)

