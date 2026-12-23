#!/bin/sh
# DOCK-1: set the PostgREST login password from the environment, never from SQL.
# Runs between 01-schema.sql (which creates `authenticator` with no password,
# so it cannot log in) and 02-security.sql (docker-entrypoint-initdb.d name order).
# The entrypoint sources this file, so do not call `exit` here.
: "${AUTHENTICATOR_PASSWORD:?set AUTHENTICATOR_PASSWORD (the PostgREST login password)}"

# psql :'pw' quotes the value as a SQL literal, so no character in it can break out.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v pw="$AUTHENTICATOR_PASSWORD" <<'SQL'
alter role authenticator password :'pw';
SQL
