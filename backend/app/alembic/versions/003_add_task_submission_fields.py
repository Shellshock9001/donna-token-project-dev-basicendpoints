"""Add task submission and review fields to taskparticipant

Revision ID: 003_submission_fields
Revises: 002_reward_ledger
Create Date: 2025-12-26 02:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes
import uuid


# revision identifiers, used by Alembic.
revision = '003_submission_fields'
down_revision = '002_reward_ledger'
branch_labels = None
depends_on = None


def upgrade():
    # Add submission and review fields to taskparticipant table
    op.add_column('taskparticipant', sa.Column('submission_notes', sqlmodel.sql.sqltypes.AutoString(length=2000), nullable=True))
    op.add_column('taskparticipant', sa.Column('submission_url', sqlmodel.sql.sqltypes.AutoString(length=500), nullable=True))
    op.add_column('taskparticipant', sa.Column('review_notes', sqlmodel.sql.sqltypes.AutoString(length=2000), nullable=True))
    op.add_column('taskparticipant', sa.Column('reviewed_by_id', sa.Uuid(), nullable=True))


def downgrade():
    # Remove submission and review fields
    op.drop_column('taskparticipant', 'reviewed_by_id')
    op.drop_column('taskparticipant', 'review_notes')
    op.drop_column('taskparticipant', 'submission_url')
    op.drop_column('taskparticipant', 'submission_notes')

