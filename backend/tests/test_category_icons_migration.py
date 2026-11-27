import importlib.util
from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, inspect, text


def test_category_icon_migration_preserves_categories_and_reverses():
    path = Path(__file__).parents[1] / 'migrations' / 'versions' / 'c6d9a73e412f_category_icons.py'
    spec = importlib.util.spec_from_file_location('category_icons_migration', path)
    revision = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(revision)

    engine = create_engine('sqlite://')
    with engine.begin() as connection:
        connection.execute(text('CREATE TABLE categories (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, name VARCHAR(60) NOT NULL, name_key VARCHAR(180) NOT NULL)'))
        connection.execute(text("INSERT INTO categories VALUES ('c1', 'g1', 'Benzina', 'benzina')"))
        with Operations.context(MigrationContext.configure(connection)):
            revision.upgrade()
        assert 'icon' in {column['name'] for column in inspect(connection).get_columns('categories')}
        assert connection.execute(text("SELECT name, icon FROM categories WHERE id='c1'")).one() == ('Benzina', None)
        connection.execute(text("UPDATE categories SET icon='🚗' WHERE id='c1'"))
        with Operations.context(MigrationContext.configure(connection)):
            revision.downgrade()
        assert 'icon' not in {column['name'] for column in inspect(connection).get_columns('categories')}
        assert connection.execute(text("SELECT name FROM categories WHERE id='c1'")).scalar_one() == 'Benzina'
    engine.dispose()
