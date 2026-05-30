#!/bin/sh
set -e

echo "Applying database migrations..."
alembic upgrade head

echo "Seeding classifiers..."
python -m scrypts.classifiers

echo "Seeding demo entities..."
python -m scrypts.entities

echo "Ensuring admin user exists..."
python -m scrypts.admin

echo "Starting API..."
exec "$@"
