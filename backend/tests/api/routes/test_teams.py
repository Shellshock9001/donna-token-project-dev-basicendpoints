import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import crud
from app.core.config import settings
from app.models import Team, TeamCreate, User, UserCreate
from tests.utils.utils import random_lower_string


def test_read_teams_superuser(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create some teams for testing with unique names
    team1_name = f"Test Team 1 {random_lower_string()}"
    team2_name = f"Test Team 2 {random_lower_string()}"
    
    team1 = crud.create_team(
        session=db, team_create=TeamCreate(name=team1_name)
    )
    team2 = crud.create_team(
        session=db, team_create=TeamCreate(name=team2_name)
    )

    r = client.get(f"{settings.API_V1_STR}/teams/", headers=superuser_token_headers)
    assert r.status_code == 200
    all_teams = r.json()

    assert "data" in all_teams
    assert "count" in all_teams
    assert len(all_teams["data"]) >= 2
    
    team_names = [team["name"] for team in all_teams["data"]]
    assert team1_name in team_names
    assert team2_name in team_names


def test_read_teams_normal_user_forbidden(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    r = client.get(f"{settings.API_V1_STR}/teams/", headers=normal_user_token_headers)
    assert r.status_code == 403


def test_read_teams_pagination(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create multiple teams with unique names
    for i in range(5):
        crud.create_team(
            session=db, team_create=TeamCreate(name=f"Pagination Team {i} {random_lower_string()}")
        )

    # Test with limit
    r = client.get(
        f"{settings.API_V1_STR}/teams/?skip=0&limit=3",
        headers=superuser_token_headers,
    )
    assert r.status_code == 200
    teams = r.json()
    assert len(teams["data"]) <= 3
    assert teams["count"] >= 5


def test_create_team_superuser(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    team_name = f"New Team {random_lower_string()}"
    data = {"name": team_name}
    
    r = client.post(
        f"{settings.API_V1_STR}/teams/",
        headers=superuser_token_headers,
        json=data,
    )
    assert r.status_code == 200
    created_team = r.json()
    assert created_team["name"] == team_name
    assert "id" in created_team

    # Verify team exists in database
    team = crud.get_team_by_id(session=db, id=created_team["id"])
    assert team
    assert team.name == team_name


def test_create_team_with_manager(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a user to be the manager
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )

    team_name = f"Managed Team {random_lower_string()}"
    data = {"name": team_name, "manager_id": str(user.id)}
    
    r = client.post(
        f"{settings.API_V1_STR}/teams/",
        headers=superuser_token_headers,
        json=data,
    )
    assert r.status_code == 200
    created_team = r.json()
    assert created_team["name"] == team_name
    assert created_team["manager_id"] == str(user.id)


def test_create_team_normal_user_forbidden(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    data = {"name": "Test Team"}
    r = client.post(
        f"{settings.API_V1_STR}/teams/",
        headers=normal_user_token_headers,
        json=data,
    )
    assert r.status_code == 403


def test_add_user_to_team(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Create a user
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )

    # Add user to team
    r = client.post(
        f"{settings.API_V1_STR}/teams/{team.id}?user_id={user.id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 200
    updated_team = r.json()
    assert updated_team["id"] == str(team.id)

    # Verify user was added to team
    db.refresh(user)
    assert user.team_id == team.id


def test_add_user_to_team_user_not_found(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Try to add non-existent user
    fake_user_id = uuid.uuid4()
    r = client.post(
        f"{settings.API_V1_STR}/teams/{team.id}?user_id={fake_user_id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 404
    assert r.json()["detail"] == "User not found"


def test_add_user_to_team_team_not_found(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a user
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )

    # Try to add user to non-existent team
    fake_team_id = uuid.uuid4()
    r = client.post(
        f"{settings.API_V1_STR}/teams/{fake_team_id}?user_id={user.id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 404
    assert r.json()["detail"] == "Team not found"


def test_add_user_to_team_already_member(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Create a user
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )

    # Add user to team first time
    crud.add_user_to_team(session=db, user=user, team_id=team.id)

    # Try to add user to team again
    r = client.post(
        f"{settings.API_V1_STR}/teams/{team.id}?user_id={user.id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 400
    assert r.json()["detail"] == "User is already a member of this team"


def test_add_user_to_team_normal_user_forbidden(
    client: TestClient, normal_user_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Create a user
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )

    r = client.post(
        f"{settings.API_V1_STR}/teams/{team.id}?user_id={user.id}",
        headers=normal_user_token_headers,
    )
    assert r.status_code == 403


def test_get_team_members(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Create and add users to team
    user1_email = f"{random_lower_string()}@example.com"
    user1 = crud.create_user(
        session=db,
        user_create=UserCreate(email=user1_email, password=random_lower_string(), full_name="Test User 1"),
    )
    crud.add_user_to_team(session=db, user=user1, team_id=team.id)

    user2_email = f"{random_lower_string()}@example.com"
    user2 = crud.create_user(
        session=db,
        user_create=UserCreate(email=user2_email, password=random_lower_string(), full_name="Test User 2"),
    )
    crud.add_user_to_team(session=db, user=user2, team_id=team.id)

    # Get team members
    r = client.get(
        f"{settings.API_V1_STR}/teams/{team.id}/members",
        headers=superuser_token_headers,
    )
    assert r.status_code == 200
    members = r.json()
    assert len(members) == 2
    
    member_emails = [member["email"] for member in members]
    assert user1_email in member_emails
    assert user2_email in member_emails


def test_get_team_members_team_not_found(
    client: TestClient, superuser_token_headers: dict[str, str]
) -> None:
    fake_team_id = uuid.uuid4()
    r = client.get(
        f"{settings.API_V1_STR}/teams/{fake_team_id}/members",
        headers=superuser_token_headers,
    )
    assert r.status_code == 404
    assert r.json()["detail"] == "Team not found"


def test_get_team_members_empty_team(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team with no members
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Empty Team {random_lower_string()}")
    )

    r = client.get(
        f"{settings.API_V1_STR}/teams/{team.id}/members",
        headers=superuser_token_headers,
    )
    assert r.status_code == 200
    members = r.json()
    assert len(members) == 0


def test_get_team_members_normal_user_forbidden(
    client: TestClient, normal_user_token_headers: dict[str, str], db: Session
) -> None:
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    r = client.get(
        f"{settings.API_V1_STR}/teams/{team.id}/members",
        headers=normal_user_token_headers,
    )
    assert r.status_code == 403


def test_remove_user_from_team(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Create a user and add to team
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )
    crud.add_user_to_team(session=db, user=user, team_id=team.id)

    # Verify user is in team
    db.refresh(user)
    assert user.team_id == team.id

    # Remove user from team
    r = client.delete(
        f"{settings.API_V1_STR}/teams/{team.id}/members/{user.id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 200
    updated_team = r.json()
    assert updated_team["id"] == str(team.id)

    # Verify user was removed from team
    db.refresh(user)
    assert user.team_id is None


def test_remove_user_from_team_user_not_found(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Try to remove non-existent user
    fake_user_id = uuid.uuid4()
    r = client.delete(
        f"{settings.API_V1_STR}/teams/{team.id}/members/{fake_user_id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 404
    assert r.json()["detail"] == "User not found"


def test_remove_user_from_team_team_not_found(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a user
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )

    # Try to remove user from non-existent team
    fake_team_id = uuid.uuid4()
    r = client.delete(
        f"{settings.API_V1_STR}/teams/{fake_team_id}/members/{user.id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 404
    assert r.json()["detail"] == "Team not found"


def test_remove_user_from_team_user_not_member(
    client: TestClient, superuser_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Create a user (not added to team)
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )

    # Try to remove user who is not a member
    r = client.delete(
        f"{settings.API_V1_STR}/teams/{team.id}/members/{user.id}",
        headers=superuser_token_headers,
    )
    assert r.status_code == 400
    assert r.json()["detail"] == "User is not a member of this team"


def test_remove_user_from_team_normal_user_forbidden(
    client: TestClient, normal_user_token_headers: dict[str, str], db: Session
) -> None:
    # Create a team
    team = crud.create_team(
        session=db, team_create=TeamCreate(name=f"Team {random_lower_string()}")
    )

    # Create a user and add to team
    email = f"{random_lower_string()}@example.com"
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string(), full_name="Test User"),
    )
    crud.add_user_to_team(session=db, user=user, team_id=team.id)

    r = client.delete(
        f"{settings.API_V1_STR}/teams/{team.id}/members/{user.id}",
        headers=normal_user_token_headers,
    )
    assert r.status_code == 403
