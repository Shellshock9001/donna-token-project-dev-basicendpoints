"""
CRUD operations for reward ledger queries
"""
import uuid
from datetime import datetime
from typing import Optional, List
from sqlmodel import Session, select, func, or_, and_
from sqlalchemy import case

from app.models import RewardLedger, RewardLedgerPublicWithNames, LedgerActionType
from app.models.user import User
from app.models.task import Task
from app.models.task_participant import TaskParticipant


def get_ledger_entries(
    session: Session,
    skip: int = 0,
    limit: int = 100,
    user_id: Optional[uuid.UUID] = None,
    actor_id: Optional[uuid.UUID] = None,
    task_id: Optional[int] = None,
    action_type: Optional[LedgerActionType] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    sort_by: str = "created_at",
    sort_desc: bool = True,
) -> tuple[List[RewardLedger], int]:
    """
    Get ledger entries with filters and sorting.
    
    Returns:
        Tuple of (list of entries, total count)
    """
    # Build base query
    statement = select(RewardLedger)
    count_statement = select(func.count()).select_from(RewardLedger)
    
    # Apply filters
    conditions = []
    
    if user_id:
        conditions.append(RewardLedger.user_id == user_id)
    
    if actor_id:
        conditions.append(RewardLedger.actor_id == actor_id)
    
    if task_id:
        conditions.append(RewardLedger.task_id == task_id)
    
    if action_type:
        conditions.append(RewardLedger.action_type == action_type)
    
    if start_date:
        conditions.append(RewardLedger.created_at >= start_date)
    
    if end_date:
        conditions.append(RewardLedger.created_at <= end_date)
    
    if conditions:
        where_clause = and_(*conditions)
        statement = statement.where(where_clause)
        count_statement = count_statement.where(where_clause)
    
    # Apply sorting
    if sort_by == "created_at":
        order_by = RewardLedger.created_at.desc() if sort_desc else RewardLedger.created_at.asc()
    elif sort_by == "amount":
        order_by = RewardLedger.amount.desc() if sort_desc else RewardLedger.amount.asc()
    else:
        order_by = RewardLedger.created_at.desc()
    
    statement = statement.order_by(order_by)
    
    # Apply pagination
    statement = statement.offset(skip).limit(limit)
    
    # Execute queries
    entries = session.exec(statement).all()
    count = session.exec(count_statement).one()
    
    return entries, count


def get_ledger_entries_with_names(
    session: Session,
    skip: int = 0,
    limit: int = 100,
    user_id: Optional[uuid.UUID] = None,
    actor_id: Optional[uuid.UUID] = None,
    task_id: Optional[int] = None,
    action_type: Optional[LedgerActionType] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    sort_by: str = "created_at",
    sort_desc: bool = True,
) -> tuple[List[RewardLedgerPublicWithNames], int]:
    """
    Get ledger entries with user names, actor names, and task titles for display.
    """
    entries, count = get_ledger_entries(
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
    
    # Enrich with names
    result = []
    for entry in entries:
        # Get user name
        user = session.get(User, entry.user_id)
        user_name = user.full_name if user else None
        
        # Get actor name
        actor = session.get(User, entry.actor_id)
        actor_name = actor.full_name if actor else None
        
        # Get task title
        task_title = None
        if entry.task_id:
            task = session.get(Task, entry.task_id)
            task_title = task.title if task else None
        
        # Create enriched entry
        enriched = RewardLedgerPublicWithNames(
            id=entry.id,
            task_id=entry.task_id,
            user_id=entry.user_id,
            actor_id=entry.actor_id,
            task_participant_id=entry.task_participant_id,
            amount=entry.amount,
            unit=entry.unit,
            action_type=entry.action_type,
            previous_balance=entry.previous_balance,
            new_balance=entry.new_balance,
            notes=entry.notes,
            created_at=entry.created_at,
            user_name=user_name,
            actor_name=actor_name,
            task_title=task_title,
        )
        result.append(enriched)
    
    return result, count


def get_top_users(
    session: Session,
    limit: int = 10,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
) -> List[dict]:
    """
    Get top earning users (aggregated from ledger).
    
    Returns list of dicts with:
    - user_id
    - user_name
    - total_tokens_earned
    - number_of_rewarded_tasks
    - first_reward_at
    - last_reward_at
    """
    conditions = [RewardLedger.amount > 0]  # Only positive amounts (awards/bonuses)
    if start_date:
        conditions.append(RewardLedger.created_at >= start_date)
    if end_date:
        conditions.append(RewardLedger.created_at <= end_date)
    
    statement = select(
        RewardLedger.user_id,
        func.sum(RewardLedger.amount).label("total_tokens"),
        func.count(RewardLedger.id).label("transaction_count"),
        func.min(RewardLedger.created_at).label("first_reward_at"),
        func.max(RewardLedger.created_at).label("last_reward_at"),
        func.count(func.distinct(RewardLedger.task_id)).label("task_count"),
    ).where(
        and_(*conditions)
    ).group_by(
        RewardLedger.user_id
    ).order_by(
        func.sum(RewardLedger.amount).desc()
    ).limit(limit)
    
    results = session.exec(statement).all()
    
    # Enrich with user names
    top_users = []
    for row in results:
        user = session.get(User, row.user_id)
        top_users.append({
            "user_id": row.user_id,
            "user_name": user.full_name if user else None,
            "total_tokens_earned": row.total_tokens or 0,
            "number_of_rewarded_tasks": row.task_count or 0,
            "transaction_count": row.transaction_count or 0,
            "first_reward_at": row.first_reward_at,
            "last_reward_at": row.last_reward_at,
        })
    
    return top_users


def get_top_tasks(
    session: Session,
    limit: int = 10,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
) -> List[dict]:
    """
    Get tasks that distributed the most tokens.
    
    Returns list of dicts with:
    - task_id
    - task_title
    - total_tokens_distributed
    - number_of_rewarded_participants
    """
    conditions = [
        RewardLedger.task_id.isnot(None),
        RewardLedger.action_type == LedgerActionType.AWARD_ON_COMPLETION,
        RewardLedger.amount > 0,
    ]
    if start_date:
        conditions.append(RewardLedger.created_at >= start_date)
    if end_date:
        conditions.append(RewardLedger.created_at <= end_date)
    
    statement = select(
        RewardLedger.task_id,
        func.sum(RewardLedger.amount).label("total_tokens"),
        func.count(func.distinct(RewardLedger.user_id)).label("participant_count"),
    ).where(
        and_(*conditions)
    ).group_by(
        RewardLedger.task_id
    ).order_by(
        func.sum(RewardLedger.amount).desc()
    ).limit(limit)
    
    results = session.exec(statement).all()
    
    # Enrich with task titles
    top_tasks = []
    for row in results:
        task = session.get(Task, row.task_id)
        top_tasks.append({
            "task_id": row.task_id,
            "task_title": task.title if task else None,
            "total_tokens_distributed": row.total_tokens or 0,
            "number_of_rewarded_participants": row.participant_count or 0,
        })
    
    return top_tasks


def get_top_actors(
    session: Session,
    limit: int = 10,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
) -> List[dict]:
    """
    Get admins/managers who performed the most reward actions.
    
    Returns list of dicts with:
    - actor_id
    - actor_name
    - event_count
    - total_positive_amount
    - total_negative_amount
    """
    conditions = []
    if start_date:
        conditions.append(RewardLedger.created_at >= start_date)
    if end_date:
        conditions.append(RewardLedger.created_at <= end_date)
    
    statement = select(
        RewardLedger.actor_id,
        func.count(RewardLedger.id).label("event_count"),
        func.sum(
            case((RewardLedger.amount > 0, RewardLedger.amount), else_=0)
        ).label("total_positive"),
        func.sum(
            case((RewardLedger.amount < 0, func.abs(RewardLedger.amount)), else_=0)
        ).label("total_negative"),
    )
    if conditions:
        statement = statement.where(and_(*conditions))
    statement = statement.group_by(
        RewardLedger.actor_id
    ).order_by(
        func.count(RewardLedger.id).desc()
    ).limit(limit)
    
    results = session.exec(statement).all()
    
    # Enrich with actor names
    top_actors = []
    for row in results:
        actor = session.get(User, row.actor_id)
        top_actors.append({
            "actor_id": row.actor_id,
            "actor_name": actor.full_name if actor else None,
            "event_count": row.event_count or 0,
            "total_positive_amount": row.total_positive or 0,
            "total_negative_amount": row.total_negative or 0,
        })
    
    return top_actors


def get_high_adjustment_users(
    session: Session,
    limit: int = 10,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
) -> List[dict]:
    """
    Get users whose balances are frequently adjusted.
    
    Returns list of dicts with:
    - user_id
    - user_name
    - adjustment_count
    - total_adjustment_amount (absolute)
    """
    conditions = [
        RewardLedger.action_type.in_([LedgerActionType.ADJUSTMENT, LedgerActionType.REVERSAL])
    ]
    if start_date:
        conditions.append(RewardLedger.created_at >= start_date)
    if end_date:
        conditions.append(RewardLedger.created_at <= end_date)
    
    statement = select(
        RewardLedger.user_id,
        func.count(RewardLedger.id).label("adjustment_count"),
        func.sum(func.abs(RewardLedger.amount)).label("total_adjustment"),
    ).where(
        and_(*conditions)
    ).group_by(
        RewardLedger.user_id
    ).order_by(
        func.sum(func.abs(RewardLedger.amount)).desc()
    ).limit(limit)
    
    results = session.exec(statement).all()
    
    # Enrich with user names
    high_adjustment_users = []
    for row in results:
        user = session.get(User, row.user_id)
        high_adjustment_users.append({
            "user_id": row.user_id,
            "user_name": user.full_name if user else None,
            "adjustment_count": row.adjustment_count or 0,
            "total_adjustment_amount": row.total_adjustment or 0,
        })
    
    return high_adjustment_users

