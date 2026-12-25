-- Run once per database as its local provisioning administrator.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sepherix_migrator') THEN
    CREATE ROLE sepherix_migrator LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sepherix_runtime') THEN
    CREATE ROLE sepherix_runtime LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sepherix_platform') THEN
    CREATE ROLE sepherix_platform LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
  IF EXISTS (
    SELECT FROM pg_roles
    WHERE rolname IN ('sepherix_migrator', 'sepherix_runtime', 'sepherix_platform')
      AND (NOT rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
  ) OR EXISTS (
    SELECT FROM pg_auth_members JOIN pg_roles ON member = pg_roles.oid
    WHERE rolname IN ('sepherix_migrator', 'sepherix_runtime', 'sepherix_platform')
  ) THEN
    RAISE EXCEPTION 'Existing SEPHERIX roles have unexpected privileges';
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS sepherix AUTHORIZATION sepherix_migrator;
CREATE SCHEMA IF NOT EXISTS sepherix_migrations AUTHORIZATION sepherix_migrator;
REVOKE ALL ON SCHEMA sepherix, sepherix_migrations FROM PUBLIC;
GRANT USAGE ON SCHEMA sepherix TO sepherix_runtime, sepherix_platform;
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM pg_namespace
    WHERE nspname IN ('sepherix', 'sepherix_migrations')
      AND pg_get_userbyid(nspowner) <> 'sepherix_migrator'
  ) THEN
    RAISE EXCEPTION 'Existing SEPHERIX schemas have unexpected owners';
  END IF;
END $$;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SELECT format('REVOKE CREATE, TEMP ON DATABASE %I FROM PUBLIC', current_database()) \gexec
-- Drizzle issues CREATE SCHEMA IF NOT EXISTS even for a provisioned ledger.
SELECT format('GRANT CREATE ON DATABASE %I TO sepherix_migrator', current_database()) \gexec
COMMIT;
