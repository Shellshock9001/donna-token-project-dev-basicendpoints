import uuid
from fastapi import Depends, HTTPException, status
from sqlmodel import Session

from app.api.deps import CurrentUser, SessionDep
from app.core.roles import (
    UserRole,
    has_role_or_higher,
    is_admin,
    is_super_admin,
    can_manage_users,
    can_create_tasks,
    can_confirm_completions,
    can_manage_teams,
)
from app.guards.task import check_task_exists
from app.guards.team import check_team_exists
from app.models import Task, Team, User


# ============================================================================
# Role-Based Access Control Dependencies
# ============================================================================

def require_super_admin(current_user: CurrentUser) -> CurrentUser:
    """Require SUPER_ADMIN role and ACTIVE status"""
    if current_user.status != "ACTIVE":
        # SUSPENDED, INACTIVE, PENDING all have permissions removed
        if current_user.status == "SUSPENDED":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is suspended - permissions removed",
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive - permissions removed",
        )
    if not is_super_admin(current_user.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin access required",
        )
    return current_user


def require_admin(current_user: CurrentUser) -> CurrentUser:
    """Require ADMIN or SUPER_ADMIN role and ACTIVE status"""
    if current_user.status != "ACTIVE":
        # SUSPENDED, INACTIVE, PENDING all have permissions removed
        if current_user.status == "SUSPENDED":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is suspended - permissions removed",
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive - permissions removed",
        )
    if not is_admin(current_user.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return current_user


def require_manager(current_user: CurrentUser) -> CurrentUser:
    """Require MANAGER role or higher and ACTIVE status"""
    if current_user.status != "ACTIVE":
        # SUSPENDED, INACTIVE, PENDING all have permissions removed
        if current_user.status == "SUSPENDED":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is suspended - permissions removed",
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive - permissions removed",
        )
    if not has_role_or_higher(current_user.role, UserRole.MANAGER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Manager access required",
        )
    return current_user


def require_team_manager(current_user: CurrentUser) -> CurrentUser:
    """Require TEAM_MANAGER role or higher and ACTIVE status"""
    if current_user.status != "ACTIVE":
        # SUSPENDED, INACTIVE, PENDING all have permissions removed
        if current_user.status == "SUSPENDED":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is suspended - permissions removed",
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive - permissions removed",
        )
    if not has_role_or_higher(current_user.role, UserRole.TEAM_MANAGER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Team manager access required",
        )
    return current_user


# ============================================================================
# Legacy Support (backward compatibility)
# ============================================================================

def require_superuser(current_user: CurrentUser) -> CurrentUser:
    """Legacy: Require superuser (maps to ADMIN or SUPER_ADMIN)"""
    if not current_user.is_superuser and not is_admin(current_user.role):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin required",
        )
    return current_user


# ============================================================================
# Resource-Based Permissions
# ============================================================================

def require_task_owner(task_id: int, session: SessionDep, current_user: CurrentUser) -> Task:
    """Require user to be task owner or have TEAM_MANAGER+ privileges"""
    from app.core.roles import has_role_or_higher, UserRole
    
    task = check_task_exists(session=session, task_id=task_id)
    is_owner = task.created_by == current_user.id
    has_manager_access = has_role_or_higher(current_user.role, UserRole.TEAM_MANAGER) or current_user.is_superuser
    
    if not is_owner and not has_manager_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to modify this task",
        )
    return task


def require_team_owner(team_id: uuid.UUID, session: SessionDep, current_user: CurrentUser) -> Team:
    """Require user to be team manager or have admin privileges"""
    team = check_team_exists(session=session, team_id=team_id)
    is_manager = team.manager_id == current_user.id
    has_admin_access = is_admin(current_user.role) or current_user.is_superuser
    
    if not is_manager and not has_admin_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to modify this team",
        )
    return team


def require_own_user_or_admin(user_id: uuid.UUID, current_user: CurrentUser) -> CurrentUser:
    """Require user to access their own data or have admin privileges"""
    is_own_user = user_id == current_user.id
    has_admin_access = is_admin(current_user.role) or current_user.is_superuser
    
    if not is_own_user and not has_admin_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot access this data",
        )
    return current_user


# ============================================================================
# Permission Checkers (for use in business logic)
# ============================================================================

def can_user_manage_users(user: User) -> bool:
    """Check if user can manage other users"""
    return can_manage_users(user.role) or user.is_superuser


def can_user_create_tasks(user: User) -> bool:
    """Check if user can create tasks"""
    return can_create_tasks(user.role) or user.is_superuser


def can_user_confirm_completions(user: User) -> bool:
    """Check if user can confirm task completions"""
    return can_confirm_completions(user.role) or user.is_superuser


def can_user_manage_teams(user: User) -> bool:
    """Check if user can manage teams"""
    return can_manage_teams(user.role) or user.is_superuser
