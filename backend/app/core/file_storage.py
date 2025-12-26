"""
File storage utilities for handling uploaded files
"""
import os
import uuid
from pathlib import Path
from typing import Optional
from fastapi import UploadFile

from app.core.config import settings


UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

# Allowed file extensions
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".pdf", ".doc", ".docx", ".txt"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB


def is_allowed_file(filename: str) -> bool:
    """Check if file extension is allowed"""
    if not filename:
        return False
    ext = Path(filename).suffix.lower()
    return ext in ALLOWED_EXTENSIONS


async def save_uploaded_file(
    file: UploadFile,
    subdirectory: str = "task_submissions",
    prefix: str = "submission"
) -> Optional[str]:
    """
    Save an uploaded file to disk and return the relative path.
    
    Args:
        file: FastAPI UploadFile object
        subdirectory: Subdirectory within uploads/ to store the file
        prefix: Prefix for the filename
    
    Returns:
        Relative path to the saved file (e.g., "task_submissions/submission_abc123.pdf")
        or None if file is invalid or save fails
    """
    if not file.filename:
        return None
    
    if not is_allowed_file(file.filename):
        raise ValueError(f"File type not allowed. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}")
    
    # Read file content to check size
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise ValueError(f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB")
    
    # Generate unique filename
    ext = Path(file.filename).suffix.lower()
    unique_id = str(uuid.uuid4())[:8]
    filename = f"{prefix}_{unique_id}{ext}"
    
    # Create subdirectory if it doesn't exist
    target_dir = UPLOAD_DIR / subdirectory
    target_dir.mkdir(parents=True, exist_ok=True)
    
    # Save file
    file_path = target_dir / filename
    with open(file_path, "wb") as f:
        f.write(content)
    
    # Return relative path for storage in database
    return f"{subdirectory}/{filename}"


def get_file_path(relative_path: str) -> Path:
    """Get full file path from relative path stored in database"""
    return UPLOAD_DIR / relative_path


def delete_file(relative_path: str) -> bool:
    """Delete a file by its relative path"""
    try:
        file_path = get_file_path(relative_path)
        if file_path.exists():
            file_path.unlink()
            return True
        return False
    except Exception:
        return False

