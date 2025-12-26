#!/usr/bin/env bash

# Donna Token Project - Automated Setup Script for macOS/Linux
# This script automates the setup process for the Donna Token project

# Don't exit on error immediately - we'll handle errors explicitly
set +e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Parse arguments
SKIP_DOCKER=false
SKIP_FRONTEND=false
SKIP_BACKEND=false
SKIP_SOUND=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --skip-docker)
            SKIP_DOCKER=true
            shift
            ;;
        --skip-frontend)
            SKIP_FRONTEND=true
            shift
            ;;
        --skip-backend)
            SKIP_BACKEND=true
            shift
            ;;
        --skip-sound)
            SKIP_SOUND=true
            shift
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

SCRIPT_PATH="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_PATH/.." && pwd)"

# Verify project root exists and contains expected files
if [ ! -f "$PROJECT_ROOT/docker-compose.yml" ]; then
    echo -e "${RED}[ERROR] Could not find docker-compose.yml. Script may be in wrong location.${NC}"
    echo "Script path: $SCRIPT_PATH"
    echo "Project root: $PROJECT_ROOT"
    exit 1
fi

echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}Donna Token Project Setup${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""
echo "Script location: $SCRIPT_PATH"
echo "Project root: $PROJECT_ROOT"
echo ""

# Function to play sound notification
play_setup_sound() {
    if [ "$SKIP_SOUND" = true ]; then
        echo -e "${YELLOW}Sound notification skipped.${NC}"
        return
    fi

    echo -e "${CYAN}Playing setup completion sound...${NC}"
    
    local sound_file="$SCRIPT_PATH/sounds/setup_complete.wav"
    local notification_wav="$SCRIPT_PATH/sounds/notification.wav"
    local notification_mp3="$SCRIPT_PATH/sounds/notification.mp3"

    # Priority 1: Custom sound file
    if [ -f "$sound_file" ]; then
        echo "  Found custom sound file: $sound_file"
        # Try different audio players
        if command -v paplay >/dev/null 2>&1; then
            if paplay "$sound_file" 2>/dev/null; then
                echo -e "  ${GREEN}[OK] Played custom setup completion sound!${NC}"
                return
            fi
        elif command -v aplay >/dev/null 2>&1; then
            if aplay "$sound_file" >/dev/null 2>&1; then
                echo -e "  ${GREEN}[OK] Played custom setup completion sound!${NC}"
                return
            fi
        elif command -v afplay >/dev/null 2>&1; then
            if afplay "$sound_file" 2>/dev/null; then
                echo -e "  ${GREEN}[OK] Played custom setup completion sound!${NC}"
                return
            fi
        fi
        echo -e "  ${YELLOW}[WARN] Could not play custom sound (no audio player found)${NC}"
    else
        echo "  Custom sound file not found: $sound_file"
    fi

    # Priority 2: Downloaded notification sounds
    if [ -f "$notification_wav" ]; then
        echo "  Trying notification WAV..."
        if command -v paplay >/dev/null 2>&1; then
            paplay "$notification_wav" 2>/dev/null && echo -e "  ${GREEN}[OK] Played notification sound!${NC}" && return
        elif command -v aplay >/dev/null 2>&1; then
            aplay "$notification_wav" >/dev/null 2>&1 && echo -e "  ${GREEN}[OK] Played notification sound!${NC}" && return
        elif command -v afplay >/dev/null 2>&1; then
            afplay "$notification_wav" 2>/dev/null && echo -e "  ${GREEN}[OK] Played notification sound!${NC}" && return
        fi
    fi

    if [ -f "$notification_mp3" ]; then
        echo "  Trying notification MP3..."
        if command -v mpg123 >/dev/null 2>&1; then
            mpg123 -q "$notification_mp3" 2>/dev/null && echo -e "  ${GREEN}[OK] Played notification sound (MP3)!${NC}" && return
        elif command -v mpg321 >/dev/null 2>&1; then
            mpg321 -q "$notification_mp3" 2>/dev/null && echo -e "  ${GREEN}[OK] Played notification sound (MP3)!${NC}" && return
        elif command -v afplay >/dev/null 2>&1; then
            afplay "$notification_mp3" 2>/dev/null && echo -e "  ${GREEN}[OK] Played notification sound (MP3)!${NC}" && return
        fi
    fi

    # Priority 3: System sounds (macOS)
    if [[ "$OSTYPE" == "darwin"* ]]; then
        echo "  Trying system sounds..."
        if [ -f "/System/Library/Sounds/Glass.aiff" ]; then
            if afplay /System/Library/Sounds/Glass.aiff 2>/dev/null; then
                echo -e "  ${GREEN}[OK] Played system notification sound!${NC}"
                return
            fi
        fi
    fi

    # Priority 4: Terminal beep
    echo "  Using terminal beep..."
    echo -e "\a"
    echo -e "  ${GREEN}[OK] Played terminal beep notification!${NC}"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

# Function to check Docker Compose (handles both V1 and V2)
check_docker_compose() {
    # Try docker compose (V2)
    if docker compose version >/dev/null 2>&1; then
        local version=$(docker compose version 2>&1 | head -n 1)
        echo -e "  ${GREEN}[OK]${NC} Docker Compose : $version"
        return 0
    # Try docker-compose (V1)
    elif docker-compose version >/dev/null 2>&1; then
        local version=$(docker-compose version 2>&1 | head -n 1)
        echo -e "  ${GREEN}[OK]${NC} Docker Compose : $version"
        return 0
    else
        echo -e "  ${RED}[X]${NC} Docker Compose not found"
        return 1
    fi
}

MISSING_PREREQS=()

# Check Docker
if command_exists "docker"; then
    local version=$(docker --version 2>&1 | head -n 1)
    echo -e "  ${GREEN}[OK]${NC} Docker : $version"
else
    echo -e "  ${RED}[X]${NC} Docker not found"
    MISSING_PREREQS+=("Docker")
fi

# Check Docker Compose (special handling)
if ! check_docker_compose; then
    MISSING_PREREQS+=("Docker Compose")
fi

# Check Node.js
if command_exists "node"; then
    local version=$(node --version 2>&1 | head -n 1)
    echo -e "  ${GREEN}[OK]${NC} Node.js : $version"
else
    echo -e "  ${RED}[X]${NC} Node.js not found"
    MISSING_PREREQS+=("Node.js")
fi

# Check npm
if command_exists "npm"; then
    local version=$(npm --version 2>&1 | head -n 1)
    echo -e "  ${GREEN}[OK]${NC} npm : $version"
else
    echo -e "  ${RED}[X]${NC} npm not found"
    MISSING_PREREQS+=("npm")
fi

# Check Python
if command_exists "python3"; then
    local version=$(python3 --version 2>&1 | head -n 1)
    echo -e "  ${GREEN}[OK]${NC} Python : $version"
else
    echo -e "  ${RED}[X]${NC} Python not found"
    MISSING_PREREQS+=("Python")
fi

# Check for uv (optional but recommended)
if command_exists "uv"; then
    UV_VERSION=$(uv --version)
    echo -e "  ${GREEN}[OK]${NC} uv: $UV_VERSION"
else
    echo -e "  ${YELLOW}[WARN]${NC} uv not found (optional, but recommended for Python dependency management)"
fi

if [ ${#MISSING_PREREQS[@]} -gt 0 ]; then
    echo ""
    echo -e "${RED}Missing prerequisites: ${MISSING_PREREQS[*]}${NC}"
    echo -e "${RED}Please install the missing prerequisites and run the script again.${NC}"
    exit 1
fi

echo ""

# Check for .env file
ENV_FILE="$PROJECT_ROOT/.env"
if [ ! -f "$ENV_FILE" ]; then
    echo -e "${YELLOW}Creating .env file from template...${NC}"
    
    # Generate secret keys
    SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_urlsafe(32))")
    POSTGRES_PASSWORD=$(python3 -c "import secrets; print(secrets.token_urlsafe(32))")
    SUPERUSER_PASSWORD=$(python3 -c "import secrets; print(secrets.token_urlsafe(32))")
    
    cat > "$ENV_FILE" <<EOF
# Environment Configuration
ENVIRONMENT=local
DOMAIN=localhost
STACK_NAME=donna-token-local
PROJECT_NAME=Donna Token

# Security
SECRET_KEY=$SECRET_KEY
FIRST_SUPERUSER=admin@example.com
FIRST_SUPERUSER_PASSWORD=$SUPERUSER_PASSWORD

# Database
POSTGRES_SERVER=db
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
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
EOF
    
    echo -e "${GREEN}Created .env file with generated secrets.${NC}"
else
    echo -e "${GREEN}.env file already exists, skipping creation.${NC}"
fi

echo ""

# Setup Backend
if [ "$SKIP_BACKEND" = false ]; then
    echo -e "${YELLOW}Setting up backend...${NC}"
    BACKEND_PATH="$PROJECT_ROOT/backend"
    
    if [ ! -d "$BACKEND_PATH" ]; then
        echo -e "  ${RED}[ERROR] Backend directory not found: $BACKEND_PATH${NC}"
        exit 1
    fi
    
    cd "$BACKEND_PATH"
    
    # Install dependencies with uv if available, otherwise use pip
    if command_exists "uv"; then
        echo -e "  ${CYAN}Installing Python dependencies with uv...${NC}"
        if ! uv sync; then
            echo -e "  ${RED}[ERROR] Failed to install backend dependencies with uv${NC}"
            exit 1
        fi
        echo -e "  ${GREEN}[OK] uv sync completed${NC}"
    else
        echo -e "  ${CYAN}Installing Python dependencies with pip...${NC}"
        echo -e "  Upgrading pip...${NC}"
        # Show progress, filter warnings and verbose output
        python3 -m pip install --upgrade pip 2>&1 | grep -vE "WARNING|Using cached.*\.whl\.metadata|Using cached.*\.tar\.gz\.metadata" | while IFS= read -r line; do
            if [[ "$line" =~ (Collecting|Installing|Successfully|Requirement already|Defaulting to user) ]]; then
                echo "    $line"
            fi
        done || true
        
        echo -e "  Installing backend package (this may take a few minutes)...${NC}"
        echo -e "  Progress:${NC}"
        
        PACKAGE_COUNT=0
        LAST_PACKAGE=""
        # Show progress while installing, filter verbose cached messages completely
        python3 -m pip install -e ".[dev]" 2>&1 | grep -vE "Using cached.*\.whl\.metadata|Using cached.*\.tar\.gz\.metadata|Using cached.*\.whl$|Using cached.*\.tar\.gz$" | while IFS= read -r line || [ -n "$line" ]; do
            # Extract package name from collecting lines
            if [[ "$line" =~ ^Collecting[[:space:]]+([^\s=]+) ]]; then
                CURRENT_PACKAGE="${BASH_REMATCH[1]}"
                # Remove version specifiers
                CURRENT_PACKAGE="${CURRENT_PACKAGE%%[<>=!]*}"
                
                # Only show if it's a new package
                if [[ "$CURRENT_PACKAGE" != "$LAST_PACKAGE" ]]; then
                    PACKAGE_COUNT=$((PACKAGE_COUNT + 1))
                    echo "    [$PACKAGE_COUNT] Collecting $CURRENT_PACKAGE..."
                    LAST_PACKAGE="$CURRENT_PACKAGE"
                fi
            elif [[ "$line" =~ (Installing collected packages|Successfully installed) ]]; then
                echo -e "    ${GREEN}$line${NC}"
            elif [[ "$line" =~ "Requirement already satisfied" ]]; then
                # Only show if it's a new package
                if [[ "$line" =~ ([^\s]+) ]]; then
                    PKG="${BASH_REMATCH[1]}"
                    PKG="${PKG%%[<>=!]*}"
                    if [[ "$PKG" != "$LAST_PACKAGE" ]]; then
                        echo "    $PKG (already installed)"
                        LAST_PACKAGE="$PKG"
                    fi
                fi
            elif [[ "$line" =~ WARNING ]]; then
                # Skip the expected 'dev' extra warning
                if [[ ! "$line" =~ "does not provide the extra 'dev'" ]]; then
                    echo -e "    ${YELLOW}[WARN] $line${NC}"
                fi
            elif [[ "$line" =~ (ERROR|error|Failed|failed|Exception) ]]; then
                echo -e "    ${RED}[ERROR] $line${NC}"
            fi
        done
        PIP_EXIT_CODE=${PIPESTATUS[0]}
        
        # Show warnings separately
        PIP_WARNINGS=$(echo "$PIP_OUTPUT" | grep -i "WARNING" || true)
        if [ -n "$PIP_WARNINGS" ]; then
            echo -e "  ${YELLOW}[WARN] Installation warnings (non-critical):${NC}"
            echo "$PIP_WARNINGS" | head -n 3 | while read -r line; do
                echo -e "    ${YELLOW}$line${NC}"
            done
        fi
        
        # Check for actual errors
        PIP_ERRORS=$(echo "$PIP_OUTPUT" | grep -iE "ERROR|error|Failed|failed|Exception" | grep -v "WARNING" || true)
        if [ "$PIP_EXIT_CODE" -ne 0 ] || [ -n "$PIP_ERRORS" ]; then
            echo -e "  ${RED}[ERROR] Failed to install backend dependencies with pip${NC}"
            if [ -n "$PIP_ERRORS" ]; then
                echo -e "  Error details:${NC}"
                echo "$PIP_ERRORS" | head -n 5 | while read -r line; do
                    echo -e "    ${RED}$line${NC}"
                done
            fi
            exit 1
        fi
    fi
    
    echo -e "  ${GREEN}[OK] Backend dependencies installed${NC}"
else
    echo -e "${YELLOW}Skipping backend setup...${NC}"
fi

echo ""

# Setup Frontend
if [ "$SKIP_FRONTEND" = false ]; then
    echo -e "${YELLOW}Setting up frontend...${NC}"
    FRONTEND_PATH="$PROJECT_ROOT/frontend"
    
    if [ ! -d "$FRONTEND_PATH" ]; then
        echo -e "  ${RED}[ERROR] Frontend directory not found: $FRONTEND_PATH${NC}"
        exit 1
    fi
    
    cd "$FRONTEND_PATH"
    
    echo -e "  ${CYAN}Installing npm dependencies...${NC}"
    if ! npm install; then
        echo -e "  ${RED}[ERROR] Failed to install frontend dependencies${NC}"
        exit 1
    fi
    
    echo -e "  ${GREEN}[OK] Frontend dependencies installed${NC}"
    
    # Generate frontend client (requires backend to be running or OpenAPI spec)
    echo -e "  ${CYAN}Generating frontend API client...${NC}"
    OPENAPI_PATH="$FRONTEND_PATH/openapi.json"
    if [ -f "$OPENAPI_PATH" ]; then
        if npm run generate-client; then
            echo -e "  ${GREEN}[OK] Frontend API client generated${NC}"
        else
            echo -e "  ${YELLOW}[WARN] Failed to generate API client (non-critical)${NC}"
        fi
    else
        echo -e "  ${YELLOW}[WARN] openapi.json not found at: $OPENAPI_PATH${NC}"
        echo -e "         Run 'npm run generate-client' after backend is running.${NC}"
    fi
else
    echo -e "${YELLOW}Skipping frontend setup...${NC}"
fi

echo ""

# Start Docker services
if [ "$SKIP_DOCKER" = false ]; then
    echo -e "${YELLOW}Starting Docker services...${NC}"
    cd "$PROJECT_ROOT"
    
    # Verify docker-compose.yml exists
    if [ ! -f "$PROJECT_ROOT/docker-compose.yml" ]; then
        echo -e "  ${RED}[ERROR] docker-compose.yml not found at: $PROJECT_ROOT/docker-compose.yml${NC}"
        exit 1
    fi
    
    # Quick silent check if Docker is already running (use docker ps as it's faster)
    if docker ps >/dev/null 2>&1; then
        echo -e "  ${GREEN}[OK] Docker is already running${NC}"
    else
        echo -e "  ${YELLOW}Docker is not running. Attempting to start Docker...${NC}"
        
        # Check if Docker daemon process exists
        DOCKER_STARTED=false
        if command -v pgrep >/dev/null 2>&1; then
            if pgrep -f dockerd >/dev/null 2>&1 || pgrep -f "com.docker.backend" >/dev/null 2>&1; then
                echo -e "  ${YELLOW}Docker daemon process found but not ready. Waiting...${NC}"
                DOCKER_STARTED=true
            fi
        fi
        
        # Try to start Docker based on platform
        if [ "$DOCKER_STARTED" = false ]; then
            if [[ "$OSTYPE" == "darwin"* ]]; then
                # macOS - try to start Docker Desktop
                if [ -d "/Applications/Docker.app" ]; then
                    echo -e "  ${CYAN}Found Docker Desktop. Starting...${NC}"
                    open -a Docker
                    DOCKER_STARTED=true
                elif command -v docker-machine >/dev/null 2>&1; then
                    echo -e "  ${CYAN}Starting Docker Machine...${NC}"
                    docker-machine start default 2>/dev/null || true
                    eval "$(docker-machine env default)" 2>/dev/null || true
                    DOCKER_STARTED=true
                fi
            else
                # Linux - try to start Docker service
                if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet docker 2>/dev/null; then
                    echo -e "  ${CYAN}Docker service exists but not running. Starting...${NC}"
                    sudo systemctl start docker 2>/dev/null && DOCKER_STARTED=true || true
                elif command -v service >/dev/null 2>&1; then
                    echo -e "  ${CYAN}Starting Docker service...${NC}"
                    sudo service docker start 2>/dev/null && DOCKER_STARTED=true || true
                fi
            fi
            
            if [ "$DOCKER_STARTED" = false ]; then
                echo -e "  ${RED}[ERROR] Could not automatically start Docker${NC}"
                echo ""
                echo -e "  Please start Docker manually:" -e "${CYAN}"
                if [[ "$OSTYPE" == "darwin"* ]]; then
                    echo -e "    - Open Docker Desktop from Applications${NC}"
                    echo -e "    - Or run: open -a Docker${NC}"
                else
                    echo -e "    - Start Docker service: sudo systemctl start docker${NC}"
                    echo -e "    - Or start Docker Desktop if installed${NC}"
                fi
                echo -e "    - Wait for Docker to fully start${NC}"
                echo -e "    - Run this script again${NC}"
                exit 1
            fi
        fi
        
        # Wait for Docker to become ready (max 2 minutes)
        echo -e "  ${CYAN}Waiting for Docker daemon to be ready...${NC}"
        MAX_WAIT_TIME=120  # 2 minutes
        WAIT_INTERVAL=3     # Check every 3 seconds
        ELAPSED_TIME=0
        DOCKER_READY=false
        
        while [ $ELAPSED_TIME -lt $MAX_WAIT_TIME ]; do
            sleep $WAIT_INTERVAL
            ELAPSED_TIME=$((ELAPSED_TIME + WAIT_INTERVAL))
            
            # Use docker ps as it's faster
            if docker ps >/dev/null 2>&1; then
                echo -e "  ${GREEN}[OK] Docker daemon is ready!${NC}"
                DOCKER_READY=true
                break
            fi
            
            # Show progress every 15 seconds
            if [ $((ELAPSED_TIME % 15)) -eq 0 ]; then
                echo -e "  Still waiting... (${ELAPSED_TIME}s)" -e "${NC}"
            fi
        done
        
        if [ "$DOCKER_READY" = false ]; then
            echo -e "  ${RED}[ERROR] Docker daemon did not become ready within ${MAX_WAIT_TIME} seconds${NC}"
            echo -e "  Please ensure Docker is running and try again.${NC}"
            exit 1
        fi
    fi
    
    # Create traefik-public network if it doesn't exist (for local dev)
    echo -e "  ${CYAN}Checking traefik-public network...${NC}"
    if ! docker network inspect traefik-public >/dev/null 2>&1; then
        echo -e "  ${CYAN}Creating traefik-public network...${NC}"
        if ! docker network create traefik-public; then
            echo -e "  ${RED}[ERROR] Failed to create traefik-public network${NC}"
            exit 1
        fi
        echo -e "  ${GREEN}[OK] traefik-public network created${NC}"
    else
        echo -e "  ${GREEN}[OK] traefik-public network already exists${NC}"
    fi
    
    # Check if services are already running first
    echo -e "  ${CYAN}Checking existing Docker Compose services...${NC}"
    EXISTING_SERVICES=$(docker compose ps --services --filter "status=running" 2>/dev/null | head -n 10 || true)
    
    if [ -n "$EXISTING_SERVICES" ]; then
        echo -e "  ${GREEN}[OK] Docker Compose services are already running${NC}"
        echo "  Running services: $(echo "$EXISTING_SERVICES" | tr '\n' ' ')"
    else
        echo -e "  ${CYAN}Starting Docker Compose services...${NC}"
        echo "  Working directory: $PROJECT_ROOT"
        echo "  Running: docker compose up -d"
        
        # Try docker compose (V2) first, fallback to docker-compose (V1)
        # Use timeout to prevent hanging (60 seconds max)
        if command -v timeout >/dev/null 2>&1; then
            TIMEOUT_CMD="timeout 60"
        else
            TIMEOUT_CMD=""
        fi
        
        if $TIMEOUT_CMD docker compose up -d 2>&1 | while IFS= read -r line || [ -n "$line" ]; do
            if [[ "$line" =~ (Creating|Starting|Started|Pulling|Pulled|Updating|Updated|unchanged|already) ]]; then
                echo "    $line"
            elif [[ "$line" =~ (Error|error|Failed|failed) ]]; then
                echo -e "    ${RED}[ERROR] $line${NC}"
            fi
        done; [ ${PIPESTATUS[0]} -eq 0 ]; then
            echo -e "  ${GREEN}[OK] Docker services started${NC}"
        elif $TIMEOUT_CMD docker-compose up -d 2>&1 | while IFS= read -r line || [ -n "$line" ]; do
            if [[ "$line" =~ (Creating|Starting|Started|Pulling|Pulled|Updating|Updated|unchanged|already) ]]; then
                echo "    $line"
            elif [[ "$line" =~ (Error|error|Failed|failed) ]]; then
                echo -e "    ${RED}[ERROR] $line${NC}"
            fi
        done; [ ${PIPESTATUS[0]} -eq 0 ]; then
            echo -e "  ${GREEN}[OK] Docker services started (using docker-compose V1)${NC}"
        else
            echo -e "  ${RED}[ERROR] Failed to start Docker Compose services${NC}"
            echo -e "  Make sure Docker Desktop is running and try again.${NC}"
            exit 1
        fi
    fi
    echo ""
    echo -e "${YELLOW}Waiting for services to be ready...${NC}"
    sleep 10
    
    echo ""
    echo -e "${CYAN}Services are starting. You can check status with:${NC}"
    echo -e "  ${NC}docker compose ps"
    echo ""
    echo -e "${CYAN}View logs with:${NC}"
    echo -e "  ${NC}docker compose logs -f"
else
    echo -e "${YELLOW}Skipping Docker services...${NC}"
fi

echo ""
echo -e "${CYAN}========================================${NC}"
echo -e "${GREEN}Setup Complete!${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""
echo -e "${YELLOW}Access your services:${NC}"
echo -e "  ${NC}Frontend:     http://localhost:5173"
echo -e "  ${NC}Backend:      http://localhost:8000"
echo -e "  ${NC}API Docs:     http://localhost:8000/docs"
echo -e "  ${NC}Adminer:      http://localhost:8080"
echo -e "  ${NC}MailCatcher:  http://localhost:1080"
echo ""
echo -e "${YELLOW}Default superuser credentials:${NC}"
echo -e "  ${NC}Email:    admin@example.com"
echo -e "  ${NC}Password: (check your .env file)"
echo ""

# Play completion sound
play_setup_sound

echo -e "${GREEN}Setup completed successfully!${NC}"

