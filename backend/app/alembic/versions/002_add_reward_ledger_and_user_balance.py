"""Add reward ledger table and user token balance

Revision ID: 002_reward_ledger
Revises: 8e9d9f61ed0d
Create Date: 2025-12-26 01:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes
import uuid


# revision identifiers, used by Alembic.
revision = '002_reward_ledger'
down_revision = '8e9d9f61ed0d'
branch_labels = None
depends_on = None


def upgrade():
    # Add token_balance column to user table
    op.add_column('user', sa.Column('token_balance', sa.Integer(), nullable=False, server_default='0'))
    
    # Create reward_ledger table
    op.create_table('reward_ledger',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('task_id', sa.Integer(), nullable=True),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('actor_id', sa.Uuid(), nullable=False),
        sa.Column('task_participant_id', sa.Integer(), nullable=True),
        sa.Column('amount', sa.Integer(), nullable=False),
        sa.Column('unit', sqlmodel.sql.sqltypes.AutoString(length=20), nullable=False, server_default='TOKEN'),
        sa.Column('action_type', sqlmodel.sql.sqltypes.AutoString(length=50), nullable=False),
        sa.Column('previous_balance', sa.Integer(), nullable=False),
        sa.Column('new_balance', sa.Integer(), nullable=False),
        sa.Column('notes', sqlmodel.sql.sqltypes.AutoString(length=500), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['task_id'], ['task.id'], ),
        sa.ForeignKeyConstraint(['user_id'], ['user.id'], ),
        sa.ForeignKeyConstraint(['actor_id'], ['user.id'], ),
        sa.ForeignKeyConstraint(['task_participant_id'], ['taskparticipant.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes for common queries
    op.create_index('ix_reward_ledger_created_at', 'reward_ledger', ['created_at'])
    op.create_index('ix_reward_ledger_user_id', 'reward_ledger', ['user_id'])
    op.create_index('ix_reward_ledger_actor_id', 'reward_ledger', ['actor_id'])
    op.create_index('ix_reward_ledger_task_id', 'reward_ledger', ['task_id'])
    op.create_index('ix_reward_ledger_action_type', 'reward_ledger', ['action_type'])


def downgrade():
    # Drop indexes
    op.drop_index('ix_reward_ledger_action_type', table_name='reward_ledger')
    op.drop_index('ix_reward_ledger_task_id', table_name='reward_ledger')
    op.drop_index('ix_reward_ledger_actor_id', table_name='reward_ledger')
    op.drop_index('ix_reward_ledger_user_id', table_name='reward_ledger')
    op.drop_index('ix_reward_ledger_created_at', table_name='reward_ledger')
    
    # Drop reward_ledger table
    op.drop_table('reward_ledger')
    
    # Remove token_balance column from user table
    op.drop_column('user', 'token_balance')

