# Donna Token Project - Complete Setup Guide

*Contributions by Gustavo Flores*

This comprehensive guide covers everything you need to set up, develop, and deploy the Donna Token project.

## Table of Contents

1. [Quick Start](#quick-start)
2. [Prerequisites](#prerequisites)
3. [Automated Setup](#automated-setup)
4. [Manual Setup](#manual-setup)
5. [Environment Variables](#environment-variables)
6. [Project Structure](#project-structure)
7. [Development Workflow](#development-workflow)
8. [Available Commands](#available-commands)
9. [Testing](#testing)
10. [Troubleshooting](#troubleshooting)
11. [Deployment](#deployment)

---

## Quick Start

The fastest way to get started is using the automated setup scripts:

### Windows (PowerShell)

```powershell
.\scripts\setup.ps1
```

### macOS/Linux (Bash)

```bash
./scripts/setup.sh
```

These scripts will:
- Check prerequisites
- Create `.env` file with generated secrets
- Install backend dependencies
- Install frontend dependencies
- Start Docker services
- Play a completion sound notification

---

## Prerequisites

Before setting up the project, ensure you have the following installed:

### Required

- **Docker** (v20.10+) and **Docker Compose** (v2.0+)
  - [Install Docker Desktop](https://www.docker.com/products/docker-desktop)
  - Verify: `docker --version` and `docker compose version`

- **Node.js** (v18+) and **npm** (v9+)
  - [Install Node.js](https://nodejs.org/)
  - Verify: `node --version` and `npm --version`

- **Python** (v3.10+)
  - [Install Python](https://www.python.org/downloads/)
  - Verify: `python --version` or `python3 --version`

### Recommended

- **uv** - Fast Python package manager
  - [Install uv](https://docs.astral.sh/uv/)
  - Verify: `uv --version`

- **Git** - Version control
  - [Install Git](https://git-scm.com/)
  - Verify: `git --version`

---

## Automated Setup

### Windows Setup Script

The PowerShell script (`scripts/setup.ps1`) provides automated setup with sound notifications.

**Usage:**

```powershell
# Full setup
.\scripts\setup.ps1

# Skip Docker services
.\scripts\setup.ps1 -SkipDocker

# Skip frontend setup
.\scripts\setup.ps1 -SkipFrontend

# Skip backend setup
.\scripts\setup.ps1 -SkipBackend

# Skip sound notification
.\scripts\setup.ps1 -SkipSound
```

**Features:**
- Checks all prerequisites
- Creates `.env` file with auto-generated secrets
- Installs backend dependencies (uv or pip)
- Installs frontend dependencies (npm)
- Generates frontend API client
- Starts Docker Compose services
- Plays completion sound notification

### macOS/Linux Setup Script

The Bash script (`scripts/setup.sh`) provides the same functionality for Unix-like systems.

**Usage:**

```bash
# Make executable (first time only)
chmod +x scripts/setup.sh

# Full setup
./scripts/setup.sh

# Skip Docker services
./scripts/setup.sh --skip-docker

# Skip frontend setup
./scripts/setup.sh --skip-frontend

# Skip backend setup
./scripts/setup.sh --skip-backend

# Skip sound notification
./scripts/setup.sh --skip-sound
```

### Sound Notifications

The setup scripts play a sound notification when setup completes. Priority order:

1. **Custom sound**: `scripts/sounds/setup_complete.wav` (highest priority)
2. **Downloaded notification sounds**: `scripts/sounds/notification.wav` or `notification.mp3`
3. **System sounds**: Windows system notification sounds (Windows) or macOS system sounds
4. **Console beeps**: Terminal beep (final fallback)

**Test sound notification:**

```powershell
# Windows
.\scripts\test-sound.ps1

# macOS/Linux
./scripts/test-sound.sh
```

---

## Manual Setup

If you prefer to set up manually or need to troubleshoot, follow these steps:

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd donna-token-project-dev-basicendpoints
```

### Step 2: Create Environment File

Create a `.env` file in the project root:

```bash
# Copy from template or create new
cp .env.example .env  # if exists
# OR create manually
```

**Required environment variables:**

```env
# Environment Configuration
ENVIRONMENT=local
DOMAIN=localhost
STACK_NAME=donna-token-local
PROJECT_NAME=Donna Token

# Security (generate with: python -c "import secrets; print(secrets.token_urlsafe(32))")
SECRET_KEY=<generate-secret-key>
FIRST_SUPERUSER=admin@example.com
FIRST_SUPERUSER_PASSWORD=<generate-secret-password>

# Database
POSTGRES_SERVER=db
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<generate-secret-password>
POSTGRES_DB=app

# CORS
BACKEND_CORS_ORIGINS=http://localhost:5173,http://localhost:3000
FRONTEND_HOST=http://localhost:5173

# SMTP (for local development, uses MailCatcher)
SMTP_HOST=mailcatcher
SMTP_PORT=1025
SMTP_TLS=false
SMTP_USER=
SMTP_PASSWORD=
EMAILS_FROM_EMAIL=noreply@example.com
EMAILS_FROM_NAME=Donna Token

# Docker Images
DOCKER_IMAGE_BACKEND=donna-token-backend
DOCKER_IMAGE_FRONTEND=donna-token-frontend
TAG=latest

# Optional
SENTRY_DSN=
```

**Generate secret keys:**

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Run this command multiple times to generate different keys for `SECRET_KEY`, `POSTGRES_PASSWORD`, and `FIRST_SUPERUSER_PASSWORD`.

### Step 3: Setup Backend

```bash
cd backend

# Using uv (recommended)
uv sync

# OR using pip
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"

# Activate virtual environment (if using uv)
source .venv/bin/activate  # Linux/macOS
# OR
.venv\Scripts\activate  # Windows
```

### Step 4: Setup Frontend

```bash
cd frontend

# Install dependencies
npm install

# Generate API client (requires backend to be running)
npm run generate-client
```

### Step 5: Start Docker Services

```bash
# From project root
cd ..

# Create traefik-public network (for local dev)
docker network create traefik-public

# Start services
docker compose up -d

# Check status
docker compose ps

# View logs
docker compose logs -f
```

### Step 6: Verify Setup

Open your browser and verify:

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs
- **Adminer (Database)**: http://localhost:8080
- **MailCatcher**: http://localhost:1080

---

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `ENVIRONMENT` | Environment type | `local`, `staging`, `production` |
| `DOMAIN` | Base domain | `localhost` or `example.com` |
| `STACK_NAME` | Docker stack name | `donna-token-local` |
| `SECRET_KEY` | Secret key for JWT tokens | Generated secret |
| `FIRST_SUPERUSER` | Admin email | `admin@example.com` |
| `FIRST_SUPERUSER_PASSWORD` | Admin password | Generated secret |
| `POSTGRES_SERVER` | Database host | `db` |
| `POSTGRES_PORT` | Database port | `5432` |
| `POSTGRES_USER` | Database user | `postgres` |
| `POSTGRES_PASSWORD` | Database password | Generated secret |
| `POSTGRES_DB` | Database name | `app` |

### Optional Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PROJECT_NAME` | Project name | `Donna Token` |
| `BACKEND_CORS_ORIGINS` | CORS origins | `http://localhost:5173` |
| `FRONTEND_HOST` | Frontend URL | `http://localhost:5173` |
| `SMTP_HOST` | SMTP server | `mailcatcher` (local) |
| `SMTP_PORT` | SMTP port | `1025` (local) |
| `SMTP_USER` | SMTP username | Empty |
| `SMTP_PASSWORD` | SMTP password | Empty |
| `EMAILS_FROM_EMAIL` | From email | `noreply@example.com` |
| `SENTRY_DSN` | Sentry DSN | Empty |

---

## Project Structure

```
donna-token-project-dev-basicendpoints/
├── backend/                 # FastAPI backend
│   ├── app/
│   │   ├── api/           # API routes
│   │   ├── core/          # Core configuration
│   │   ├── crud/          # CRUD operations
│   │   ├── models/        # SQLModel models
│   │   ├── guards/        # Permission guards
│   │   └── main.py        # Application entry point
│   ├── alembic/           # Database migrations
│   ├── scripts/           # Backend scripts
│   ├── tests/             # Backend tests
│   └── pyproject.toml     # Python dependencies
├── frontend/              # React frontend
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── routes/       # Application routes
│   │   ├── hooks/        # Custom hooks
│   │   └── client/       # Generated API client
│   ├── tests/            # Frontend tests (Playwright)
│   └── package.json      # Node dependencies
├── scripts/               # Project scripts
│   ├── setup.ps1         # Windows setup script
│   ├── setup.sh          # macOS/Linux setup script
│   ├── test-sound.ps1    # Windows sound test
│   ├── test-sound.sh     # macOS/Linux sound test
│   └── sounds/           # Sound notification files
├── docker-compose.yml     # Docker Compose configuration
├── docker-compose.override.yml  # Local development overrides
└── .env                   # Environment variables (create this)
```

---

## Development Workflow

### Starting Development

1. **Start Docker services:**

```bash
docker compose watch
```

This starts all services with hot-reload enabled.

2. **Run backend locally (optional):**

```bash
cd backend
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
fastapi dev app/main.py
```

3. **Run frontend locally (optional):**

```bash
cd frontend
npm run dev
```

### Backend Development

**Create database migrations:**

```bash
# Enter backend container
docker compose exec backend bash

# Create migration
alembic revision --autogenerate -m "Description of changes"

# Apply migration
alembic upgrade head
```

**Run backend tests:**

```bash
# From project root
cd backend
bash scripts/test.sh

# OR from Docker container
docker compose exec backend bash scripts/tests-start.sh
```

**Code formatting and linting:**

```bash
cd backend
bash scripts/format.sh
bash scripts/lint.sh
```

### Frontend Development

**Generate API client:**

```bash
# From project root
./scripts/generate-client.sh

# OR manually
cd backend
python -c "import app.main; import json; print(json.dumps(app.main.app.openapi()))" > ../openapi.json
cd ../frontend
npm run generate-client
```

**Run frontend tests:**

```bash
cd frontend
npx playwright test

# UI mode
npx playwright test --ui
```

**Code formatting:**

```bash
cd frontend
npm run lint
```

---

## Available Commands

### Docker Compose Commands

```bash
# Start all services
docker compose up -d

# Start with watch mode (hot-reload)
docker compose watch

# Stop all services
docker compose down

# Stop and remove volumes
docker compose down -v

# View logs
docker compose logs -f

# View logs for specific service
docker compose logs -f backend

# Check status
docker compose ps

# Restart service
docker compose restart backend
```

### Backend Commands

```bash
# Install dependencies
cd backend
uv sync  # or pip install -e ".[dev]"

# Run development server
fastapi dev app/main.py

# Run tests
bash scripts/test.sh

# Format code
bash scripts/format.sh

# Lint code
bash scripts/lint.sh

# Database migrations
alembic revision --autogenerate -m "Description"
alembic upgrade head
```

### Frontend Commands

```bash
# Install dependencies
cd frontend
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Generate API client
npm run generate-client

# Run tests
npx playwright test

# Lint code
npm run lint
```

### Project Scripts

```bash
# Setup (Windows)
.\scripts\setup.ps1

# Setup (macOS/Linux)
./scripts/setup.sh

# Test sound (Windows)
.\scripts\test-sound.ps1

# Test sound (macOS/Linux)
./scripts/test-sound.sh

# Generate frontend client
./scripts/generate-client.sh

# Run tests
./scripts/test.sh
```

---

## Testing

### Backend Tests

Backend tests use **Pytest**:

```bash
cd backend
bash scripts/test.sh

# With coverage
pytest --cov=app --cov-report=html

# View coverage report
open htmlcov/index.html  # macOS
start htmlcov/index.html  # Windows
```

### Frontend Tests

Frontend tests use **Playwright**:

```bash
cd frontend

# Run all tests
npx playwright test

# Run in UI mode
npx playwright test --ui

# Run specific test
npx playwright test login.spec.ts

# Run with browser visible
npx playwright test --headed
```

### End-to-End Testing

1. Start Docker services:

```bash
docker compose up -d --wait backend
```

2. Run Playwright tests:

```bash
cd frontend
npx playwright test
```

3. Clean up:

```bash
docker compose down -v
```

---

## Troubleshooting

### Common Issues

#### Docker Issues

**Problem:** Docker services won't start

**Solutions:**
- Check Docker is running: `docker ps`
- Check ports are available: `netstat -an | grep 8000` (or equivalent)
- Remove old containers: `docker compose down -v`
- Check logs: `docker compose logs`

**Problem:** Database connection errors

**Solutions:**
- Wait for database to be ready (can take 30+ seconds)
- Check database logs: `docker compose logs db`
- Verify `.env` file has correct database credentials
- Restart services: `docker compose restart`

#### Backend Issues

**Problem:** Import errors or missing dependencies

**Solutions:**
```bash
cd backend
uv sync  # or pip install -e ".[dev]"
```

**Problem:** Migration errors

**Solutions:**
```bash
# Enter backend container
docker compose exec backend bash

# Check current migration
alembic current

# Upgrade to head
alembic upgrade head

# If stuck, check migration files in alembic/versions/
```

#### Frontend Issues

**Problem:** API client not generated

**Solutions:**
```bash
# Ensure backend is running
docker compose up -d backend

# Generate client
./scripts/generate-client.sh
```

**Problem:** CORS errors

**Solutions:**
- Check `BACKEND_CORS_ORIGINS` in `.env`
- Ensure frontend URL is included
- Restart backend: `docker compose restart backend`

#### Sound Notification Issues

**Problem:** Sound doesn't play

**Solutions:**
- Test sound: `.\scripts\test-sound.ps1` (Windows) or `./scripts/test-sound.sh` (macOS/Linux)
- Check file exists: `Test-Path scripts\sounds\setup_complete.wav` (Windows)
- Check volume is up
- Use WAV format for best compatibility
- Check file permissions

### Getting Help

1. Check logs: `docker compose logs -f`
2. Review this guide
3. Check [development.md](./development.md) for more details
4. Check [deployment.md](./deployment.md) for deployment issues

---

## Deployment

For production deployment, see [deployment.md](./deployment.md).

### Key Differences for Production

1. **Environment variables:**
   - Set `ENVIRONMENT=production`
   - Use production domain
   - Configure real SMTP server
   - Use strong secrets

2. **Docker Compose:**
   ```bash
   docker compose -f docker-compose.yml up -d
   ```
   (Don't use `docker-compose.override.yml` in production)

3. **Security:**
   - Change all default passwords
   - Use HTTPS
   - Configure CORS properly
   - Set up monitoring (Sentry)

4. **Database:**
   - Use managed database service
   - Regular backups
   - Connection pooling

---

## Additional Resources

- [Backend README](./backend/README.md) - Backend-specific documentation
- [Frontend README](./frontend/README.md) - Frontend-specific documentation
- [Development Guide](./development.md) - Detailed development workflow
- [Deployment Guide](./deployment.md) - Production deployment instructions
- [Main README](./README.md) - Project overview

---

## Quick Reference

### Access URLs (Local Development)

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Docs (Swagger)**: http://localhost:8000/docs
- **API Docs (ReDoc)**: http://localhost:8000/redoc
- **Adminer**: http://localhost:8080
- **MailCatcher**: http://localhost:1080

### Default Credentials

- **Email**: `admin@example.com`
- **Password**: Check `.env` file (`FIRST_SUPERUSER_PASSWORD`)

### Useful Commands

```bash
# Quick restart
docker compose restart

# View all logs
docker compose logs -f

# Clean everything
docker compose down -v
docker system prune -a

# Rebuild and restart
docker compose up -d --build
```

---

*Last updated: 2024*
*Contributions by Gustavo Flores*

