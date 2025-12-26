import uuid
from typing import Any, List

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import col, delete, func, select

from app import crud
from app.api.deps import (
    CurrentUser,
    SessionDep,
    get_current_active_superuser,  # Legacy support
    get_current_team_owner
)
from app.api.permissions import require_admin, require_manager
from app.core.config import settings
from app.models import Team, TeamCreate, TeamPublic, TeamsPublic, UserPublic
from app.guards.team import check_team_exists, check_user_in_team, check_user_not_in_team, check_user_is_team_manager
from app.guards.user import check_user_exists
from app.utils import generate_new_account_email, send_email
from app.models import Message 

router = APIRouter(prefix="/teams", tags=["teams"])

@router.get(
    "/",
    dependencies=[Depends(require_manager)],  # Managers and above can list teams
    response_model=TeamsPublic,
)
def read_teams(session: SessionDep, skip: int = 0, limit: int = 100) -> TeamsPublic:
  
    count_statement = select(func.count()).select_from(Team)
    count = session.exec(count_statement).one()

    statement = select(Team).offset(skip).limit(limit)
    teams = session.exec(statement).all()

    return TeamsPublic(data=teams, count=count)

@router.post(
    "/", 
    dependencies=[Depends(require_admin)],  # Only admins can create teams
    response_model=TeamPublic
)
def create_team(*, session: SessionDep, team: TeamCreate) -> TeamPublic: 
    '''  team_db = crud.get_team_by_id(session=session, id=team.id)
    if team_db:
        raise HTTPException(
            status_code=400,
            detail="Team Already exists.",
        )'''
    team_db = crud.create_team(session=session, team_create=team)
    team = crud.get_team_by_id(session=session, id=team_db.id)
    return team

@router.post(
    "/{team_id}", 
    response_model=TeamPublic
)
def add_user_to_team(*, session: SessionDep, team_id: uuid.UUID, user_id: uuid.UUID, current_user: CurrentUser) -> TeamPublic:
    check_user_is_team_manager(session=session, team_id=team_id, user_id=current_user.id)
    team_db = check_team_exists(session=session, team_id=team_id)
    user_db = check_user_exists(session=session, user_id=user_id)
    check_user_not_in_team(session=session, team_id=team_id, user=user_db)
    crud.add_user_to_team(session=session, user=user_db, team_id=team_id)
    return team_db

@router.get(
    "/{id}/members",
    dependencies=[Depends(require_manager)],  # Managers and above can view team members
    response_model=List[UserPublic],
)
def get_team_members(*, session: SessionDep, id: uuid.UUID) -> List[UserPublic]:
    team_db = check_team_exists(session=session, team_id=id)
    return team_db.members

@router.delete(
    "/{team_id}/members/{user_id}",
    response_model=TeamPublic
)
def remove_user_from_team(*, session: SessionDep, team_id: uuid.UUID, user_id: uuid.UUID, current_user: CurrentUser) -> TeamPublic:
    check_user_is_team_manager(session=session, team_id=team_id, user_id=current_user.id)
    team_db = check_team_exists(session=session, team_id=team_id)
    user_db = check_user_exists(session=session, user_id=user_id)
    crud.remove_user_from_team(session=session, user=user_db, team_id=team_id)
    return team_db