from sqlmodel import Session, select
from sqlalchemy import text
from app.core.db import engine
from app.models import User

session = Session(engine)

# Find SUSPENDED users with is_active=True
users = session.exec(select(User).where(User.status == "SUSPENDED")).all()

for user in users:
    if user.is_active:
        print(f"Fixing user {user.email}: Status={user.status}, is_active={user.is_active}")
        session.execute(
            text('UPDATE "user" SET is_active = false WHERE id = :user_id'),
            {"user_id": str(user.id)}
        )

session.commit()
print("Fixed all SUSPENDED users with is_active=True")

# Verify
user = session.exec(select(User).where(User.email == "shellshock9001@gmail.com")).first()
if user:
    print(f"Verification - {user.email}: Status={user.status}, is_active={user.is_active}")

session.close()

