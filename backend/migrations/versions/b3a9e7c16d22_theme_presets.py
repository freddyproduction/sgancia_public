"""Add two built-in account theme presets."""
from alembic import op

revision = 'b3a9e7c16d22'
down_revision = 'fb24a762bd25'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users') as batch:
        batch.drop_constraint('ck_users_theme', type_='check')
        batch.create_check_constraint('ck_users_theme', "theme in ('light','dark','sabb','bosco')")


def downgrade():
    op.execute("UPDATE users SET theme='dark' WHERE theme IN ('sabb','bosco')")
    with op.batch_alter_table('users') as batch:
        batch.drop_constraint('ck_users_theme', type_='check')
        batch.create_check_constraint('ck_users_theme', "theme in ('light','dark')")
