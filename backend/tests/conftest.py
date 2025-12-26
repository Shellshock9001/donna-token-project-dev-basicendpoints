from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, delete

from app.core.config import settings
from app.core.db import engine, init_db
from app.main import app
from app.models import User
from tests.utils.user import authentication_token_from_email
from tests.utils.utils import get_superuser_token_headers


@pytest.fixture(scope="session", autouse=True)
def db() -> Generator[Session, None, None]:
    from app.models import Team, User, Task, TaskParticipant
    from sqlalchemy import text
    with Session(engine) as session:
        init_db(session)
        yield session
        # Delete in correct order to respect foreign key constraints
        # 1. Delete TaskParticipant records first (references both task and user)
        session.execute(delete(TaskParticipant))
        session.commit()
        # 2. Delete tasks (which reference user as created_by)
        session.execute(delete(Task))
        session.commit()
        # 3. Set all users' team_id to None to avoid FK issues
        session.exec(text('UPDATE "user" SET team_id = NULL'))
        session.commit()
        # 4. Now safe to delete teams and users
        session.execute(delete(Team))
        session.execute(delete(User))
        session.commit()


@pytest.fixture(scope="module")
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def superuser_token_headers(client: TestClient) -> dict[str, str]:
    return get_superuser_token_headers(client)


@pytest.fixture(scope="module")
def normal_user_token_headers(client: TestClient, db: Session) -> dict[str, str]:
    return authentication_token_from_email(
        client=client, email=settings.EMAIL_TEST_USER, db=db
    )

