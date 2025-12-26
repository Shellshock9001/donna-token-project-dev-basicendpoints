#!/usr/bin/env bash

# Test Sound Notification Script for macOS/Linux
# This script tests the sound notification system

SCRIPT_PATH="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOUND_FILE="$SCRIPT_PATH/sounds/setup_complete.wav"
NOTIFICATION_WAV="$SCRIPT_PATH/sounds/notification.wav"
NOTIFICATION_MP3="$SCRIPT_PATH/sounds/notification.mp3"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${CYAN}Testing sound notification system...${NC}"
echo ""

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Priority 1: Custom sound file
if [ -f "$SOUND_FILE" ]; then
    echo -e "${GREEN}Found custom sound file: $SOUND_FILE${NC}"
    if command_exists paplay; then
        echo -e "${YELLOW}Playing custom sound with paplay...${NC}"
        paplay "$SOUND_FILE" && echo -e "${GREEN}✓ Custom sound played successfully!${NC}" && exit 0
    elif command_exists aplay; then
        echo -e "${YELLOW}Playing custom sound with aplay...${NC}"
        aplay "$SOUND_FILE" >/dev/null 2>&1 && echo -e "${GREEN}✓ Custom sound played successfully!${NC}" && exit 0
    elif command_exists afplay; then
        echo -e "${YELLOW}Playing custom sound with afplay...${NC}"
        afplay "$SOUND_FILE" && echo -e "${GREEN}✓ Custom sound played successfully!${NC}" && exit 0
    else
        echo -e "${RED}✗ No audio player found (paplay/aplay/afplay)${NC}"
    fi
else
    echo -e "${YELLOW}Custom sound file not found: $SOUND_FILE${NC}"
fi

# Priority 2: Downloaded notification sounds
if [ -f "$NOTIFICATION_WAV" ]; then
    echo -e "${GREEN}Found notification WAV: $NOTIFICATION_WAV${NC}"
    if command_exists paplay; then
        echo -e "${YELLOW}Playing notification WAV with paplay...${NC}"
        paplay "$NOTIFICATION_WAV" && echo -e "${GREEN}✓ Notification WAV played successfully!${NC}" && exit 0
    elif command_exists aplay; then
        echo -e "${YELLOW}Playing notification WAV with aplay...${NC}"
        aplay "$NOTIFICATION_WAV" >/dev/null 2>&1 && echo -e "${GREEN}✓ Notification WAV played successfully!${NC}" && exit 0
    elif command_exists afplay; then
        echo -e "${YELLOW}Playing notification WAV with afplay...${NC}"
        afplay "$NOTIFICATION_WAV" && echo -e "${GREEN}✓ Notification WAV played successfully!${NC}" && exit 0
    fi
else
    echo -e "${YELLOW}Notification WAV not found: $NOTIFICATION_WAV${NC}"
fi

if [ -f "$NOTIFICATION_MP3" ]; then
    echo -e "${GREEN}Found notification MP3: $NOTIFICATION_MP3${NC}"
    if command_exists mpg123; then
        echo -e "${YELLOW}Playing notification MP3 with mpg123...${NC}"
        mpg123 -q "$NOTIFICATION_MP3" && echo -e "${GREEN}✓ Notification MP3 played successfully!${NC}" && exit 0
    elif command_exists mpg321; then
        echo -e "${YELLOW}Playing notification MP3 with mpg321...${NC}"
        mpg321 -q "$NOTIFICATION_MP3" && echo -e "${GREEN}✓ Notification MP3 played successfully!${NC}" && exit 0
    elif command_exists afplay; then
        echo -e "${YELLOW}Playing notification MP3 with afplay...${NC}"
        afplay "$NOTIFICATION_MP3" && echo -e "${GREEN}✓ Notification MP3 played successfully!${NC}" && exit 0
    fi
else
    echo -e "${YELLOW}Notification MP3 not found: $NOTIFICATION_MP3${NC}"
fi

# Priority 3: System sounds (macOS)
if [[ "$OSTYPE" == "darwin"* ]]; then
    SYSTEM_SOUND="/System/Library/Sounds/Glass.aiff"
    if [ -f "$SYSTEM_SOUND" ]; then
        echo -e "${GREEN}Found system sound: Glass.aiff${NC}"
        echo -e "${YELLOW}Playing system sound...${NC}"
        afplay "$SYSTEM_SOUND" && echo -e "${GREEN}✓ System sound played successfully!${NC}" && exit 0
    fi
fi

# Priority 4: Terminal beep
echo ""
echo -e "${CYAN}Trying terminal beep...${NC}"
echo -e "\a"
echo -e "${GREEN}✓ Terminal beep played!${NC}"

echo ""
echo -e "${CYAN}Sound test completed!${NC}"

