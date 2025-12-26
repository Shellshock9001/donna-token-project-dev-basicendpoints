# Test Sound Notification Script for Windows
# This script tests the sound notification system

$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$soundFile = Join-Path $scriptPath "sounds\setup_complete.wav"
$notificationWav = Join-Path $scriptPath "sounds\notification.wav"
$notificationMp3 = Join-Path $scriptPath "sounds\notification.mp3"

Write-Host "Testing sound notification system..." -ForegroundColor Cyan
Write-Host ""

# Priority 1: Custom sound file
if (Test-Path $soundFile) {
    Write-Host "Found custom sound file: $soundFile" -ForegroundColor Green
    try {
        $sound = New-Object System.Media.SoundPlayer $soundFile
        Write-Host "Playing custom sound..." -ForegroundColor Yellow
        $sound.PlaySync()
        Write-Host "✓ Custom sound played successfully!" -ForegroundColor Green
        exit 0
    } catch {
        Write-Host "✗ Failed to play custom sound: $_" -ForegroundColor Red
    }
} else {
    Write-Host "Custom sound file not found: $soundFile" -ForegroundColor Yellow
}

# Priority 2: Downloaded notification sounds
if (Test-Path $notificationWav) {
    Write-Host "Found notification WAV: $notificationWav" -ForegroundColor Green
    try {
        $sound = New-Object System.Media.SoundPlayer $notificationWav
        Write-Host "Playing notification WAV..." -ForegroundColor Yellow
        $sound.PlaySync()
        Write-Host "✓ Notification WAV played successfully!" -ForegroundColor Green
        exit 0
    } catch {
        Write-Host "✗ Failed to play notification WAV: $_" -ForegroundColor Red
    }
} else {
    Write-Host "Notification WAV not found: $notificationWav" -ForegroundColor Yellow
}

if (Test-Path $notificationMp3) {
    Write-Host "Found notification MP3: $notificationMp3" -ForegroundColor Green
    try {
        $wmp = New-Object -ComObject WMPlayer.OCX
        $wmp.URL = $notificationMp3
        Write-Host "Playing notification MP3..." -ForegroundColor Yellow
        $wmp.controls.play()
        Start-Sleep -Seconds 2
        $wmp.controls.stop()
        Write-Host "✓ Notification MP3 played successfully!" -ForegroundColor Green
        exit 0
    } catch {
        Write-Host "✗ Failed to play notification MP3: $_" -ForegroundColor Red
    }
} else {
    Write-Host "Notification MP3 not found: $notificationMp3" -ForegroundColor Yellow
}

# Priority 3: System sounds
$systemSounds = @(
    @{Path = "$env:SystemRoot\Media\Windows Notify.wav"; Name = "Windows Notify"},
    @{Path = "$env:SystemRoot\Media\chimes.wav"; Name = "Chimes"},
    @{Path = "$env:SystemRoot\Media\ding.wav"; Name = "Ding"}
)

Write-Host ""
Write-Host "Trying system sounds..." -ForegroundColor Cyan
foreach ($sysSound in $systemSounds) {
    if (Test-Path $sysSound.Path) {
        Write-Host "Found system sound: $($sysSound.Name)" -ForegroundColor Green
        try {
            $sound = New-Object System.Media.SoundPlayer $sysSound.Path
            Write-Host "Playing $($sysSound.Name)..." -ForegroundColor Yellow
            $sound.PlaySync()
            Write-Host "✓ System sound played successfully!" -ForegroundColor Green
            exit 0
        } catch {
            Write-Host "✗ Failed to play $($sysSound.Name): $_" -ForegroundColor Red
        }
    } else {
        Write-Host "System sound not found: $($sysSound.Name)" -ForegroundColor Yellow
    }
}

# Priority 4: Console beep
Write-Host ""
Write-Host "Trying console beep..." -ForegroundColor Cyan
[Console]::Beep(800, 500)
Write-Host "✓ Console beep played!" -ForegroundColor Green

Write-Host ""
Write-Host "Sound test completed!" -ForegroundColor Cyan

