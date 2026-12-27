"""Add consent, AI enrichment, persisted embeddings and tags."""

from alembic import op
import sqlalchemy as sa

revision = "6b3d1e9a7c20"
down_revision = "3a8f9b1e2c44"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("journal_entries", sa.Column("ai_consent", sa.String(16), nullable=True))
    op.add_column("journal_entries", sa.Column("ai_status", sa.String(16), server_default="off", nullable=False))
    op.add_column("journal_entries", sa.Column("ai_mood", sa.String(80), nullable=True))
    op.add_column("journal_entries", sa.Column("embedding", sa.JSON(), nullable=True))
    op.add_column("journal_entries", sa.Column("embedding_model", sa.String(200), nullable=True))
    op.create_table(
        "tags",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("entry_id", sa.UUID(), sa.ForeignKey("journal_entries.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tag_name", sa.String(60), nullable=False),
    )
    op.create_index("ix_tags_entry_id", "tags", ["entry_id"])


def downgrade() -> None:
    op.drop_index("ix_tags_entry_id", table_name="tags")
    op.drop_table("tags")
    for name in ("embedding_model", "embedding", "ai_mood", "ai_status", "ai_consent"):
        op.drop_column("journal_entries", name)
