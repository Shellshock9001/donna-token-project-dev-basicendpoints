from fastapi import HTTPException
from sqlmodel import Session, select
from app.models import User
from app.models import Team
from uuid import UUID

def check_team_exists(session: Session, team_id: UUID) -> Team:
    team = session.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    return team

def check_user_in_team(session: Session, team_id: UUID, user: User) -> None:
    team = check_team_exists(session, team_id)
    if user not in team.members:
        raise HTTPException(status_code=400, detail="User is not a member of this team")
    
def check_user_not_in_team(session: Session, team_id: UUID, user: User) -> None:
    team = check_team_exists(session, team_id)
    if user in team.members:
        raise HTTPException(status_code=400, detail="User is already a member of this team")
    
def check_team_name_unique(session: Session, name: str) -> None:
    statement = select(Team).where(Team.name == name)
    existing_team = session.exec(statement).first()
    if existing_team:
        raise HTTPException(status_code=409, detail="Team name already in use")

def check_user_is_team_manager(session: Session, team_id: UUID, user_id: UUID) -> Team:
    team = check_team_exists(session, team_id)
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not user.is_superuser and team.manager_id != user_id:
        raise HTTPException(status_code=403, detail="User is not the manager of this team")
    return team
    
