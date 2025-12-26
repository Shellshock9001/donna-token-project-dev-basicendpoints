Donna Token Backend Design and Responsibilities Report
1. Purpose and Scope
This document defines the backend architecture, responsibilities, and detailed design for the Donna Token project. It focuses exclusively on the backend services implemented in Python and the database layer. The primary backend engineers are Nathaniel and Daniel, with Ronit dedicated to database schema design and data-layer responsibilities.
The goal is to provide a professional, high-level and detailed blueprint that can be implemented directly by the engineering team with clear ownership and technical direction.
2. High-Level Backend Architecture
Technology Stack (Backend):
- Language: Python
- Framework: FastAPI or Flask (FastAPI recommended for typing and performance)
- API Style: RESTful JSON APIs
- Authentication: Email and password with role-based access control (RBAC)
- Storage: PostgreSQL database (designed and maintained by Ronit)
- File Storage: Image uploads stored in object storage or filesystem with paths referenced in the database
Architecture Overview:
- The backend exposes REST APIs to the frontend and any internal tools.
- The backend is stateless; user state is represented by tokens or secure sessions.
- Business logic is contained in service layers, separate from routing and data access code.
- The database layer provides a clean interface for queries, inserts, updates, and reports.
3. Roles and Permissions (Backend Perspective)
The backend must enforce strict role-based access control for the following roles:
- Owner: Can set token amounts for tasks and view high-level reports.
- Admin: Manages users (approval/invitation), can create and manage tasks.
- Manager: Confirms task completion for users in their team; this confirmation drives token allocation.
- Worker (General User): Can join tasks, upload completion evidence (image), and view personal dashboard.
Backend responsibilities for RBAC:
- Attach a role field to each authenticated user.
- Implement middleware or decorators to check role permissions per endpoint.
- Ensure that critical actions (token allocation, task creation, completion confirmation) are only accessible to authorized roles.
4. Data Model (Conceptual – Database Layer for Ronit)
Ronit will be responsible for designing and implementing the physical database schema. Below is the conceptual model that must be supported by the backend.
Core Entities:
1. User
   - id (primary key)
   - name
   - email
   - password_hash
   - role (OWNER, ADMIN, MANAGER, WORKER)
   - team_id (optional, to link to team or manager mapping)
   - status (PENDING, ACTIVE, INACTIVE)
   - created_at, updated_at
2. Task
   - id (primary key)
   - title
   - description
   - required_skills (could be a text or related table)
   - difficulty (optional: EASY, MEDIUM, HARD)
   - reward_total_tokens (amount set by Owner or Admin)
   - openings (maximum number of participants allowed)
   - status (TO_START, IN_PROGRESS, COMPLETED, ARCHIVED)
   - created_by (User id)
   - deadline (optional)
   - created_at, updated_at
3. TaskParticipant
   - id (primary key)
   - task_id (Task id)
   - user_id (User id)
   - status (JOINED, SUBMITTED, CONFIRMED, REJECTED)
   - joined_at
   - submitted_at (when user submits completion evidence)
   - confirmed_at (when manager confirms completion)
   - completion_image_path (reference to uploaded image)
   - reward_tokens_awarded (numeric, nullable until confirmed and distributed)
4. RewardTransaction
   - id (primary key)
   - user_id (User id)
   - task_id (Task id)
   - amount_tokens
   - month (YYYY-MM) for reporting
   - created_at
5. Team (Optional, if needed to map managers and interns)
   - id (primary key)
   - name
   - manager_id (User id)
   - created_at
Ronit must also implement indexes, foreign keys, and constraints to support the business rules, for example:
- Foreign keys between TaskParticipant and User/Task.
- Unique constraints to prevent a user from joining the same task multiple times.
- Indexes on task status, user_id, and month for reporting queries.
5. Backend Responsibilities – Nathaniel and Daniel
Nathaniel and Daniel will jointly implement the backend service in Python. Their combined responsibilities cover API design, business logic, integration with the database (via an ORM), file upload handling, and enforcement of the business rules described below.
5.1 Functional Modules
The backend is divided into the following primary modules:
- Authentication and User Management
- Task Management
- Task Participation and Completion Flow
- Token Distribution and Fail-safe Logic
- Owner Reporting and Dashboards
- File Upload and Evidence Handling
5.2 Authentication and User Management
Core requirements:
- Allow users to register with email and password.
- Default new users to status PENDING until approved by an Admin.
- Implement login endpoint that issues a secure token or session.
- Provide endpoints for Admins to approve or reject users.
- Support role assignment (Owner, Admin, Manager, Worker).
Example endpoints:
- POST /auth/register – user registration
- POST /auth/login – user login and token issuance
- GET /users/pending – list of users awaiting approval (Admin only)
- POST /users/{id}/approve – approve a user (Admin only)
- POST /users/{id}/reject – reject a user (Admin only)
5.3 Task Management
Core requirements:
- Admins and Owners can create tasks with titles, descriptions, deadlines, and reward tokens.
- Owners can set or adjust the reward_total_tokens for each task.
- Tasks have statuses: TO_START, IN_PROGRESS, COMPLETED, ARCHIVED.
- Only Admins and Owners can modify task definitions.
Example endpoints:
- POST /tasks – create a new task (Admin/Owner)
- GET /tasks – list tasks with filters (status, skill, deadline)
- GET /tasks/{id} – detailed task view
- PATCH /tasks/{id} – update task details (Admin/Owner)
- PATCH /tasks/{id}/reward – update reward_total_tokens (Owner only)
5.4 Task Participation and Completion Flow
This module handles the logic of joining tasks, submitting completions, and confirming completion. It must strictly enforce the fail-safe rules for token distribution.
Key Rules:
- A user can join a task only if openings are available and the user is ACTIVE.
- When a user joins, a TaskParticipant record is created with status JOINED.
- Users must upload a completion image when they submit their work.
- Submission sets status to SUBMITTED and stores the image path.
- The Team Manager must explicitly confirm completion by clicking a confirmation button.
- Once confirmed, the participant status becomes CONFIRMED.
Example endpoints:
- POST /tasks/{id}/join – join a task (Worker)
- POST /tasks/{id}/submit – submit completion with image upload (Worker)
- POST /participants/{participant_id}/confirm – manager confirms completion (Manager role)
- POST /participants/{participant_id}/reject – manager rejects completion (Manager role)
5.5 Token Distribution and Fail-safe Logic
This is a critical area of the backend. The rules for token distribution are as follows:
- If no enrolled participants complete the task (no CONFIRMED status), no tokens are awarded at all.
- If only some participants complete the task (CONFIRMED), only those confirmed participants receive tokens.
- Tokens must be distributed equally among confirmed participants only.
- The confirmation from the Team Manager is mandatory; without it, no tokens are allocated for that participant.
Suggested implementation flow when finalizing a task:
- Check all TaskParticipant entries for the task.
- Filter to those with status CONFIRMED.
- If the number of confirmed participants is zero, do not create any RewardTransaction records.
- If there are one or more confirmed participants:
   - Calculate each participant’s share as: reward_total_tokens / number_of_confirmed_participants.
   - Create a RewardTransaction entry for each confirmed participant with that amount.
   - Write the month (YYYY-MM) into the RewardTransaction for reporting.
   - Update TaskParticipant.reward_tokens_awarded for each confirmed participant.
- Mark the task status as COMPLETED if all necessary conditions are met.
Example endpoint:
- POST /tasks/{id}/finalize – finalize task and trigger token distribution (Admin/Owner)
5.6 Owner Reporting and Dashboards
The Owner has a dedicated view that provides visibility into task statuses and token distribution.
Backend responsibilities for Owner reporting:
- Provide a list of all tasks grouped by status: TO_START, IN_PROGRESS, COMPLETED.
- Provide month-wise aggregated tokens collected per user.
- Ensure reporting queries are efficient and indexed appropriately.
Example endpoints:
- GET /owner/tasks/overview – returns counts and lists of tasks by status.
- GET /owner/users/tokens?month=YYYY-MM – returns tokens per user for a given month.
- GET /owner/users/tokens/history – returns token history grouped by month per user.
5.7 File Upload and Evidence Handling
Each participant is required to upload an image as evidence of task completion. The backend must safely accept, store, and reference these files.
Backend tasks:
- Implement an endpoint that accepts multipart/form-data for image uploads.
- Validate file size and type (only images: jpg, png, etc.).
- Store the file in a configured storage location (e.g., cloud bucket or server filesystem).
- Save the file path or URL in TaskParticipant.completion_image_path.
- Enforce that submission (status SUBMITTED) is only valid if an image path is present.
Example endpoint:
- POST /tasks/{id}/submit – accepts image and marks participant as SUBMITTED
6. Database Responsibilities – Ronit
Ronit is responsible for the database design, implementation, and optimization. His work will directly support the backend developed by Nathaniel and Daniel.
Key responsibilities:
- Design and create PostgreSQL schema based on the conceptual model.
- Implement migrations (for example, using Alembic if SQLAlchemy is used).
- Add foreign keys, constraints, and indexes to enforce business rules.
- Optimize queries used by reporting endpoints (especially monthly token aggregation).
- Provide database views or materialized views if needed for Owner dashboards.
Specific focus areas:
- Ensuring referential integrity between Users, Tasks, TaskParticipants, and RewardTransactions.
- Designing efficient queries for listing tasks per status.
- Designing queries for aggregating tokens per user per month.
- Supporting fast retrieval of participants and their completion status for a given task.
7. Security and Validation
The backend must be implemented with strong security and input validation to protect user data and ensure system integrity.
- Hash all passwords using a secure algorithm such as bcrypt or Argon2.
- Use HTTPS in production to protect credentials and tokens in transit.
- Validate all input payloads with schemas (for example, Pydantic models for FastAPI).
- Enforce role checks for sensitive operations such as task creation, reward distribution, and confirmations.
- Implement rate limiting or basic protections on authentication endpoints.
8. Implementation Plan for Backend Team
Suggested sequence of work for Nathaniel and Daniel:
- Set up project structure, environment, and core dependencies in Python.
- Integrate database models provided by Ronit using an ORM such as SQLAlchemy.
- Implement authentication and user management endpoints.
- Implement core task CRUD operations and role-based access checks.
- Implement task participation (join, submit with image upload, confirm).
- Implement token distribution logic and finalize task workflow.
- Implement Owner dashboards and reporting endpoints.
- Add tests (unit and integration) for critical paths including fail-safe token behavior.
- Optimize performance and work with Ronit on SQL and indexing.
This plan gives clear backend ownership to Nathaniel and Daniel while assigning database-focused tasks to Ronit. It respects the business rules about token distribution, manager confirmation, and Owner visibility into the system.
