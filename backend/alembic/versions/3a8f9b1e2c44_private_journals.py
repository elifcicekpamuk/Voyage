"""Add password hashes and indexes for user-scoped lookups."""
from alembic import op
import sqlalchemy as sa

revision = "3a8f9b1e2c44"
down_revision = "2aa0306b77fe"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("password_hash", sa.String(), nullable=True))
    op.create_index("ix_locations_user_id", "locations", ["user_id"])
    op.create_index("ix_journal_entries_user_date", "journal_entries", ["user_id", "date"])


def downgrade() -> None:
    op.drop_index("ix_journal_entries_user_date", table_name="journal_entries")
    op.drop_index("ix_locations_user_id", table_name="locations")
    op.drop_column("users", "password_hash")
