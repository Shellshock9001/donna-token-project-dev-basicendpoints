import uuid
from typing import Any, List, Optional

from sqlmodel import Session, select

from app.guards.team import check_team_name_unique, check_team_exists, check_user_in_team
from app.models import Team, TeamCreate
from app.models.user import User


def create_team(*, session: Session, team_create: TeamCreate) -> Team:
    check_team_name_unique(session=session, name=team_create.name)
    db_obj = Team.model_validate(team_create)
    session.add(db_obj)
    session.commit()
    session.refresh(db_obj)
    return db_obj

def update_team(*, session: Session, db_team: Team, team_in: TeamCreate) -> Any:
    team_data = team_in.model_dump(exclude_unset=True)
    db_team.sqlmodel_update(team_data)
    session.add(db_team)
    session.commit()
    session.refresh(db_team)
    return db_team


def get_team_by_id(*, session: Session, id: uuid.UUID) -> Optional[Team]:
    statement = select(Team).where(Team.id == id)
    return session.exec(statement).first()


def add_user_to_team(*, session: Session, user: User, team_id: uuid.UUID) -> Any:
    user.team_id = team_id
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def remove_user_from_team(*, session: Session, user: User, team_id: uuid.UUID) -> Any:
    check_user_in_team(session=session, team_id=team_id, user=user)
    user.team_id = None
    session.add(user)
    session.commit()
    session.refresh(user)
    return user