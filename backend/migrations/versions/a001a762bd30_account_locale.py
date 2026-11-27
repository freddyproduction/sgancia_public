"""Add a synchronized account language preference."""
from alembic import op
import sqlalchemy as sa

revision = 'a001a762bd30'
down_revision = 'c6d9a73e412f'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users') as batch:
        batch.add_column(sa.Column('locale', sa.String(length=5), nullable=False, server_default='it'))
        batch.create_check_constraint('ck_users_locale', "locale in ('it','en','es','fr')")


def downgrade():
    with op.batch_alter_table('users') as batch:
        batch.drop_constraint('ck_users_locale', type_='check')
        batch.drop_column('locale')
