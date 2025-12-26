"""
Script to fix users with mismatched status and is_active fields.
Run this to fix existing data in the database.
"""
import sys
from sqlmodel import Session, select

# Add the app directory to the path
sys.path.insert(0, "/app")

from app.core.db import engine
from app.models import User

def fix_user_sync():
    """Fix all users with mismatched status and is_active"""
    with Session(engine) as session:
        # Get all users
        statement = select(User)
        users = session.exec(statement).all()
        
        fixed_count = 0
        for user in users:
            needs_fix = False
            
            if user.status == "ACTIVE" and not user.is_active:
                print(f"[FIX] User {user.email}: status=ACTIVE but is_active=False, fixing...")
                user.is_active = True
                needs_fix = True
            elif user.status in ["INACTIVE", "PENDING"] and user.is_active:
                print(f"[FIX] User {user.email}: status={user.status} but is_active=True, fixing...")
                user.is_active = False
                needs_fix = True
            
            if needs_fix:
                session.add(user)
                fixed_count += 1
        
        if fixed_count > 0:
            session.commit()
            print(f"[FIX] Fixed {fixed_count} users")
        else:
            print("[FIX] No users needed fixing")
        
        # Verify fixes
        print("\n[VERIFY] Current user statuses:")
        for user in users:
            session.refresh(user)
            print(f"  {user.email}: status={user.status}, is_active={user.is_active}")

if __name__ == "__main__":
    fix_user_sync()

