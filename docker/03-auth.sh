#!/bin/sh
# Prepare Postgres for the `auth` service (supabase/gotrue). It keeps its users
# in its own `auth` schema in this database and runs its own migrations.
# Runs after 02-security.sql (docker-entrypoint-initdb.d name order). It is safe
# to run again by hand: docker compose exec db sh /docker-entrypoint-initdb.d/03-auth.sh
# The entrypoint sources this file, so do not call `exit` here.
: "${AUTH_DB_PASSWORD:?set AUTH_DB_PASSWORD (the gotrue login password)}"

# \gexec runs the generated statement only when the role is missing.
# `postgres`: gotrue migration 20240612123726 grants SELECT to it and fails if
# the role does not exist. This image has no such role (the superuser is bujo),
# so an empty nologin role stands in. It owns nothing and can do nothing.
# psql :'pw' quotes the value as a SQL literal, so no character can break out.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v pw="$AUTH_DB_PASSWORD" <<'SQL'
select 'create role postgres nologin'
  where not exists (select from pg_roles where rolname = 'postgres') \gexec
select 'create role supabase_auth_admin login noinherit'
  where not exists (select from pg_roles where rolname = 'supabase_auth_admin') \gexec
alter role supabase_auth_admin password :'pw';
create schema if not exists auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth;
SQL
