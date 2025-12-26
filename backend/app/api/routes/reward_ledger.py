"""
API routes for reward ledger management and analytics
"""
from datetime import datetime
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session

from app.api.deps import CurrentUser, SessionDep
from app.api.permissions import require_admin
from app.crud import reward_ledger as ledger_crud
from app.models import RewardLedgerList, LedgerActionType
from app.services import reward_ledger_service

router = APIRouter(prefix="/admin/ledger", tags=["admin", "ledger"])


@router.get(
    "/",
    response_model=RewardLedgerList,
    dependencies=[Depends(require_admin)],
)
def get_ledger(
    session: SessionDep,
    current_user: CurrentUser,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    user_id: Optional[uuid.UUID] = Query(None, description="Filter by user (worker)"),
    actor_id: Optional[uuid.UUID] = Query(None, description="Filter by actor (approver/admin)"),
    task_id: Optional[int] = Query(None, description="Filter by task"),
    action_type: Optional[LedgerActionType] = Query(None, description="Filter by action type"),
    start_date: Optional[datetime] = Query(None, description="Start date filter (ISO format)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (ISO format)"),
    sort_by: str = Query("created_at", description="Sort by: 'created_at' or 'amount'"),
    sort_desc: bool = Query(True, description="Sort descending"),
) -> RewardLedgerList:
    """
    Get ledger entries with filters and sorting.
    
    Admin-only endpoint for viewing the complete reward ledger.
    """
    entries, count = ledger_crud.get_ledger_entries_with_names(
        session=session,
        skip=skip,
        limit=limit,
        user_id=user_id,
        actor_id=actor_id,
        task_id=task_id,
        action_type=action_type,
        start_date=start_date,
        end_date=end_date,
        sort_by=sort_by,
        sort_desc=sort_desc,
    )
    
    return RewardLedgerList(data=entries, count=count)


@router.get(
    "/top-users",
    dependencies=[Depends(require_admin)],
)
def get_top_earning_users(
    session: SessionDep,
    current_user: CurrentUser,
    limit: int = Query(10, ge=1, le=100),
    start_date: Optional[datetime] = Query(None, description="Start date filter (ISO format)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (ISO format)"),
):
    """
    Get top earning users (aggregated from ledger).
    
    Returns users sorted by total tokens earned.
    """
    top_users = ledger_crud.get_top_users(
        session=session,
        limit=limit,
        start_date=start_date,
        end_date=end_date,
    )
    return {"data": top_users}


@router.get(
    "/top-tasks",
    dependencies=[Depends(require_admin)],
)
def get_top_rewarding_tasks(
    session: SessionDep,
    current_user: CurrentUser,
    limit: int = Query(10, ge=1, le=100),
    start_date: Optional[datetime] = Query(None, description="Start date filter (ISO format)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (ISO format)"),
):
    """
    Get tasks that distributed the most tokens.
    
    Returns tasks sorted by total tokens distributed.
    """
    top_tasks = ledger_crud.get_top_tasks(
        session=session,
        limit=limit,
        start_date=start_date,
        end_date=end_date,
    )
    return {"data": top_tasks}


@router.get(
    "/top-actors",
    dependencies=[Depends(require_admin)],
)
def get_top_reward_actors(
    session: SessionDep,
    current_user: CurrentUser,
    limit: int = Query(10, ge=1, le=100),
    start_date: Optional[datetime] = Query(None, description="Start date filter (ISO format)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (ISO format)"),
):
    """
    Get admins/managers who performed the most reward actions.
    
    Returns actors sorted by number of events.
    """
    top_actors = ledger_crud.get_top_actors(
        session=session,
        limit=limit,
        start_date=start_date,
        end_date=end_date,
    )
    return {"data": top_actors}


@router.get(
    "/high-adjustments",
    dependencies=[Depends(require_admin)],
)
def get_high_adjustment_users(
    session: SessionDep,
    current_user: CurrentUser,
    limit: int = Query(10, ge=1, le=100),
    start_date: Optional[datetime] = Query(None, description="Start date filter (ISO format)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (ISO format)"),
):
    """
    Get users whose balances are frequently adjusted.
    
    Returns users sorted by total adjustment amount (absolute).
    """
    high_adjustments = ledger_crud.get_high_adjustment_users(
        session=session,
        limit=limit,
        start_date=start_date,
        end_date=end_date,
    )
    return {"data": high_adjustments}

