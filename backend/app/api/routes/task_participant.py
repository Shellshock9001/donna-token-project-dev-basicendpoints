import uuid
from typing import Any

from fastapi import APIRouter, Depends
from sqlmodel import func, select

from app.models import TaskParticipant, TaskParticipantCreate, TaskParticipantPublic, TaskParticipantsPublic
from app import crud
from app.guards.task_participant import check_task_participant_not_exists
from app.guards.task import check_user_is_task_creator
from app.api.deps import (
    CurrentUser,
    SessionDep,
    get_current_active_superuser,
)

router = APIRouter(prefix="/task_participant", tags=["task_participant"])

@router.get(
    "/",
    dependencies=[Depends(get_current_active_superuser)],
    response_model=TaskParticipantsPublic,
)
def read_task_participants(session: SessionDep, skip: int = 0, limit: int = 100) -> Any:
    count_statement = select(func.count()).select_from(TaskParticipant)
    count = session.exec(count_statement).one()
    statement = select(TaskParticipant).offset(skip).limit(limit)
    participants = session.exec(statement).all()
    return TaskParticipantsPublic(data=participants, count=count)

@router.post(
    "/",
    response_model=TaskParticipantPublic
)
def create_task_participant(*,session: SessionDep,task_participant_in: TaskParticipantCreate,current_user: CurrentUser,) -> Any:
    check_user_is_task_creator(session=session,task_id=task_participant_in.task_id,user_id=current_user.id)
    check_task_participant_not_exists(session=session,task_id=task_participant_in.task_id,user_id=task_participant_in.user_id)
    participant_db = crud.create_task_participant(session=session,task_id=task_participant_in.task_id,user_id=task_participant_in.user_id, current_user_id=current_user.id)
    return participant_db
