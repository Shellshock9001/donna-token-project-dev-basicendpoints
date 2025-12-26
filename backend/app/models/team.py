from datetime import datetime
import uuid
from typing import TYPE_CHECKING, List, Optional
from sqlmodel import Field, Relationship, SQLModel

if TYPE_CHECKING:
    from .user import User


class TeamBase(SQLModel):
    name: str = Field(..., max_length=255)
    manager_id: Optional[uuid.UUID] = Field(default=None, foreign_key="user.id")

class TeamCreate(TeamBase):
    pass

class Team(TeamBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    manager: Optional["User"] = Relationship(
        back_populates="managed_team",
        sa_relationship_kwargs={"foreign_keys": "Team.manager_id"}
    )

    members: List["User"] = Relationship(
        back_populates="team",
        sa_relationship_kwargs={"foreign_keys": "User.team_id"}
    )

class TeamPublic(TeamBase):
    id: uuid.UUID
    manager_id: Optional[uuid.UUID] = None

class TeamsPublic(SQLModel):
    data: List[TeamPublic]
    count: int