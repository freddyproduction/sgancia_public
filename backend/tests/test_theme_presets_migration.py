import importlib.util
from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, inspect, text


def test_theme_presets_migration_upgrades_and_downgrades_without_losing_existing_themes():
    path = Path(__file__).parents[1] / 'migrations' / 'versions' / 'b3a9e7c16d22_theme_presets.py'
    spec = importlib.util.spec_from_file_location('theme_presets_migration', path)
    revision = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(revision)

    engine = create_engine('sqlite://')
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE users (id TEXT PRIMARY KEY, theme VARCHAR(5) NOT NULL DEFAULT 'dark', CONSTRAINT ck_users_theme CHECK (theme in ('light','dark')))"))
        connection.execute(text("INSERT INTO users (id, theme) VALUES ('existing', 'dark')"))
        context = MigrationContext.configure(connection)
        with Operations.context(context):
            revision.upgrade()
        connection.execute(text("INSERT INTO users (id, theme) VALUES ('new-sand', 'sabb'), ('new-forest', 'bosco')"))
        assert {row['name'] for row in inspect(connection).get_check_constraints('users')} == {'ck_users_theme'}

        with Operations.context(MigrationContext.configure(connection)):
            revision.downgrade()
        themes = dict(connection.execute(text('SELECT id, theme FROM users')).all())
        assert themes == {'existing': 'dark', 'new-sand': 'dark', 'new-forest': 'dark'}
        assert {row['name'] for row in inspect(connection).get_check_constraints('users')} == {'ck_users_theme'}
    engine.dispose()
