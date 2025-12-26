# Donna Token Project - Automated Setup Script for Windows
# This script automates the setup process for the Donna Token project

param(
    [switch]$SkipDocker,
    [switch]$SkipFrontend,
    [switch]$SkipBackend,
    [switch]$SkipSound
)

# Set error action preference, but allow warnings from external commands
$ErrorActionPreference = "Stop"
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptPath

# Function to run command and capture output without treating warnings as errors
function Invoke-CommandSafe {
    param(
        [string]$Command,
        [string]$WorkingDirectory = $null,
        [switch]$SuppressWarnings
    )
    
    $originalLocation = Get-Location
    if ($WorkingDirectory) {
        Set-Location $WorkingDirectory
    }
    
    try {
        # Temporarily change error action for external commands
        $oldErrorAction = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        
        # Run command and capture all output
        $output = Invoke-Expression $Command 2>&1
        
        # Filter warnings if requested
        if ($SuppressWarnings) {
            $output = $output | Where-Object { 
                $_ -isnot [System.Management.Automation.ErrorRecord] -or 
                ($_.Exception.Message -notmatch "WARNING|warning")
            }
        }
        
        return @{
            Output = $output
            ExitCode = $LASTEXITCODE
            Success = ($LASTEXITCODE -eq 0)
        }
    }
    finally {
        $ErrorActionPreference = $oldErrorAction
        if ($WorkingDirectory) {
            Set-Location $originalLocation
        }
    }
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Donna Token Project Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Function to play sound notification
function Play-SetupSound {
    if ($SkipSound) {
        Write-Host "Sound notification skipped." -ForegroundColor Yellow
        return
    }

    Write-Host "Playing setup completion sound..." -ForegroundColor Cyan
    
    $soundsDir = Join-Path $scriptPath "sounds"
    $soundFile = Join-Path $soundsDir "setup_complete.wav"
    $notificationWav = Join-Path $soundsDir "notification.wav"
    $notificationMp3 = Join-Path $soundsDir "notification.mp3"

    # Priority 1: Custom sound file
    if (Test-Path $soundFile) {
        Write-Host "  Found custom sound file: $soundFile" -ForegroundColor Gray
        try {
            $oldEA = $ErrorActionPreference
            $ErrorActionPreference = "Stop"
            $sound = New-Object System.Media.SoundPlayer $soundFile
            $sound.PlaySync()
            Write-Host "  [OK] Played custom setup completion sound!" -ForegroundColor Green
            $ErrorActionPreference = $oldEA
            return
        } catch {
            Write-Host "  [WARN] Failed to play custom sound: $_" -ForegroundColor Yellow
            $ErrorActionPreference = $oldEA
        }
    } else {
        Write-Host "  Custom sound file not found: $soundFile" -ForegroundColor Gray
    }

    # Priority 2: Downloaded notification sounds
    if (Test-Path $notificationWav) {
        Write-Host "  Trying notification WAV..." -ForegroundColor Gray
        try {
            $oldEA = $ErrorActionPreference
            $ErrorActionPreference = "Stop"
            $sound = New-Object System.Media.SoundPlayer $notificationWav
            $sound.PlaySync()
            Write-Host "  [OK] Played notification sound!" -ForegroundColor Green
            $ErrorActionPreference = $oldEA
            return
        } catch {
            Write-Host "  [WARN] Failed to play notification WAV: $_" -ForegroundColor Yellow
            $ErrorActionPreference = $oldEA
        }
    }

    if (Test-Path $notificationMp3) {
        Write-Host "  Trying notification MP3..." -ForegroundColor Gray
        try {
            $oldEA = $ErrorActionPreference
            $ErrorActionPreference = "Stop"
            $wmp = New-Object -ComObject WMPlayer.OCX
            $wmp.URL = $notificationMp3
            $wmp.controls.play()
            Start-Sleep -Seconds 2
            $wmp.controls.stop()
            [System.Runtime.Interopservices.Marshal]::ReleaseComObject($wmp) | Out-Null
            Write-Host "  [OK] Played notification sound (MP3)!" -ForegroundColor Green
            $ErrorActionPreference = $oldEA
            return
        } catch {
            Write-Host "  [WARN] Failed to play notification MP3: $_" -ForegroundColor Yellow
            $ErrorActionPreference = $oldEA
        }
    }

    # Priority 3: System sounds
    Write-Host "  Trying system sounds..." -ForegroundColor Gray
    $systemSounds = @(
        "$env:SystemRoot\Media\Windows Notify.wav",
        "$env:SystemRoot\Media\chimes.wav",
        "$env:SystemRoot\Media\ding.wav"
    )

    foreach ($sysSound in $systemSounds) {
        if (Test-Path $sysSound) {
            try {
                $oldEA = $ErrorActionPreference
                $ErrorActionPreference = "Stop"
                $sound = New-Object System.Media.SoundPlayer $sysSound
                $sound.PlaySync()
                Write-Host "  [OK] Played system notification sound!" -ForegroundColor Green
                $ErrorActionPreference = $oldEA
                return
            } catch {
                $ErrorActionPreference = $oldEA
                continue
            }
        }
    }

    # Priority 4: Console beep
    Write-Host "  Using console beep..." -ForegroundColor Gray
    try {
        [Console]::Beep(800, 500)
        Write-Host "  [OK] Played console beep notification!" -ForegroundColor Green
    } catch {
        Write-Host "  [WARN] Could not play console beep: $_" -ForegroundColor Yellow
    }
}

# Function to check if command exists
function Test-Command {
    param([string]$Command)
    $null = Get-Command $Command -ErrorAction SilentlyContinue
    return $?
}

# Function to check Docker Compose (handles both "docker compose" and "docker-compose")
function Test-DockerCompose {
    # Try "docker compose" (Docker Compose V2)
    $result = docker compose version 2>&1
    if ($LASTEXITCODE -eq 0) {
        return $true
    }
    # Try "docker-compose" (Docker Compose V1)
    $result = docker-compose version 2>&1
    if ($LASTEXITCODE -eq 0) {
        return $true
    }
    return $false
}

# Verify script paths
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptPath

# Verify project root exists and contains expected files
if (-not (Test-Path (Join-Path $projectRoot "docker-compose.yml"))) {
    Write-Host "[ERROR] Could not find docker-compose.yml. Script may be in wrong location." -ForegroundColor Red
    Write-Host "Script path: $scriptPath" -ForegroundColor Yellow
    Write-Host "Project root: $projectRoot" -ForegroundColor Yellow
    exit 1
}

# Check prerequisites
Write-Host "Checking prerequisites..." -ForegroundColor Yellow
Write-Host "Script location: $scriptPath" -ForegroundColor Gray
Write-Host "Project root: $projectRoot" -ForegroundColor Gray
Write-Host ""

$missingPrereqs = @()

# Check Docker
if (Test-Command "docker") {
    $version = docker --version 2>&1 | Select-Object -First 1
    Write-Host "  [OK] Docker : $version" -ForegroundColor Green
} else {
    Write-Host "  [X] Docker not found" -ForegroundColor Red
    $missingPrereqs += "Docker"
}

# Check Docker Compose (special handling)
if (Test-DockerCompose) {
    $version = docker compose version 2>&1 | Select-Object -First 1
    if ($LASTEXITCODE -ne 0) {
        $version = docker-compose version 2>&1 | Select-Object -First 1
    }
    Write-Host "  [OK] Docker Compose : $version" -ForegroundColor Green
} else {
    Write-Host "  [X] Docker Compose not found" -ForegroundColor Red
    $missingPrereqs += "Docker Compose"
}

# Check Node.js
if (Test-Command "node") {
    $version = node --version 2>&1 | Select-Object -First 1
    Write-Host "  [OK] Node.js : $version" -ForegroundColor Green
} else {
    Write-Host "  [X] Node.js not found" -ForegroundColor Red
    $missingPrereqs += "Node.js"
}

# Check npm
if (Test-Command "npm") {
    $version = npm --version 2>&1 | Select-Object -First 1
    Write-Host "  [OK] npm : $version" -ForegroundColor Green
} else {
    Write-Host "  [X] npm not found" -ForegroundColor Red
    $missingPrereqs += "npm"
}

# Check Python
if (Test-Command "python") {
    $version = python --version 2>&1 | Select-Object -First 1
    Write-Host "  [OK] Python : $version" -ForegroundColor Green
} else {
    Write-Host "  [X] Python not found" -ForegroundColor Red
    $missingPrereqs += "Python"
}

# Check for uv (optional but recommended)
if (Test-Command "uv") {
    $uvVersion = uv --version
    Write-Host "  [OK] uv: $uvVersion" -ForegroundColor Green
} else {
    Write-Host "  [WARN] uv not found (optional, but recommended for Python dependency management)" -ForegroundColor Yellow
}

if ($missingPrereqs.Count -gt 0) {
    Write-Host ""
    Write-Host "Missing prerequisites: $($missingPrereqs -join ', ')" -ForegroundColor Red
    Write-Host "Please install the missing prerequisites and run the script again." -ForegroundColor Red
    exit 1
}

Write-Host ""

# Check for .env file
$envFile = Join-Path $projectRoot ".env"
if (-not (Test-Path $envFile)) {
    Write-Host "Creating .env file from template..." -ForegroundColor Yellow
    
    # Generate secret keys
    $secretKey = python -c "import secrets; print(secrets.token_urlsafe(32))"
    $postgresPassword = python -c "import secrets; print(secrets.token_urlsafe(32))"
    $superuserPassword = python -c "import secrets; print(secrets.token_urlsafe(32))"
    
    $lines = @(
        "# Environment Configuration",
        "ENVIRONMENT=local",
        "DOMAIN=localhost",
        "STACK_NAME=donna-token-local",
        "PROJECT_NAME=Donna Token",
        "",
        "# Security",
        "SECRET_KEY=$secretKey",
        "FIRST_SUPERUSER=admin@example.com",
        "FIRST_SUPERUSER_PASSWORD=$superuserPassword",
        "",
        "# Database",
        "POSTGRES_SERVER=db",
        "POSTGRES_PORT=5432",
        "POSTGRES_USER=postgres",
        "POSTGRES_PASSWORD=$postgresPassword",
        "POSTGRES_DB=app",
        "",
        "# CORS",
        "BACKEND_CORS_ORIGINS=http://localhost:5173,http://localhost:3000",
        "FRONTEND_HOST=http://localhost:5173",
        "",
        "# SMTP (for local development, uses MailCatcher)",
        "SMTP_HOST=mailcatcher",
        "SMTP_PORT=1025",
        "SMTP_TLS=false",
        "SMTP_USER=",
        "SMTP_PASSWORD=",
        "EMAILS_FROM_EMAIL=noreply@example.com",
        "EMAILS_FROM_NAME=Donna Token",
        "",
        "# Docker Images",
        "DOCKER_IMAGE_BACKEND=donna-token-backend",
        "DOCKER_IMAGE_FRONTEND=donna-token-frontend",
        "TAG=latest",
        "",
        "# Optional",
        "SENTRY_DSN="
    )
    
    $lines | Out-File -FilePath $envFile -Encoding utf8
    Write-Host "Created .env file with generated secrets." -ForegroundColor Green
} else {
    Write-Host ".env file already exists, skipping creation." -ForegroundColor Green
}

Write-Host ""

# Setup Backend
if (-not $SkipBackend) {
    Write-Host "Setting up backend..." -ForegroundColor Yellow
    $backendPath = Join-Path $projectRoot "backend"
    if (-not (Test-Path $backendPath)) {
        Write-Host "  [ERROR] Backend directory not found: $backendPath" -ForegroundColor Red
        exit 1
    }
    Push-Location $backendPath
    
    # Install dependencies with uv if available, otherwise use pip
    if (Test-Command "uv") {
        Write-Host "  Installing Python dependencies with uv..." -ForegroundColor Cyan
        $result = uv sync 2>&1 | Tee-Object -Variable output
        if ($LASTEXITCODE -ne 0) {
            Write-Host "  [ERROR] Failed to install backend dependencies with uv" -ForegroundColor Red
            Write-Host $output -ForegroundColor Red
            Pop-Location
            exit 1
        }
        Write-Host "  [OK] uv sync completed" -ForegroundColor Green
    } else {
        Write-Host "  Installing Python dependencies with pip..." -ForegroundColor Cyan
        
        # Upgrade pip (show progress)
        Write-Host "  Upgrading pip..." -ForegroundColor Gray
        $oldEA = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        
        # Stream output so user sees progress
        $pipUpgradeOutput = & python -m pip install --upgrade pip 2>&1 | ForEach-Object {
            $line = $_
            # Show important lines, filter out verbose warnings
            if ($line -match "Collecting|Installing|Successfully|Requirement already|Defaulting to user") {
                Write-Host "    $line" -ForegroundColor Gray
            }
            $line
        }
        $ErrorActionPreference = $oldEA
        
        $pipUpgradeWarnings = $pipUpgradeOutput | Where-Object { $_ -match "WARNING" }
        if ($pipUpgradeWarnings.Count -gt 0) {
            Write-Host "  [WARN] pip upgrade warnings (non-critical):" -ForegroundColor Yellow
            $pipUpgradeWarnings | Select-Object -First 2 | ForEach-Object { Write-Host "    $_" -ForegroundColor Yellow }
        }
        
        # Install backend package (show progress)
        Write-Host "  Installing backend package (this may take a few minutes)..." -ForegroundColor Gray
        Write-Host "  Progress:" -ForegroundColor Cyan
        
        $oldEA = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        
        # Stream output with progress indicators
        $pipInstallOutput = @()
        $pipInstallErrors = @()
        $pipInstallWarnings = @()
        $lastProgressTime = Get-Date
        $lastPackageShown = ""
        $packageCount = 0
        
        & python -m pip install -e ".[dev]" 2>&1 | ForEach-Object {
            $line = $_.ToString()
            $pipInstallOutput += $line
            
            # Filter out ALL verbose "Using cached" metadata messages (completely suppress)
            if ($line -match "Using cached.*\.whl\.metadata|Using cached.*\.tar\.gz\.metadata|Using cached.*\.whl|Using cached.*\.tar\.gz") {
                $lastProgressTime = Get-Date
                return  # Skip this line entirely
            }
            
            # Filter out duplicate "Collecting" lines for the same package
            if ($line -match "^Collecting ([^\s=]+)") {
                $currentPackage = $matches[1] -replace '[<>=!].*$', ''
                if ($currentPackage -eq $lastPackageShown) {
                    # Skip duplicate collecting messages
                    $lastProgressTime = Get-Date
                    return
                }
            }
            
            # Extract package name from collecting/downloading lines
            $packageName = ""
            if ($line -match "Collecting ([^\s=]+)") {
                $packageName = $matches[1]
                # Clean up package name (remove version specifiers)
                $packageName = $packageName -replace '[<>=!].*$', ''
            } elseif ($line -match "Downloading ([^\s]+)") {
                $packageName = $matches[1]
            }
            
            # Show important progress lines (only once per package)
            if ($line -match "^Collecting [^\s]+") {
                if ($packageName -and $packageName -ne $lastPackageShown) {
                    $packageCount++
                    Write-Host "    [$packageCount] Collecting $packageName..." -ForegroundColor Gray
                    $lastPackageShown = $packageName
                }
                $lastProgressTime = Get-Date
            }
            elseif ($line -match "Installing collected packages|Successfully installed") {
                Write-Host "    $line" -ForegroundColor Green
                $lastProgressTime = Get-Date
            }
            elseif ($line -match "Requirement already satisfied") {
                # Only show if it's a new package
                if ($packageName -and $packageName -ne $lastPackageShown) {
                    Write-Host "    $packageName (already installed)" -ForegroundColor DarkGray
                    $lastPackageShown = $packageName
                }
                $lastProgressTime = Get-Date
            }
            # Show warnings but don't stop (filter out expected 'dev' extra warning)
            elseif ($line -match "WARNING") {
                $pipInstallWarnings += $line
                # Skip the expected warning about 'dev' extra (project uses tool.uv format)
                if ($line -notmatch "does not provide the extra 'dev'") {
                    Write-Host "    [WARN] $line" -ForegroundColor Yellow
                }
            }
            # Show errors
            elseif ($line -match "ERROR|error|Failed|failed|Exception") {
                $pipInstallErrors += $line
                Write-Host "    [ERROR] $line" -ForegroundColor Red
            }
            # Show dots every 15 seconds if no output
            else {
                $now = Get-Date
                if (($now - $lastProgressTime).TotalSeconds -gt 15) {
                    Write-Host "." -NoNewline -ForegroundColor DarkGray
                    $lastProgressTime = $now
                }
            }
        }
        
        Write-Host ""  # New line after dots
        $pipExitCode = $LASTEXITCODE
        $ErrorActionPreference = $oldEA
        
        # Show warnings if any (but don't fail)
        if ($pipInstallWarnings.Count -gt 0) {
            Write-Host "  [WARN] Installation warnings (non-critical):" -ForegroundColor Yellow
            $pipInstallWarnings | Select-Object -First 3 | ForEach-Object { Write-Host "    $_" -ForegroundColor Yellow }
            if ($pipInstallWarnings.Count -gt 3) {
                Write-Host "    ... and $($pipInstallWarnings.Count - 3) more warnings" -ForegroundColor Yellow
            }
        }
        
        # Check for actual errors
        if ($pipExitCode -ne 0) {
            Write-Host "  [ERROR] Failed to install backend dependencies with pip (exit code: $pipExitCode)" -ForegroundColor Red
            if ($pipInstallErrors.Count -gt 0) {
                Write-Host "  Error details:" -ForegroundColor Red
                $pipInstallErrors | Select-Object -First 5 | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
            }
            Pop-Location
            exit 1
        }
        
        if ($pipInstallErrors.Count -gt 0) {
            Write-Host "  [WARN] Some error-like messages (but installation succeeded):" -ForegroundColor Yellow
            $pipInstallErrors | Select-Object -First 2 | ForEach-Object { Write-Host "    $_" -ForegroundColor Yellow }
        }
    }
    
    Write-Host "  [OK] Backend dependencies installed" -ForegroundColor Green
    Pop-Location
} else {
    Write-Host "Skipping backend setup..." -ForegroundColor Yellow
}

Write-Host ""

# Setup Frontend
if (-not $SkipFrontend) {
    Write-Host "Setting up frontend..." -ForegroundColor Yellow
    $frontendPath = Join-Path $projectRoot "frontend"
    if (-not (Test-Path $frontendPath)) {
        Write-Host "  [ERROR] Frontend directory not found: $frontendPath" -ForegroundColor Red
        exit 1
    }
    Push-Location $frontendPath
    
    Write-Host "  Installing npm dependencies..." -ForegroundColor Cyan
    $npmOutput = npm install 2>&1 | Tee-Object -Variable npmResult
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  [ERROR] Failed to install frontend dependencies" -ForegroundColor Red
        $npmResult | Where-Object { $_ -match "error|ERROR|Failed|failed" } | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
        Pop-Location
        exit 1
    }
    
    Write-Host "  [OK] Frontend dependencies installed" -ForegroundColor Green
    
    # Generate frontend client (requires backend to be running or OpenAPI spec)
    Write-Host "  Generating frontend API client..." -ForegroundColor Cyan
    $openApiPath = Join-Path $frontendPath "openapi.json"
    if (Test-Path $openApiPath) {
        npm run generate-client 2>&1 | Out-Null
        Write-Host "  [OK] Frontend API client generated" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] openapi.json not found at: $openApiPath" -ForegroundColor Yellow
        Write-Host "         Run 'npm run generate-client' after backend is running." -ForegroundColor Yellow
    }
    
    Pop-Location
} else {
    Write-Host "Skipping frontend setup..." -ForegroundColor Yellow
}

Write-Host ""

# Start Docker services
if (-not $SkipDocker) {
    Write-Host "Starting Docker services..." -ForegroundColor Yellow
    $originalLocation = Get-Location
    Set-Location $projectRoot
    
    # Verify docker-compose.yml exists
    $dockerComposeFile = Join-Path $projectRoot "docker-compose.yml"
    if (-not (Test-Path $dockerComposeFile)) {
        Write-Host "  [ERROR] docker-compose.yml not found at: $dockerComposeFile" -ForegroundColor Red
        Set-Location $originalLocation
        exit 1
    }
    
    # Quick silent check if Docker is already running
    $oldEA = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    # Use docker ps as it's faster than docker info
    $null = docker ps >$null 2>&1
    $dockerRunning = $LASTEXITCODE -eq 0
    $ErrorActionPreference = $oldEA
    
    if ($dockerRunning) {
        Write-Host "  [OK] Docker is already running" -ForegroundColor Green
    } else {
        Write-Host "  Docker is not running. Attempting to start Docker Desktop..." -ForegroundColor Yellow
        
        # Check if Docker Desktop process already exists
        $dockerDesktopProcess = Get-Process "Docker Desktop" -ErrorAction SilentlyContinue
        if ($dockerDesktopProcess) {
            Write-Host "  Docker Desktop process found but daemon not ready. Waiting for Docker to start..." -ForegroundColor Yellow
        } else {
            # Try to find and start Docker Desktop
            $dockerDesktopPaths = @(
                "${env:ProgramFiles}\Docker\Docker\Docker Desktop.exe",
                "${env:ProgramFiles(x86)}\Docker\Docker\Docker Desktop.exe",
                "${env:LOCALAPPDATA}\Programs\Docker\Docker\Docker Desktop.exe"
            )
            
            $dockerDesktopFound = $false
            foreach ($dockerPath in $dockerDesktopPaths) {
                if (Test-Path $dockerPath) {
                    Write-Host "  Found Docker Desktop at: $dockerPath" -ForegroundColor Gray
                    Write-Host "  Starting Docker Desktop..." -ForegroundColor Cyan
                    try {
                        Start-Process -FilePath $dockerPath -ErrorAction Stop
                        $dockerDesktopFound = $true
                        Write-Host "  [OK] Docker Desktop started" -ForegroundColor Green
                        break
                    } catch {
                        Write-Host "  [WARN] Could not start Docker Desktop: $_" -ForegroundColor Yellow
                    }
                }
            }
            
            if (-not $dockerDesktopFound) {
                Write-Host "  [ERROR] Docker Desktop not found in common installation locations" -ForegroundColor Red
                Write-Host "  Please install Docker Desktop or start it manually, then run this script again." -ForegroundColor Yellow
                Set-Location $originalLocation
                exit 1
            }
        }
        
        # Wait for Docker to become ready (max 2 minutes)
        Write-Host "  Waiting for Docker daemon to be ready..." -ForegroundColor Cyan
        $maxWaitTime = 120  # 2 minutes
        $waitInterval = 3   # Check every 3 seconds
        $elapsedTime = 0
        $dockerReady = $false
        
        while ($elapsedTime -lt $maxWaitTime) {
            Start-Sleep -Seconds $waitInterval
            $elapsedTime += $waitInterval
            
            $oldEA = $ErrorActionPreference
            $ErrorActionPreference = "SilentlyContinue"
            # Use docker ps as it's faster
            $null = docker ps >$null 2>&1
            $dockerReady = $LASTEXITCODE -eq 0
            $ErrorActionPreference = $oldEA
            
            if ($dockerReady) {
                Write-Host "  [OK] Docker daemon is ready!" -ForegroundColor Green
                break
            }
            
            # Show progress every 15 seconds
            if (($elapsedTime % 15) -eq 0) {
                Write-Host "  Still waiting... ($elapsedTime seconds)" -ForegroundColor Gray
            }
        }
        
        if (-not $dockerReady) {
            Write-Host "  [ERROR] Docker daemon did not become ready within $maxWaitTime seconds" -ForegroundColor Red
            Write-Host "  Please ensure Docker Desktop is running and try again." -ForegroundColor Yellow
            Set-Location $originalLocation
            exit 1
        }
    }
    
    # Create traefik-public network if it doesn't exist (for local dev)
    Write-Host "  Checking traefik-public network..." -ForegroundColor Cyan
    $oldEA = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    $networkCheck = docker network inspect traefik-public 2>&1
    $networkExists = $LASTEXITCODE -eq 0
    $ErrorActionPreference = $oldEA
    
    if (-not $networkExists) {
        Write-Host "  Creating traefik-public network..." -ForegroundColor Cyan
        $oldEA = $ErrorActionPreference
        $ErrorActionPreference = "SilentlyContinue"
        docker network create traefik-public 2>&1 | Out-Null
        $networkCreated = $LASTEXITCODE -eq 0
        $ErrorActionPreference = $oldEA
        
        if (-not $networkCreated) {
            Write-Host "  [ERROR] Failed to create traefik-public network" -ForegroundColor Red
            Set-Location $originalLocation
            exit 1
        }
        Write-Host "  [OK] traefik-public network created" -ForegroundColor Green
    } else {
        Write-Host "  [OK] traefik-public network already exists" -ForegroundColor Green
    }
    
    # Check if services are already running
    Write-Host "  Checking existing Docker Compose services..." -ForegroundColor Cyan
    $oldEA = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    $existingServicesOutput = docker compose ps --services --filter "status=running" 2>&1
    $servicesCheckSuccess = $LASTEXITCODE -eq 0
    $ErrorActionPreference = $oldEA
    
    # Check if we got any running services
    $servicesRunning = $false
    if ($servicesCheckSuccess -and $existingServicesOutput) {
        $serviceList = $existingServicesOutput | Where-Object { $_ -and $_.Trim() -ne "" }
        if ($serviceList.Count -gt 0) {
            $servicesRunning = $true
        }
    }
    
    if ($servicesRunning) {
        Write-Host "  [OK] Docker Compose services are already running" -ForegroundColor Green
        $serviceNames = $serviceList -join ', '
        Write-Host "  Running services: $serviceNames" -ForegroundColor Gray
    } else {
        Write-Host "  Starting Docker Compose services..." -ForegroundColor Cyan
        Write-Host "  Working directory: $projectRoot" -ForegroundColor Gray
        
        # Try docker compose (V2) first, fallback to docker-compose (V1)
        Write-Host "  Running: docker compose up -d" -ForegroundColor Gray
        $oldEA = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        
        # Stream output so user sees progress (with timeout protection)
        $composeOutput = ""
        try {
            # Run with timeout to prevent hanging
            $composeOutput = docker compose up -d 2>&1 | ForEach-Object {
                $line = $_.ToString()
                # Show important lines
                if ($line -match "Creating|Starting|Started|Pulling|Pulled|Updating|Updated|unchanged|already") {
                    Write-Host "    $line" -ForegroundColor Gray
                } elseif ($line -match "Error|error|Failed|failed") {
                    Write-Host "    [ERROR] $line" -ForegroundColor Red
                }
                $line
            }
            $composeSuccess = $LASTEXITCODE -eq 0
        } catch {
            Write-Host "  [WARN] Docker Compose command may have timed out: $_" -ForegroundColor Yellow
            $composeSuccess = $false
        }
        $ErrorActionPreference = $oldEA
        
        if (-not $composeSuccess) {
            Write-Host "  Trying docker-compose (V1)..." -ForegroundColor Yellow
            $oldEA = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            try {
                $composeOutput = docker-compose up -d 2>&1 | ForEach-Object {
                    $line = $_.ToString()
                    if ($line -match "Creating|Starting|Started|Pulling|Pulled|Updating|Updated|unchanged|already") {
                        Write-Host "    $line" -ForegroundColor Gray
                    } elseif ($line -match "Error|error|Failed|failed") {
                        Write-Host "    [ERROR] $line" -ForegroundColor Red
                    }
                    $line
                }
                $composeSuccess = $LASTEXITCODE -eq 0
            } catch {
                Write-Host "  [WARN] Docker Compose command may have timed out: $_" -ForegroundColor Yellow
                $composeSuccess = $false
            }
            $ErrorActionPreference = $oldEA
            
            if (-not $composeSuccess) {
                Write-Host "  [ERROR] Failed to start Docker Compose services" -ForegroundColor Red
                Write-Host "  Make sure Docker Desktop is running and try again." -ForegroundColor Yellow
                Set-Location $originalLocation
                exit 1
            }
        }
    }
    
    Write-Host "  [OK] Docker services started" -ForegroundColor Green
    Write-Host ""
    Write-Host "Waiting for services to be ready..." -ForegroundColor Yellow
    Start-Sleep -Seconds 10
    
    Write-Host ""
    Write-Host "Services are starting. You can check status with:" -ForegroundColor Cyan
    Write-Host "  docker compose ps" -ForegroundColor White
    Write-Host ""
    Write-Host "View logs with:" -ForegroundColor Cyan
    Write-Host "  docker compose logs -f" -ForegroundColor White
    
    Set-Location $originalLocation
} else {
    Write-Host "Skipping Docker services..." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Setup Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Access your services:" -ForegroundColor Yellow
Write-Host "  Frontend:     http://localhost:5173" -ForegroundColor White
Write-Host "  Backend:      http://localhost:8000" -ForegroundColor White
Write-Host "  API Docs:     http://localhost:8000/docs" -ForegroundColor White
Write-Host "  Adminer:      http://localhost:8080" -ForegroundColor White
Write-Host "  MailCatcher:  http://localhost:1080" -ForegroundColor White
Write-Host ""
Write-Host "Default superuser credentials:" -ForegroundColor Yellow
Write-Host "  Email:    admin@example.com" -ForegroundColor White
Write-Host "  Password: (check your .env file)" -ForegroundColor White
Write-Host ""

# Play completion sound
Play-SetupSound

Write-Host "Setup completed successfully!" -ForegroundColor Green

