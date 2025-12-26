"""Comprehensive tests for task endpoints, guards, crud, and models."""
from datetime import datetime, timedelta
import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import Task, TaskCreate, TaskUpdate, User, UserCreate
from tests.utils.utils import random_lower_string


class TestTaskModels:
    """Test Task models creation and validation."""

    def test_task_create_model_with_created_by(self, db: Session) -> None:
        """Test that TaskCreate model includes created_by field."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_create = TaskCreate(
            title="Test Task",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        assert task_create.created_by == user.id
        assert task_create.title == "Test Task"

    def test_task_update_model(self) -> None:
        """Test that TaskUpdate model has all optional fields."""
        task_update = TaskUpdate(title="Updated Title")
        assert task_update.title == "Updated Title"
        assert task_update.description is None
        assert task_update.reward_total_tokens is None


class TestTaskCRUD:
    """Test Task CRUD operations."""

    def test_create_task_crud(self, db: Session) -> None:
        """Test creating a task via CRUD."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="CRUD Test Task",
            description="Test description",
            difficulty="MEDIUM",
            reward_total_tokens=250,
            openings=2,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)
        assert task.id is not None
        assert task.title == "CRUD Test Task"
        assert task.created_by == user.id
        assert task.difficulty == "MEDIUM"

    def test_get_task_by_id_crud(self, db: Session) -> None:
        """Test retrieving a task by ID via CRUD."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Get Task Test",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        created_task = crud.create_task(session=db, task_create=task_in)

        retrieved_task = crud.get_task_by_id(session=db, id=created_task.id)
        assert retrieved_task is not None
        assert retrieved_task.id == created_task.id
        assert retrieved_task.title == "Get Task Test"

    def test_get_task_by_id_not_found_crud(self, db: Session) -> None:
        """Test retrieving non-existent task returns None."""
        task = crud.get_task_by_id(session=db, id=9999)
        assert task is None

    def test_get_tasks_crud(self, db: Session) -> None:
        """Test retrieving multiple tasks via CRUD."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        for i in range(3):
            task_in = TaskCreate(
                title=f"Task {i}",
                description=f"Description {i}",
                difficulty="EASY",
                reward_total_tokens=100 * (i + 1),
                openings=1,
                created_by=user.id,
            )
            crud.create_task(session=db, task_create=task_in)

        tasks = crud.get_tasks(session=db, skip=0, limit=10)
        assert len(tasks) >= 3

    def test_update_task_crud(self, db: Session) -> None:
        """Test updating a task via CRUD."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Original Title",
            description="Original description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        update_in = TaskUpdate(
            title="Updated Title",
            description="Updated description",
            difficulty="HARD",
            reward_total_tokens=500,
        )
        updated_task = crud.update_task(session=db, db_task=task, task_in=update_in)
        assert updated_task.title == "Updated Title"
        assert updated_task.description == "Updated description"
        assert updated_task.difficulty == "HARD"
        assert updated_task.reward_total_tokens == 500

    def test_delete_task_crud(self, db: Session) -> None:
        """Test deleting a task via CRUD."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Task to Delete",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)
        task_id = task.id

        crud.delete_task(session=db, db_task=task)

        deleted_task = crud.get_task_by_id(session=db, id=task_id)
        assert deleted_task is None

    def test_add_participant_to_task_crud(self, db: Session) -> None:
        """Test adding participant to task via CRUD."""
        creator = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Creator",
            ),
        )

        participant = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Participant",
            ),
        )

        task_in = TaskCreate(
            title="Task with Participants",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=2,
            created_by=creator.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        updated_task = crud.add_participant_to_task(
            session=db, task_id=task.id, user_id=participant.id
        )
        assert len(updated_task.participants) > 0


class TestTaskGuards:
    """Test task guard functions."""

    def test_check_task_exists_guard(self, db: Session) -> None:
        """Test check_task_exists guard returns task."""
        from app.guards.task import check_task_exists

        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Guard Test Task",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        checked_task = check_task_exists(session=db, task_id=task.id)
        assert checked_task.id == task.id

    def test_check_task_exists_guard_not_found(self, db: Session) -> None:
        """Test check_task_exists guard raises 404 for non-existent task."""
        from app.guards.task import check_task_exists
        from fastapi import HTTPException

        try:
            check_task_exists(session=db, task_id=9999)
            assert False, "Should have raised HTTPException"
        except HTTPException as e:
            assert e.status_code == 404
            assert "Task not found" in str(e.detail)

    def test_check_user_already_participant_guard(self, db: Session) -> None:
        """Test check_user_already_participant guard."""
        from app.guards.task import check_user_already_participant

        creator = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Creator",
            ),
        )

        participant = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Participant",
            ),
        )

        task_in = TaskCreate(
            title="Participant Test Task",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=creator.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        # First time should work
        user = check_user_already_participant(
            session=db, task_id=task.id, user_id=participant.id
        )
        assert user.id == participant.id


class TestTaskEndpoints:
    """Test task API endpoints."""

    def test_create_task_endpoint(
        self, client: TestClient, superuser_token_headers: dict[str, str], db: Session
    ) -> None:
        """Test creating a task via endpoint."""
        data = {
            "title": "Endpoint Test Task",
            "description": "Test description",
            "difficulty": "EASY",
            "reward_total_tokens": 100,
            "openings": 1,
        }

        r = client.post(
            f"{settings.API_V1_STR}/task/",
            headers=superuser_token_headers,
            json=data,
        )
        assert r.status_code == 200
        created_task = r.json()
        assert created_task["title"] == "Endpoint Test Task"
        assert "id" in created_task
        assert "created_by" in created_task

    def test_read_tasks_endpoint(
        self, client: TestClient, superuser_token_headers: dict[str, str], db: Session
    ) -> None:
        """Test reading all tasks via endpoint."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        for i in range(2):
            task_in = TaskCreate(
                title=f"Read Task {i}",
                description=f"Description {i}",
                difficulty="EASY",
                reward_total_tokens=100,
                openings=1,
                created_by=user.id,
            )
            crud.create_task(session=db, task_create=task_in)

        r = client.get(f"{settings.API_V1_STR}/task/", headers=superuser_token_headers)
        assert r.status_code == 200
        all_tasks = r.json()
        assert "data" in all_tasks
        assert "count" in all_tasks
        assert len(all_tasks["data"]) >= 2

    def test_get_task_endpoint(
        self, client: TestClient, superuser_token_headers: dict[str, str], db: Session
    ) -> None:
        """Test getting a single task via endpoint."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Single Task Get",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        r = client.get(
            f"{settings.API_V1_STR}/task/{task.id}",
            headers=superuser_token_headers,
        )
        assert r.status_code == 200
        api_task = r.json()
        assert api_task["id"] == task.id
        assert api_task["title"] == "Single Task Get"

    def test_update_task_endpoint(
        self, client: TestClient, superuser_token_headers: dict[str, str], db: Session
    ) -> None:
        """Test updating a task via endpoint."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Original Title",
            description="Original description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        update_data = {"title": "Updated Title", "difficulty": "HARD"}
        r = client.put(
            f"{settings.API_V1_STR}/task/{task.id}",
            headers=superuser_token_headers,
            json=update_data,
        )
        assert r.status_code == 200
        updated_task = r.json()
        assert updated_task["title"] == "Updated Title"
        assert updated_task["difficulty"] == "HARD"

    def test_delete_task_endpoint(
        self, client: TestClient, superuser_token_headers: dict[str, str], db: Session
    ) -> None:
        """Test deleting a task via endpoint."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Task to Delete",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=1,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)
        task_id = task.id

        r = client.delete(
            f"{settings.API_V1_STR}/task/{task_id}",
            headers=superuser_token_headers,
        )
        assert r.status_code == 200

        deleted_task = crud.get_task_by_id(session=db, id=task_id)
        assert deleted_task is None

    def test_get_task_participants_endpoint(
        self, client: TestClient, superuser_token_headers: dict[str, str], db: Session
    ) -> None:
        """Test getting task participants via endpoint."""
        user = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Test User",
            ),
        )

        task_in = TaskCreate(
            title="Participants Task",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=2,
            created_by=user.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        r = client.get(
            f"{settings.API_V1_STR}/task/{task.id}/participants",
            headers=superuser_token_headers,
        )
        assert r.status_code == 200
        participants = r.json()
        assert isinstance(participants, list)

    def test_add_participant_endpoint(
        self, client: TestClient, superuser_token_headers: dict[str, str], db: Session
    ) -> None:
        """Test adding participant to task via endpoint."""
        creator = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Creator",
            ),
        )

        participant = crud.create_user(
            session=db,
            user_create=UserCreate(
                email=f"{random_lower_string()}@example.com",
                password=random_lower_string(),
                full_name="Participant",
            ),
        )

        task_in = TaskCreate(
            title="Add Participant Task",
            description="Test description",
            difficulty="EASY",
            reward_total_tokens=100,
            openings=2,
            created_by=creator.id,
        )
        task = crud.create_task(session=db, task_create=task_in)

        r = client.put(
            f"{settings.API_V1_STR}/task/{task.id}/participants/{participant.id}",
            headers=superuser_token_headers,
        )
        assert r.status_code == 200
        updated_task = r.json()
        assert len(updated_task["participants"]) > 0
