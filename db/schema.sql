CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'MANAGER','WORKER')),
    team_id INTEGER REFERENCES teams(id),
    status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE', 'PENDING')),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW() 
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);

CREATE TABLE teams (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    manager_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_teams_manager_id ON teams(manager_id);

CREATE TABLE tasks (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    required_skills TEXT,
    difficulty TEXT CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
    reward_total_tokens INTEGER NOT NULL,
    openings INTEGER NOT NULL CHECK (openings > 0),
    status TEXT NOT NULL CHECK (status IN ('TO_START', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED')),
    created_by INTEGER NOT NULL REFERENCES users(id),
    deadline TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_created_by ON tasks(created_by);

CREATE TABLE task_participants (
    id SERIAL PRIMARY KEY,
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('JOINED', 'SUBMITTED', 'CONFIRMED', 'REJECTED')),
    joined_at TIMESTAMP DEFAULT NOW(),
    submitted_at TIMESTAMP,
    confirmed_at TIMESTAMP,
    completion_image_path TEXT,
    reward_tokens_awarded INTEGER,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE task_participants
ADD CONSTRAINT unique_task_user UNIQUE (task_id, user_id);

CREATE INDEX idx_tp_task_id ON task_participants(task_id);
CREATE INDEX idx_tp_user_id ON task_participants(user_id);
CREATE INDEX idx_tp_status ON task_participants(status);


CREATE TABLE reward_transactions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    task_id INTEGER NOT NULL REFERENCES tasks(id),
    amount_tokens INTEGER NOT NULL,
    month TEXT NOT NULL,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('EARNED', 'SPENT', 'BONUS')),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rt_month ON reward_transactions(month);
CREATE INDEX idx_rt_user_id ON reward_transactions(user_id);