"""Allow a group to choose an icon for each category."""
from alembic import op
import sqlalchemy as sa

revision = 'c6d9a73e412f'
down_revision = 'b3a9e7c16d22'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('categories') as batch:
        batch.add_column(sa.Column('icon', sa.String(length=16), nullable=True))


def downgrade():
    with op.batch_alter_table('categories') as batch:
        batch.drop_column('icon')
