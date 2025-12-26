"""
Role-Based Access Control (RBAC) System

Roles hierarchy (from highest to lowest):
1. SUPER_ADMIN - Full system access, can manage admins
2. ADMIN - System administration, user management, task management
3. MANAGER - Can manage teams and confirm task completions
4. TEAM_MANAGER - Can manage their own team
5. USER/WORKER - Standard user, can join tasks and view own data
"""

from enum import Enum
from typing import List


class UserRole(str, Enum):
    """User role enumeration"""
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    MANAGER = "MANAGER"
    TEAM_MANAGER = "TEAM_MANAGER"
    USER = "USER"
    WORKER = "WORKER"  # Alias for USER, kept for backward compatibility
    OWNER = "OWNER"  # Legacy role, maps to SUPER_ADMIN


# Role hierarchy for permission checking
ROLE_HIERARCHY = {
    UserRole.SUPER_ADMIN: 5,
    UserRole.OWNER: 5,  # OWNER is equivalent to SUPER_ADMIN
    UserRole.ADMIN: 4,
    UserRole.MANAGER: 3,
    UserRole.TEAM_MANAGER: 2,
    UserRole.USER: 1,
    UserRole.WORKER: 1,
}


# Role mapping for backward compatibility
ROLE_MAPPING = {
    "OWNER": UserRole.SUPER_ADMIN.value,
    "WORKER": UserRole.USER.value,
}

# Default role for new users
DEFAULT_ROLE = UserRole.USER


def normalize_role(role: str) -> str:
    """Normalize legacy roles to new role system"""
    return ROLE_MAPPING.get(role.upper(), role.upper())


def has_role_or_higher(user_role: str, required_role: UserRole) -> bool:
    """
    Check if user has the required role or a higher role in the hierarchy.
    
    Args:
        user_role: The user's current role (string)
        required_role: The minimum required role
        
    Returns:
        True if user has required role or higher
    """
    # Normalize legacy roles
    normalized_role = normalize_role(user_role)
    
    try:
        user_role_enum = UserRole(normalized_role)
    except ValueError:
        # If role doesn't exist, treat as lowest level
        user_level = 0
    else:
        user_level = ROLE_HIERARCHY.get(user_role_enum, 0)
    
    required_level = ROLE_HIERARCHY.get(required_role, 0)
    return user_level >= required_level


def is_super_admin(user_role: str) -> bool:
    """Check if user is a super admin (including legacy OWNER role)"""
    normalized = normalize_role(user_role)
    return normalized == UserRole.SUPER_ADMIN.value


def is_admin(user_role: str) -> bool:
    """Check if user is an admin (super admin or admin, including legacy OWNER)"""
    normalized = normalize_role(user_role)
    return normalized in [UserRole.SUPER_ADMIN.value, UserRole.ADMIN.value]


def is_manager(user_role: str) -> bool:
    """Check if user is a manager (super admin, admin, or manager)"""
    return has_role_or_higher(user_role, UserRole.MANAGER)


def is_team_manager(user_role: str) -> bool:
    """Check if user is a team manager or higher"""
    return has_role_or_higher(user_role, UserRole.TEAM_MANAGER)


def can_manage_users(user_role: str) -> bool:
    """Check if user can manage other users"""
    return is_admin(user_role)


def can_manage_teams(user_role: str) -> bool:
    """Check if user can manage teams"""
    return has_role_or_higher(user_role, UserRole.MANAGER)


def can_create_tasks(user_role: str) -> bool:
    """Check if user can create tasks - TEAM_MANAGER, MANAGER, ADMIN, and SUPER_ADMIN can create tasks"""
    return has_role_or_higher(user_role, UserRole.TEAM_MANAGER)


def can_confirm_completions(user_role: str) -> bool:
    """Check if user can confirm task completions"""
    return has_role_or_higher(user_role, UserRole.MANAGER)


def can_view_reports(user_role: str) -> bool:
    """Check if user can view reports"""
    return has_role_or_higher(user_role, UserRole.ADMIN)


def get_allowed_roles() -> List[str]:
    """Get list of all valid role strings"""
    return [role.value for role in UserRole]

