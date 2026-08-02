-- ROLLBACK SCRIPT FOR PHASES 1 AND 2
-- WARNING: This will destroy the security schema and ALL privileged authentication data.
-- Do not run in production unless you are prepared to lose all session and password history data.

BEGIN;

-- Drop triggers and functions first to avoid dependency issues
DROP FUNCTION IF EXISTS security.update_privileged_credentials_timestamp CASCADE;
DROP FUNCTION IF EXISTS security.update_session_activity CASCADE;
DROP FUNCTION IF EXISTS security.auto_deactivate_expired_sessions CASCADE;
DROP FUNCTION IF EXISTS security.enforce_password_history_limit CASCADE;
DROP FUNCTION IF EXISTS security.prevent_audit_modification CASCADE;
DROP FUNCTION IF EXISTS security.cleanup_expired_sessions CASCADE;
DROP FUNCTION IF EXISTS security.get_expired_passwords CASCADE;
DROP FUNCTION IF EXISTS security.reset_user_rate_limit CASCADE;
DROP FUNCTION IF EXISTS security.get_account_status CASCADE;
DROP FUNCTION IF EXISTS security.archive_old_audit_logs CASCADE;
DROP FUNCTION IF EXISTS security.get_schema_statistics CASCADE;
DROP FUNCTION IF EXISTS security.is_current_user_admin CASCADE;
DROP FUNCTION IF EXISTS security.user_owns_record CASCADE;
DROP FUNCTION IF EXISTS security.is_service_role CASCADE;
DROP FUNCTION IF EXISTS security.get_schema_version CASCADE;
DROP FUNCTION IF EXISTS security.list_migrations CASCADE;

-- Drop tables in dependency order (though CASCADE handles it, explicit is better)
DROP TABLE IF EXISTS security.password_history CASCADE;
DROP TABLE IF EXISTS security.audit_logs CASCADE;
DROP TABLE IF EXISTS security.rate_limits CASCADE;
DROP TABLE IF EXISTS security.privileged_devices CASCADE;
DROP TABLE IF EXISTS security.privileged_sessions CASCADE;
DROP TABLE IF EXISTS security.privileged_credentials CASCADE;
DROP TABLE IF EXISTS security.schema_metadata CASCADE;

-- Finally drop the schema
DROP SCHEMA IF EXISTS security CASCADE;

COMMIT;
