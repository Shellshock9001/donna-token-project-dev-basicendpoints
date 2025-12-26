from fastapi import APIRouter

from app.api.routes import login, private, users, utils, teams, task, reward_ledger, notification, task_submission
from app.core.config import settings

api_router = APIRouter()
api_router.include_router(login.router)
api_router.include_router(users.router)
api_router.include_router(utils.router)
api_router.include_router(teams.router)
api_router.include_router(task.router)
api_router.include_router(reward_ledger.router)
api_router.include_router(notification.router)
api_router.include_router(task_submission.router)


if settings.ENVIRONMENT == "local":
    api_router.include_router(private.router)
