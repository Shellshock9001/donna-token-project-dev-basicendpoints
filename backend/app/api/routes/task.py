import uuid
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlmodel import col, delete, func, select

from app import crud
from app.crud import task as task_crud
from app.guards.task import check_task_exists, check_user_is_task_creator
from app.api.deps import (
    CurrentUser,
    SessionDep,
    get_current_active_superuser,
)
from app.api.permissions import (
    require_admin,
    require_manager,
    require_team_manager,
    require_task_owner,
    require_superuser,  # Legacy support
)
from app.core.config import settings
from app.models import Task, TaskCreate, TaskCreateRequest, TaskUpdate, TaskPublic, TaskPublicWithParticipants, TasksPublic, TaskParticipantPublic, TaskSubmissionRequest, TaskReviewRequest

router = APIRouter(prefix="/task", tags=["task"])

@router.get(
    "/",
    response_model=TasksPublic,
)
def read_tasks(
    session: SessionDep,
    current_user: CurrentUser,  # Any authenticated user can view tasks
    skip: int = 0,
    limit: int = 100,
    overdue: bool | None = None,
    due_soon: bool | None = None,
) -> TasksPublic:
    # Only count non-deleted tasks
    count_statement = select(func.count()).select_from(Task).where(Task.deleted_at.is_(None))
    count = session.exec(count_statement).one()
    tasks = crud.get_tasks(session=session, skip=skip, limit=limit)
    
    # Convert tasks to TaskPublic and compute flags
    # For list view, compute flags without loading participants (simplified logic)
    from app.models import TaskPublic as TaskPublicModel, TaskParticipant
    task_publics = []
    for task in tasks:
        task_public = TaskPublicModel.model_validate(task)
        # Compute flags without participants (simplified for list view)
        # Overdue: deadline passed AND status not COMPLETED/ARCHIVED
        # Due soon: deadline approaching AND status not COMPLETED/ARCHIVED
        is_overdue, is_due_soon = crud.compute_task_flags(task, participants=None)
        task_public.is_overdue = is_overdue
        task_public.is_due_soon = is_due_soon
        
        # Count pending submissions for this task
        pending_count_statement = select(func.count()).select_from(TaskParticipant).where(
            TaskParticipant.task_id == task.id,
            TaskParticipant.status == "SUBMITTED"
        )
        pending_count = session.exec(pending_count_statement).one()
        task_public.pending_submissions_count = pending_count
        
        task_publics.append(task_public)
    
    # Apply filters if provided
    if overdue is not None:
        task_publics = [t for t in task_publics if t.is_overdue == overdue]
        count = len(task_publics)
    
    if due_soon is not None:
        task_publics = [t for t in task_publics if t.is_due_soon == due_soon]
        count = len(task_publics)
    
    return TasksPublic(data=task_publics, count=count)


@router.post(
    "/",
    response_model=TaskPublic,
    dependencies=[Depends(require_team_manager)],  # TEAM_MANAGER, MANAGER, ADMIN, and SUPER_ADMIN can create tasks
)
def create_task(
    *,
    session: SessionDep,
    current_user: CurrentUser,
    task_in: TaskCreateRequest,
) -> TaskPublic:
    task_create = TaskCreate(**task_in.model_dump(), created_by=current_user.id)
    task_db = crud.create_task(session=session, task_create=task_create, current_user_id=current_user.id)
    task = crud.get_task_by_id(session=session, id=task_db.id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    # For a newly created task, participants will be empty
    # Access participants safely within the session context
    try:
        participants = list(task.participants) if hasattr(task, 'participants') else []
    except Exception:
        participants = []
    # Compute flags for new task
    task_public = TaskPublic.model_validate(task)
    task_public = task_crud.enrich_task_with_flags(task, task_public, participants)
    return task_public

@router.get(
    "/{task_id}/participants",
    response_model=List[TaskParticipantPublic],
    dependencies=[Depends(require_manager)],  # Managers and above can view participants
)
def get_task_participants(
    *,
    session: SessionDep,
    task_id: int,
) -> List[TaskParticipantPublic]:
    task_db = check_task_exists(session=session, task_id=task_id)
    return task_db.participants

@router.get(
    "/{task_id}",
    response_model=TaskPublicWithParticipants,
)
def get_task(
    *,
    session: SessionDep,
    current_user: CurrentUser,  # Any authenticated user can view a task
    task_id: int,
) -> TaskPublicWithParticipants:
    task_db = check_task_exists(session=session, task_id=task_id)
    # Convert to TaskPublicWithParticipants and compute flags
    task_public = TaskPublicWithParticipants.model_validate(task_db)
    participants = list(task_db.participants) if hasattr(task_db, 'participants') else []
    task_public = crud.enrich_task_with_flags(task_db, task_public, participants)
    
    # Count pending submissions
    from app.models import TaskParticipant
    pending_count_statement = select(func.count()).select_from(TaskParticipant).where(
        TaskParticipant.task_id == task_id,
        TaskParticipant.status == "SUBMITTED"
    )
    pending_count = session.exec(pending_count_statement).one()
    task_public.pending_submissions_count = pending_count
    
    return task_public

@router.delete(
    "/{task_id}",
    response_model=TaskPublic,
)
def delete_task(
    *,
    session: SessionDep,
    task_id: int,
    current_user: CurrentUser,
    task: Task = Depends(require_task_owner),
) -> TaskPublic:
    crud.delete_task(session=session, db_task=task, current_user_id=current_user.id)
    return task

@router.put(
    "/{task_id}",
    response_model=TaskPublic,
)
def update_task(
    *,
    task_id: int,
    task_in: TaskUpdate,
    task: Task = Depends(require_task_owner),
    session: SessionDep,
    current_user: CurrentUser,
) -> TaskPublic:
    task_updated = crud.update_task(session=session, db_task=task, task_in=task_in, current_user_id=current_user.id)
    # Refresh to get updated participants
    session.refresh(task_updated)
    # Compute flags
    task_public = TaskPublic.model_validate(task_updated)
    task_public = crud.enrich_task_with_flags(task_updated, task_public, task_updated.participants)
    return task_public

@router.put(
    "/{task_id}/participants/{user_id}",
    response_model=TaskPublicWithParticipants,
    dependencies=[Depends(require_manager)],  # Managers and above can add participants
)
def add_participant_to_task(
    *,
    task_id: int,
    user_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
) -> TaskPublicWithParticipants:
    task = check_task_exists(session=session, task_id=task_id)
    task_updated = crud.add_participant_to_task(session=session, task_id=task_id, user_id=user_id, current_user_id=current_user.id)
    # Refresh to get updated participants
    session.refresh(task_updated)
    # Compute flags
    task_public = TaskPublicWithParticipants.model_validate(task_updated)
    task_public = crud.enrich_task_with_flags(task_updated, task_public, task_updated.participants)
    return task_public

@router.delete(
    "/{task_id}/participants/{user_id}",
    response_model=TaskPublicWithParticipants,
    dependencies=[Depends(require_manager)],  # Managers and above can remove participants
)
def remove_participant_from_task(
    *,
    task_id: int,
    user_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
) -> TaskPublicWithParticipants:
    """Remove a participant from a task"""
    from app.crud.task_participant import get_task_participant_by_task_and_user, delete_task_participant
    from app.guards.task import check_task_exists
    
    task = check_task_exists(session=session, task_id=task_id)
    participant = get_task_participant_by_task_and_user(session=session, task_id=task_id, user_id=user_id)
    delete_task_participant(session=session, id=participant.id)
    
    # Refresh task to get updated participants
    session.refresh(task)
    # Compute flags
    task_public = TaskPublicWithParticipants.model_validate(task)
    task_public = crud.enrich_task_with_flags(task, task_public, task.participants)
    return task_public

@router.patch(
    "/{task_id}/reward/total_tokens",
    response_model=TaskPublic,
)
def set_task_reward_total_tokens(
    *,
    task_id: int,
    total_tokens: int,
    task: Task = Depends(require_task_owner),
    session: SessionDep,
    current_user: CurrentUser,
) -> TaskPublic:
    task_updated = crud.update_task(session=session, db_task=task, task_in=TaskUpdate(reward_total_tokens=total_tokens), current_user_id=current_user.id)
    return task_updated

@router.post(
    "/{task_id}/join",
    response_model=TaskPublicWithParticipants,
)
def join_task(
    *,
    task_id: int,
    session: SessionDep,
    current_user: CurrentUser,
) -> TaskPublicWithParticipants:
    """Allow any authenticated user to join a task"""
    from app.crud.task_participant import create_task_participant
    from app.guards.task_participant import check_task_participant_not_exists
    
    task = check_task_exists(session=session, task_id=task_id)
    check_task_participant_not_exists(session=session, task_id=task_id, user_id=current_user.id)
    
    # Check if task has openings
    current_participants = len([p for p in task.participants if p.status != "REJECTED"])
    if current_participants >= task.openings:
        raise HTTPException(
            status_code=400,
            detail="Task has no available openings"
        )
    
    create_task_participant(
        session=session, 
        task_id=task_id, 
        user_id=current_user.id, 
        status="JOINED",
        current_user_id=current_user.id
    )
    session.refresh(task)
    # Compute flags
    task_public = TaskPublicWithParticipants.model_validate(task)
    task_public = crud.enrich_task_with_flags(task, task_public, task.participants)
    return task_public


@router.post(
    "/{task_id}/submit",
    response_model=TaskPublicWithParticipants,
)
async def submit_task_completion(
    *,
    task_id: int,
    session: SessionDep,
    current_user: CurrentUser,
    submission_notes: str = Form(...),
    submission_url: Optional[str] = Form(None),
    completion_file: Optional[UploadFile] = File(None),
) -> TaskPublicWithParticipants:
    """
    Submit task completion with evidence and notes.
    
    Accepts multipart form data:
    - submission_notes (required): Text description
    - submission_url (optional): Link to proof
    - completion_file (optional): Uploaded file (image/PDF)
    
    Requirements:
    - User must be a participant with status JOINED
    - Task must not be ARCHIVED
    """
    from app.crud.task_participant import mark_task_participant_submitted, get_task_participant_by_task_and_user
    from app.guards.task import check_task_exists
    from app.core.file_storage import save_uploaded_file
    from app.services.notification_service import notify_task_submitted
    
    task = check_task_exists(session=session, task_id=task_id)
    
    # Check task is not archived
    if task.status == "ARCHIVED":
        raise HTTPException(
            status_code=400,
            detail="Cannot submit completion for archived task"
        )
    
    # Check user is a participant
    try:
        participant = get_task_participant_by_task_and_user(
            session=session,
            task_id=task_id,
            user_id=current_user.id
        )
    except Exception:
        raise HTTPException(
            status_code=404,
            detail="You are not a participant in this task"
        )
    
    # Validate status allows submission
    if participant.status not in ["JOINED", "SUBMITTED"]:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot submit task with status {participant.status}. Must be JOINED or SUBMITTED (for resubmission)."
        )
    
    # Handle file upload if provided
    completion_file_path = None
    if completion_file:
        try:
            completion_file_path = await save_uploaded_file(
                completion_file,
                subdirectory="task_submissions",
                prefix=f"task_{task_id}_user_{current_user.id}"
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")
    
    # Submit the completion
    updated_participant = mark_task_participant_submitted(
        session=session,
        task_id=task_id,
        user_id=current_user.id,
        current_user_id=current_user.id,
        submission_notes=submission_notes,
        submission_url=submission_url,
        completion_image_path=completion_file_path
    )
    
    # Send notification to task owner and managers
    try:
        notify_task_submitted(
            session=session,
            task=task,
            participant=updated_participant,
            submitter=current_user
        )
    except Exception as e:
        # Log but don't fail the submission if notification fails
        import logging
        logging.error(f"Failed to send notification for task submission: {e}")
    
    session.refresh(task)
    # Compute flags
    task_public = TaskPublicWithParticipants.model_validate(task)
    task_public = crud.enrich_task_with_flags(task, task_public, task.participants)
    return task_public


@router.post(
    "/{task_id}/participants/{user_id}/confirm",
    response_model=TaskPublicWithParticipants,
    dependencies=[Depends(require_manager)],
)
def confirm_task_submission(
    *,
    task_id: int,
    user_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
    review: TaskReviewRequest,
) -> TaskPublicWithParticipants:
    """
    Confirm a submitted task and award tokens.
    
    Manager action that:
    - Sets status to CONFIRMED
    - Awards tokens (from task.reward_total_tokens or review.reward_tokens_awarded)
    - Creates ledger entry for the reward
    """
    from app.crud.task_participant import mark_task_participant_confirmed, get_task_participant_by_task_and_user
    from app.guards.task import check_task_exists
    from app.services.reward_ledger_service import award_on_completion
    
    task = check_task_exists(session=session, task_id=task_id)
    participant = get_task_participant_by_task_and_user(
        session=session,
        task_id=task_id,
        user_id=user_id
    )
    
    # Determine reward amount (use review amount if provided, otherwise task reward)
    reward_amount = review.reward_tokens_awarded if review.reward_tokens_awarded is not None else task.reward_total_tokens
    
    # Confirm the submission
    confirmed_participant = mark_task_participant_confirmed(
        session=session,
        task_id=task_id,
        user_id=user_id,
        current_user_id=current_user.id,
        reward_tokens_awarded=reward_amount,
        review_notes=review.review_notes
    )
    
    # Create ledger entry for the reward
    try:
        award_on_completion(
            session=session,
            task_id=task_id,
            user_id=user_id,
            actor_id=current_user.id,
            amount=reward_amount,
            task_participant_id=confirmed_participant.id,
            notes=f"Task completion confirmed: {review.review_notes or 'No notes'}"
        )
    except Exception as e:
        # Log error but don't fail the confirmation
        import logging
        logging.error(f"Failed to create ledger entry for task {task_id}, user {user_id}: {e}")
    
    # Send notification to participant
    try:
        from app.services.notification_service import notify_task_confirmed
        from app.crud.user import get_user_by_id
        participant_user = get_user_by_id(session=session, user_id=user_id)
        if participant_user:
            notify_task_confirmed(
                session=session,
                task=task,
                participant=confirmed_participant,
                reviewer=current_user,
                reward_amount=reward_amount
            )
    except Exception as e:
        import logging
        logging.error(f"Failed to send notification for task confirmation: {e}")
    
    session.refresh(task)
    # Compute flags
    task_public = TaskPublicWithParticipants.model_validate(task)
    task_public = crud.enrich_task_with_flags(task, task_public, task.participants)
    return task_public


@router.post(
    "/{task_id}/participants/{user_id}/reject",
    response_model=TaskPublicWithParticipants,
    dependencies=[Depends(require_manager)],
)
def reject_task_submission(
    *,
    task_id: int,
    user_id: uuid.UUID,
    session: SessionDep,
    current_user: CurrentUser,
    review: TaskReviewRequest,
) -> TaskPublicWithParticipants:
    """
    Reject a submitted task.
    
    Manager action that:
    - Sets status to REJECTED
    - Stores review notes
    """
    from app.crud.task_participant import mark_task_participant_rejected
    from app.guards.task import check_task_exists
    
    task = check_task_exists(session=session, task_id=task_id)
    
    # Reject the submission
    rejected_participant = mark_task_participant_rejected(
        session=session,
        task_id=task_id,
        user_id=user_id,
        current_user_id=current_user.id,
        review_notes=review.review_notes
    )
    
    # Send notification to participant
    try:
        from app.services.notification_service import notify_task_rejected
        notify_task_rejected(
            session=session,
            task=task,
            participant=rejected_participant,
            reviewer=current_user
        )
    except Exception as e:
        import logging
        logging.error(f"Failed to send notification for task rejection: {e}")
    
    session.refresh(task)
    # Compute flags
    task_public = TaskPublicWithParticipants.model_validate(task)
    task_public = crud.enrich_task_with_flags(task, task_public, task.participants)
    return task_public



