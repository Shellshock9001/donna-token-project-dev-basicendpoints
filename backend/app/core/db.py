from sqlmodel import Session, create_engine, select

from app import crud
from app.core.config import settings
from app.core.roles import UserRole
from app.models import User, UserCreate

engine = create_engine(str(settings.SQLALCHEMY_DATABASE_URI))


# make sure all SQLModel models are imported (app.models) before initializing DB
# otherwise, SQLModel might fail to initialize relationships properly
# for more details: https://github.com/fastapi/full-stack-fastapi-template/issues/28


def init_db(session: Session) -> None:
    # Tables should be created with Alembic migrations
    # But if you don't want to use migrations, create
    # the tables un-commenting the next lines
    # from sqlmodel import SQLModel

    # This works because the models are already imported and registered from app.models
    # SQLModel.metadata.create_all(engine)

    user = session.exec(
        select(User).where(User.email == settings.FIRST_SUPERUSER)
    ).first()
    if not user:
        user_in = UserCreate(
            email=settings.FIRST_SUPERUSER,
            password=settings.FIRST_SUPERUSER_PASSWORD,
            full_name="FirstSuperAdmin",
            role=UserRole.SUPER_ADMIN.value,
            is_superuser=True,
            status="ACTIVE",  # Admin account must always have ACTIVE status
            is_active=True,  # ACTIVE → is_active=True
        )
        user = crud.create_user(session=session, user_create=user_in)
        # CRITICAL: Ensure is_active matches status after creation
        # ACTIVE and INACTIVE can log in (is_active=True)
        user.is_active = user.status in ["ACTIVE", "INACTIVE"]
        session.add(user)
        session.commit()
        session.refresh(user)
    else:
        # Ensure existing admin account is always active (status is source of truth)
        if user.status != "ACTIVE":
            user.status = "ACTIVE"
            user.role = UserRole.SUPER_ADMIN.value
            user.is_superuser = True
        # CRITICAL: Always sync is_active from status
        # ACTIVE and INACTIVE can log in (is_active=True)
        user.is_active = user.status in ["ACTIVE", "INACTIVE"]
        session.add(user)
        session.commit()
        session.refresh(user)
