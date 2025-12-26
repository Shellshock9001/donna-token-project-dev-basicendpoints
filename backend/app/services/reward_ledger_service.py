"""
Service layer for reward ledger operations.
Handles atomic balance updates and ledger entry creation.
"""
import uuid
from datetime import datetime
from typing import Optional
from sqlmodel import Session, select, func

from app.models import RewardLedger, RewardLedgerCreate, LedgerActionType, User


def get_user_balance(session: Session, user_id: uuid.UUID) -> int:
    """Get current balance for a user from the User table"""
    user = session.get(User, user_id)
    if not user:
        raise ValueError(f"User {user_id} not found")
    return user.token_balance or 0


def create_ledger_entry(
    session: Session,
    ledger_create: RewardLedgerCreate,
    previous_balance: Optional[int] = None,
) -> RewardLedger:
    """
    Create a ledger entry and update user balance atomically.
    
    This function:
    1. Gets the user's current balance (or uses provided previous_balance)
    2. Calculates new_balance = previous_balance + amount
    3. Creates the ledger entry
    4. Updates the user's token_balance field
    
    All operations happen in a transaction.
    """
    # Get previous balance if not provided
    if previous_balance is None:
        previous_balance = get_user_balance(session, ledger_create.user_id)
    
    # Calculate new balance
    new_balance = previous_balance + ledger_create.amount
    
    # Create ledger entry
    ledger_entry = RewardLedger(
        task_id=ledger_create.task_id,
        user_id=ledger_create.user_id,
        actor_id=ledger_create.actor_id,
        task_participant_id=ledger_create.task_participant_id,
        amount=ledger_create.amount,
        unit=ledger_create.unit,
        action_type=ledger_create.action_type,
        previous_balance=previous_balance,
        new_balance=new_balance,
        notes=ledger_create.notes,
    )
    
    session.add(ledger_entry)
    
    # Update user balance
    user = session.get(User, ledger_create.user_id)
    if not user:
        raise ValueError(f"User {ledger_create.user_id} not found")
    
    user.token_balance = new_balance
    user.updated_at = datetime.utcnow()
    session.add(user)
    
    session.commit()
    session.refresh(ledger_entry)
    
    return ledger_entry


def award_on_completion(
    session: Session,
    user_id: uuid.UUID,
    task_id: int,
    actor_id: uuid.UUID,
    amount: int,
    task_participant_id: Optional[int] = None,
    notes: Optional[str] = None,
) -> RewardLedger:
    """Award tokens to a user upon task completion"""
    ledger_create = RewardLedgerCreate(
        task_id=task_id,
        user_id=user_id,
        actor_id=actor_id,
        task_participant_id=task_participant_id,
        amount=amount,
        unit="TOKEN",
        action_type=LedgerActionType.AWARD_ON_COMPLETION,
        notes=notes,
    )
    return create_ledger_entry(session, ledger_create)


def award_bonus(
    session: Session,
    user_id: uuid.UUID,
    actor_id: uuid.UUID,
    amount: int,
    task_id: Optional[int] = None,
    task_participant_id: Optional[int] = None,
    notes: Optional[str] = None,
) -> RewardLedger:
    """Award bonus tokens to a user"""
    ledger_create = RewardLedgerCreate(
        task_id=task_id,
        user_id=user_id,
        actor_id=actor_id,
        task_participant_id=task_participant_id,
        amount=amount,
        unit="TOKEN",
        action_type=LedgerActionType.BONUS,
        notes=notes,
    )
    return create_ledger_entry(session, ledger_create)


def adjust_balance(
    session: Session,
    user_id: uuid.UUID,
    actor_id: uuid.UUID,
    amount: int,
    task_id: Optional[int] = None,
    notes: Optional[str] = None,
) -> RewardLedger:
    """Adjust user balance (can be positive or negative)"""
    ledger_create = RewardLedgerCreate(
        task_id=task_id,
        user_id=user_id,
        actor_id=actor_id,
        task_participant_id=None,
        amount=amount,
        unit="TOKEN",
        action_type=LedgerActionType.ADJUSTMENT,
        notes=notes,
    )
    return create_ledger_entry(session, ledger_create)


def reverse_transaction(
    session: Session,
    user_id: uuid.UUID,
    actor_id: uuid.UUID,
    original_ledger_id: uuid.UUID,
    notes: Optional[str] = None,
) -> RewardLedger:
    """Reverse a previous transaction by creating a negative entry"""
    # Get the original ledger entry
    original = session.get(RewardLedger, original_ledger_id)
    if not original:
        raise ValueError(f"Ledger entry {original_ledger_id} not found")
    
    if original.user_id != user_id:
        raise ValueError("Cannot reverse transaction for different user")
    
    # Create reversal entry with negative amount
    ledger_create = RewardLedgerCreate(
        task_id=original.task_id,
        user_id=user_id,
        actor_id=actor_id,
        task_participant_id=original.task_participant_id,
        amount=-original.amount,  # Reverse the amount
        unit=original.unit,
        action_type=LedgerActionType.REVERSAL,
        notes=notes or f"Reversal of ledger entry {original_ledger_id}",
    )
    return create_ledger_entry(session, ledger_create)


def recalculate_user_balance(session: Session, user_id: uuid.UUID) -> int:
    """
    Recalculate user balance from all ledger entries.
    Useful for data integrity checks or fixing discrepancies.
    """
    statement = select(func.sum(RewardLedger.amount)).where(
        RewardLedger.user_id == user_id
    )
    total = session.exec(statement).one() or 0
    
    # Update user balance
    user = session.get(User, user_id)
    if user:
        user.token_balance = total
        user.updated_at = datetime.utcnow()
        session.add(user)
        session.commit()
    
    return total

