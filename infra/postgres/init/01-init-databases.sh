#!/bin/sh
set -eu

# Validate required variables without echoing secret values.
require_nonempty() {
  var_name="$1"
  var_value="$2"
  if [ -z "$var_value" ]; then
    echo "Missing required environment variable: $var_name" >&2
    exit 1
  fi
}

validate_identifier() {
  var_name="$1"
  var_value="$2"
  require_nonempty "$var_name" "$var_value"
  case "$var_value" in
    [0-9]*|*[!a-zA-Z0-9_]*)
      echo "Invalid PostgreSQL identifier for $var_name" >&2
      exit 1
      ;;
  esac
}

validate_identifier "POSTGRES_USER" "${POSTGRES_USER:-}"
validate_identifier "APP_DB_NAME" "${APP_DB_NAME:-}"
validate_identifier "APP_DB_USER" "${APP_DB_USER:-}"
require_nonempty "APP_DB_PASSWORD" "${APP_DB_PASSWORD:-}"
validate_identifier "CHECKPOINT_DB_NAME" "${CHECKPOINT_DB_NAME:-}"
validate_identifier "CHECKPOINT_DB_USER" "${CHECKPOINT_DB_USER:-}"
require_nonempty "CHECKPOINT_DB_PASSWORD" "${CHECKPOINT_DB_PASSWORD:-}"
validate_identifier "JOB_QUEUE_SCHEMA" "${JOB_QUEUE_SCHEMA:-}"

if [ "$APP_DB_NAME" = "$CHECKPOINT_DB_NAME" ]; then
  echo "APP_DB_NAME and CHECKPOINT_DB_NAME must be distinct" >&2
  exit 1
fi

if [ "$APP_DB_USER" = "$CHECKPOINT_DB_USER" ]; then
  echo "APP_DB_USER and CHECKPOINT_DB_USER must be distinct" >&2
  exit 1
fi

if [ "$APP_DB_USER" = "$POSTGRES_USER" ] || [ "$CHECKPOINT_DB_USER" = "$POSTGRES_USER" ]; then
  echo "Application and checkpoint roles must be distinct from POSTGRES_USER" >&2
  exit 1
fi

run_psql() {
  target_db="$1"
  shift
  psql -v ON_ERROR_STOP=1 --no-psqlrc --quiet --username "$POSTGRES_USER" --dbname "$target_db" "$@"
}

echo "Initializing AegisDrive PostgreSQL roles and isolated databases..."

run_psql postgres \
  -v app_db="$APP_DB_NAME" \
  -v app_user="$APP_DB_USER" \
  -v checkpoint_db="$CHECKPOINT_DB_NAME" \
  -v checkpoint_user="$CHECKPOINT_DB_USER" <<'EOSQL'
\getenv app_password APP_DB_PASSWORD
\getenv checkpoint_password CHECKPOINT_DB_PASSWORD

SELECT format(
  'CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L',
  :'app_user',
  :'app_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app_user')
\gexec

SELECT format(
  'CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L',
  :'checkpoint_user',
  :'checkpoint_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'checkpoint_user')
\gexec

SELECT format('CREATE DATABASE %I OWNER %I', :'app_db', :'app_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'app_db')
\gexec

SELECT format('CREATE DATABASE %I OWNER %I', :'checkpoint_db', :'checkpoint_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'checkpoint_db')
\gexec

ALTER DATABASE :"app_db" OWNER TO :"app_user";
REVOKE ALL ON DATABASE :"app_db" FROM PUBLIC;
REVOKE ALL ON DATABASE :"app_db" FROM :"checkpoint_user";
GRANT ALL ON DATABASE :"app_db" TO :"app_user";

ALTER DATABASE :"checkpoint_db" OWNER TO :"checkpoint_user";
REVOKE ALL ON DATABASE :"checkpoint_db" FROM PUBLIC;
REVOKE ALL ON DATABASE :"checkpoint_db" FROM :"app_user";
GRANT ALL ON DATABASE :"checkpoint_db" TO :"checkpoint_user";
EOSQL

run_psql "$APP_DB_NAME" \
  -v app_user="$APP_DB_USER" \
  -v checkpoint_user="$CHECKPOINT_DB_USER" \
  -v job_schema="$JOB_QUEUE_SCHEMA" <<'EOSQL'
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM :"checkpoint_user";
ALTER SCHEMA public OWNER TO :"app_user";
GRANT ALL ON SCHEMA public TO :"app_user";

CREATE SCHEMA IF NOT EXISTS :"job_schema" AUTHORIZATION :"app_user";
REVOKE ALL ON SCHEMA :"job_schema" FROM PUBLIC;
REVOKE ALL ON SCHEMA :"job_schema" FROM :"checkpoint_user";
ALTER SCHEMA :"job_schema" OWNER TO :"app_user";
GRANT ALL ON SCHEMA :"job_schema" TO :"app_user";

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;
EOSQL

run_psql "$CHECKPOINT_DB_NAME" \
  -v app_user="$APP_DB_USER" \
  -v checkpoint_user="$CHECKPOINT_DB_USER" <<'EOSQL'
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM :"app_user";
ALTER SCHEMA public OWNER TO :"checkpoint_user";
GRANT ALL ON SCHEMA public TO :"checkpoint_user";
EOSQL

echo "AegisDrive PostgreSQL initialization complete."
