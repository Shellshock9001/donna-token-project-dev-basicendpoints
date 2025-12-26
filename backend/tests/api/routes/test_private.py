from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.config import settings
from app.models import User


def test_create_user(client: TestClient, db: Session) -> None:

    import uuid
    unique_email = f"pollo_{uuid.uuid4()}@listo.com"
    r = client.post(
        f"{settings.API_V1_STR}/private/users/",
        json={
            "email": unique_email,
            "password": "password123",
            "full_name": "Pollo Listo",
        },
    )

    assert r.status_code == 200

    data = r.json()

    user = db.exec(select(User).where(User.id == data["id"])).first()

    assert user
    assert user.email.startswith("pollo_") and user.email.endswith("@listo.com")
    assert user.full_name == "Pollo Listo"
