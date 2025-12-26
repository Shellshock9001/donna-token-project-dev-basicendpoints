# Role-Based Access Control (RBAC) System

## Overview

The Donna Token project implements a comprehensive Role-Based Access Control (RBAC) system with hierarchical permissions. This system ensures that users can only access resources and perform actions appropriate to their role level.

## Roles Hierarchy

Roles are organized in a hierarchy from highest to lowest privilege:

1. **SUPER_ADMIN** - Full system access, can manage admins and all resources
2. **ADMIN** - System administration, user management, task management
3. **MANAGER** - Can manage teams and confirm task completions
4. **TEAM_MANAGER** - Can manage their own team
5. **USER/WORKER** - Standard user, can join tasks and view own data

### Role Levels

```
SUPER_ADMIN (Level 5)
    ↓
ADMIN (Level 4)
    ↓
MANAGER (Level 3)
    ↓
TEAM_MANAGER (Level 2)
    ↓
USER/WORKER (Level 1)
```

## Role Definitions

### SUPER_ADMIN
- **Full system access**
- Can manage all users (including other admins)
- Can create, modify, and delete any resource
- Can view all reports and analytics
- Can set token amounts for tasks
- Can approve/reject users

### ADMIN
- **System administration**
- Can manage users (approve/reject, assign roles)
- Can create and manage tasks
- Can view reports and analytics
- Cannot manage SUPER_ADMIN users

### MANAGER
- **Team and task management**
- Can manage teams
- Can confirm task completions
- Can view team reports
- Cannot manage users or create tasks

### TEAM_MANAGER
- **Own team management**
- Can manage their assigned team
- Can confirm completions for their team members
- Cannot create tasks or manage other teams

### USER/WORKER
- **Standard user**
- Can join tasks
- Can upload completion evidence
- Can view personal dashboard
- Cannot manage teams or confirm completions

## Usage in Code

### Import Roles and Permissions

```python
from app.core.roles import UserRole, has_role_or_higher, is_admin
from app.api.permissions import require_admin, require_manager
```

### Using Role-Based Dependencies

```python
from fastapi import Depends
from app.api.permissions import require_admin, require_super_admin

@router.get("/users/")
def list_users(
    current_user: CurrentUser = Depends(require_admin)
):
    # Only ADMIN or SUPER_ADMIN can access
    pass

@router.post("/users/{user_id}/promote")
def promote_user(
    user_id: uuid.UUID,
    current_user: CurrentUser = Depends(require_super_admin)
):
    # Only SUPER_ADMIN can promote users
    pass
```

### Checking Permissions in Business Logic

```python
from app.core.roles import can_create_tasks, can_manage_users

def some_business_function(user: User):
    if can_create_tasks(user.role):
        # User can create tasks
        pass
    
    if can_manage_users(user.role):
        # User can manage other users
        pass
```

## Available Permission Functions

### Role Dependencies (for FastAPI endpoints)
- `require_super_admin()` - Requires SUPER_ADMIN role
- `require_admin()` - Requires ADMIN or SUPER_ADMIN
- `require_manager()` - Requires MANAGER or higher
- `require_team_manager()` - Requires TEAM_MANAGER or higher
- `require_superuser()` - Legacy: Requires admin (backward compatibility)

### Permission Checkers (for business logic)
- `can_user_manage_users(user)` - Check if user can manage users
- `can_user_create_tasks(user)` - Check if user can create tasks
- `can_user_confirm_completions(user)` - Check if user can confirm completions
- `can_user_manage_teams(user)` - Check if user can manage teams

### Role Utilities
- `has_role_or_higher(user_role, required_role)` - Check hierarchy
- `is_admin(user_role)` - Check if admin level
- `is_super_admin(user_role)` - Check if super admin
- `normalize_role(role)` - Normalize legacy roles (OWNER → SUPER_ADMIN)

## Resource-Based Permissions

Some permissions are based on resource ownership:

- `require_task_owner()` - User must own the task OR be admin
- `require_team_owner()` - User must manage the team OR be admin
- `require_own_user_or_admin()` - User must be accessing own data OR be admin

## Backward Compatibility

The system maintains backward compatibility with legacy roles:

- `OWNER` → Maps to `SUPER_ADMIN`
- `WORKER` → Maps to `USER`

Existing code using `is_superuser` will continue to work, but new code should use role-based checks.

## Default Role

New users are assigned the `USER` role by default. In local development, users are auto-activated. In production, they require admin approval.

## Migration Notes

When updating existing users:

1. `OWNER` users should be migrated to `SUPER_ADMIN`
2. `WORKER` users can remain as `WORKER` (maps to USER) or be updated to `USER`
3. Existing `is_superuser=True` users should have role set to `ADMIN` or `SUPER_ADMIN`

## Examples

### Creating a User with Specific Role

```python
from app.core.roles import UserRole

user_create = UserCreate(
    email="manager@example.com",
    password="secure_password",
    full_name="Team Manager",
    role=UserRole.MANAGER.value,
    is_superuser=False,
)
```

### Checking Permissions in Endpoint

```python
@router.post("/tasks/")
def create_task(
    task_data: TaskCreate,
    current_user: CurrentUser = Depends(require_admin)
):
    # Only admins can create tasks
    task = crud.create_task(session=session, task_data=task_data)
    return task
```

### Conditional Logic Based on Role

```python
def get_user_dashboard(user: User):
    if has_role_or_higher(user.role, UserRole.MANAGER):
        # Show manager dashboard
        return get_manager_dashboard(user)
    else:
        # Show standard user dashboard
        return get_user_dashboard(user)
```

## Security Considerations

1. **Always check permissions on the backend** - Never rely solely on frontend checks
2. **Use role dependencies** - Prefer `Depends(require_admin)` over manual checks
3. **Validate role assignments** - Only admins should be able to assign roles
4. **Audit role changes** - Log when user roles are modified
5. **Principle of least privilege** - Assign the minimum role needed

## Future Enhancements

Potential improvements:
- Fine-grained permissions (permission-based instead of role-based)
- Role inheritance
- Custom roles per organization
- Permission groups
- Audit logging for permission checks

