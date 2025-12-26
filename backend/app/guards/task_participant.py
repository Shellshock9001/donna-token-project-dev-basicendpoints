
import uuid
from typing import List

from fastapi import HTTPException
from sqlmodel import Session, select

from app.models import TaskParticipant

def check_task_participant_exists_by_id(session: Session, task_participant_id: int) -> TaskParticipant:
    task_participant = session.get(TaskParticipant, task_participant_id)
    if not task_participant:
        raise HTTPException(status_code=404, detail="Task participant not found")
    return task_participant

def check_task_participant_exists(session: Session, task_id: int, user_id: uuid.UUID) -> TaskParticipant:
    stmt = (
        select(TaskParticipant)
        .where(TaskParticipant.task_id == task_id, TaskParticipant.user_id == user_id)
    )
    task_participant = session.exec(stmt).first()
    if not task_participant:
        raise HTTPException(status_code=404, detail="Task participant not found")
    return task_participant

def check_task_participant_not_exists(session: Session, task_id: int, user_id: uuid.UUID) -> TaskParticipant:
    stmt = (
        select(TaskParticipant)
        .where(TaskParticipant.task_id == task_id, TaskParticipant.user_id == user_id)
    )
    task_participant = session.exec(stmt).first()
    if task_participant:
        raise HTTPException(status_code=400, detail="Task Participant already exists")
    return task_participant

def check_task_participant_not_completed(session: Session, task_id: int, user_id: uuid.UUID) -> TaskParticipant:
    task_participant = check_task_participant_exists(session=session, task_id=task_id, user_id=user_id)
    if task_participant.status == "COMPLETED":
        raise HTTPException(status_code=400, detail="Task Participant has already completed the task")
    return task_participant

def check_task_completed(session: Session, task_id: int) -> List[TaskParticipant]:
    from app.crud.task_participant import get_task_participants_by_task #bad fix cause circular import
    participants = get_task_participants_by_task(session=session, task_id=task_id)
    complete_participants = [p for p in participants if p.status == "COMPLETED"]
    if len(complete_participants) <=0:
        raise HTTPException(status_code=400, detail="Task has participants who have not completed the task")
    return complete_participants

