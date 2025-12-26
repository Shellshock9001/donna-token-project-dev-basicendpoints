import uuid

from fastapi import HTTPException
from sqlmodel import Session

from app.guards.task_participant import check_task_participant_not_exists
from app.guards.user import check_user_exists
from app.models import Task

def check_task_exists(session: Session, task_id: int) -> Task:
    task = session.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


def check_user_already_participant(session: Session, task_id: int, user_id: uuid.UUID) -> Task:
    user = check_user_exists(session=session, user_id=user_id)
    check_task_participant_not_exists(session=session, task_id=task_id, user_id=user_id)
    return user


def check_user_is_task_creator(session: Session, task_id: int, user_id: uuid.UUID) -> Task:
    task = check_task_exists(session=session, task_id=task_id)
    user = check_user_exists(session=session, user_id=user_id)
    if not user.is_superuser and task.created_by != user_id:
        raise HTTPException(status_code=403, detail="User is not the creator of the task")
    return task


