# RBAC Migration Guide - Production Best Practices

## Current State Analysis

### Endpoints Currently Protected

**Users Endpoints:**
- `GET /users/` - Requires `require_superuser` (too restrictive - should allow ADMIN)
- `POST /users/` - Requires `require_superuser` (correct - only admins create users)
- `PATCH /users/{id}/approve` - Requires `require_superuser` (correct)
- `PATCH /users/{id}/reject` - Requires `require_superuser` (correct)

**Task Endpoints:**
- `GET /task/` - Requires `require_superuser` (too restrictive - should allow MANAGER+)
- `POST /task/` - Requires `require_superuser` (should allow ADMIN+)
- `GET /task/{id}` - Requires `require_superuser` (too restrictive - should allow all authenticated)
- `DELETE /task/{id}` - Uses `require_task_owner` (correct - owner or admin)
- `PUT /task/{id}` - Uses `require_task_owner` (correct)

**Team Endpoints:**
- `GET /teams/` - Requires `get_current_active_superuser` (too restrictive)
- `POST /teams/` - Requires `get_current_active_superuser` (should allow ADMIN+)
- `GET /teams/{id}/members` - Requires `get_current_active_superuser` (too restrictive)

## Backward Compatibility

✅ **YES - New roles CAN use existing endpoints** because:

1. **`require_superuser()` is backward compatible:**
   ```python
   def require_superuser(current_user: CurrentUser) -> CurrentUser:
       if not current_user.is_superuser and not is_admin(current_user.role):
           raise HTTPException(...)
   ```
   - Checks both `is_superuser` flag AND admin role
   - Existing users with `is_superuser=True` continue to work
   - New users with `ADMIN` or `SUPER_ADMIN` role also work

2. **Role hierarchy is respected:**
   - SUPER_ADMIN has highest privileges
   - ADMIN can do everything SUPER_ADMIN can (except manage SUPER_ADMIN)
   - Lower roles inherit permissions from higher roles

3. **Resource-based permissions check roles:**
   - `require_task_owner()` checks `is_admin(role)` OR `is_superuser`
   - `require_team_owner()` checks role hierarchy

## Production Migration Strategy

### Phase 1: Deploy RBAC System (No Breaking Changes)
✅ **Current Status** - Already done
- RBAC system deployed
- Backward compatible with existing `is_superuser` checks
- Existing endpoints continue to work
- New roles can be assigned but may have limited access

### Phase 2: Gradual Endpoint Migration (Recommended)
Update endpoints to use appropriate role levels:

**High Priority:**
1. User management endpoints → `require_admin()` (instead of `require_superuser`)
2. Task creation → `require_admin()` 
3. Task viewing → Allow all authenticated users
4. Team management → `require_manager()` or `require_admin()`

**Medium Priority:**
5. Reports → `require_admin()` or `require_manager()`
6. Task completion confirmation → `require_manager()`

**Low Priority:**
7. Fine-tune permissions based on business requirements

### Phase 3: Role Assignment (Production)
1. **Identify existing superusers:**
   ```sql
   SELECT id, email, role, is_superuser FROM users WHERE is_superuser = true;
   ```

2. **Assign appropriate roles:**
   - Primary system owner → `SUPER_ADMIN`
   - Secondary admins → `ADMIN`
   - Team leads → `MANAGER` or `TEAM_MANAGER`
   - Regular users → `USER`

3. **Migration script:**
   ```python
   # Run once to migrate existing users
   # SUPER_ADMIN users keep is_superuser=True
   # ADMIN users can have is_superuser=False but role=ADMIN
   ```

### Phase 4: Remove Legacy Checks (Future)
Once all users are migrated to roles:
- Remove `is_superuser` checks
- Use only role-based permissions
- Update database schema (optional)

## Production Best Practices

### 1. **Principle of Least Privilege**
- Assign minimum role needed for user's responsibilities
- Regular users start as `USER`
- Promote only when necessary

### 2. **Role Assignment Workflow**
```
New User Registration
    ↓
Status: PENDING, Role: USER
    ↓
Admin Reviews & Approves
    ↓
Status: ACTIVE, Role: USER (or assigned higher role if needed)
```

### 3. **Audit Logging** (Recommended)
Track role changes:
```python
# Log when roles are changed
def update_user_role(user_id, new_role, changed_by):
    log_event({
        "event": "role_changed",
        "user_id": user_id,
        "old_role": old_role,
        "new_role": new_role,
        "changed_by": changed_by,
        "timestamp": datetime.utcnow()
    })
```

### 4. **Testing Strategy**
- Test each role with all endpoints
- Verify backward compatibility
- Test role hierarchy (higher roles can access lower role endpoints)
- Test resource ownership (users can access their own resources)

### 5. **Monitoring**
- Monitor failed permission checks (403 errors)
- Alert on unexpected permission denials
- Track role distribution

### 6. **Documentation**
- Document which roles can access which endpoints
- Keep RBAC documentation updated
- Document role assignment process

## Recommended Endpoint Permissions

### User Management
- List users: `ADMIN+`
- Create user: `ADMIN+`
- Approve/reject: `ADMIN+`
- Update own profile: `Any authenticated`
- Update other users: `ADMIN+`

### Task Management
- List tasks: `Any authenticated` (or `MANAGER+` if sensitive)
- Create task: `ADMIN+`
- View task: `Any authenticated`
- Update task: `Task owner OR ADMIN+`
- Delete task: `Task owner OR ADMIN+`
- Set reward tokens: `Task owner OR ADMIN+`

### Team Management
- List teams: `MANAGER+`
- Create team: `ADMIN+`
- View team members: `Team manager OR ADMIN+`
- Add/remove members: `Team manager OR ADMIN+`

### Task Completion
- Join task: `Any authenticated`
- Submit completion: `Task participant`
- Confirm completion: `MANAGER+` (for their team) OR `ADMIN+`

## Migration Checklist

- [x] RBAC system implemented
- [x] Backward compatibility maintained
- [ ] Update user management endpoints
- [ ] Update task endpoints
- [ ] Update team endpoints
- [ ] Create role migration script
- [ ] Test all endpoints with new roles
- [ ] Update API documentation
- [ ] Deploy to staging
- [ ] Test in staging
- [ ] Deploy to production
- [ ] Migrate existing users
- [ ] Monitor for issues

## Rollback Plan

If issues arise:
1. All endpoints still work with `is_superuser` flag
2. Can temporarily set `is_superuser=True` for affected users
3. Role system doesn't break existing functionality
4. Can revert endpoint changes if needed

