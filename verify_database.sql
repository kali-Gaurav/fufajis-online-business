-- GATE 1 & 2 EXTENDED VERIFICATION SCRIPT

DO $$
DECLARE
  tables text[] := ARRAY['schema_metadata', 'privileged_credentials', 'privileged_sessions', 'privileged_devices', 'rate_limits', 'audit_logs', 'password_history'];
  t text;
  rls_disabled_tables text;
  missing_indexes text;
  missing_fks text;
  missing_triggers text;
BEGIN
  -- 1. Check Schema
  IF NOT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'security') THEN
    RAISE EXCEPTION 'Schema security does not exist';
  END IF;

  -- 2. Check Tables
  FOREACH t IN ARRAY tables
  LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'security' AND table_name = t) THEN
      RAISE EXCEPTION 'Table % does not exist', t;
    END IF;
  END LOOP;

  -- 3. Check RLS is enabled on all tables
  SELECT string_agg(tablename, ', ') INTO rls_disabled_tables
  FROM pg_tables
  WHERE schemaname = 'security' AND rowsecurity = false;
  
  IF rls_disabled_tables IS NOT NULL THEN
    RAISE EXCEPTION 'RLS is not enabled on tables: %', rls_disabled_tables;
  END IF;

  -- 4. Check Functions
  IF NOT EXISTS (SELECT 1 FROM information_schema.routines WHERE routine_schema = 'security' AND routine_name = 'is_current_user_admin') THEN
    RAISE EXCEPTION 'Auth helper functions are missing';
  END IF;

  -- 5. Check Triggers (basic check for presence of at least one trigger per expected table)
  SELECT string_agg(relname, ', ') INTO missing_triggers
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'security' AND c.relkind = 'r'
  AND NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = c.oid AND t.tgisinternal = false)
  AND c.relname IN ('privileged_credentials', 'privileged_sessions', 'rate_limits', 'audit_logs', 'password_history');
  
  IF missing_triggers IS NOT NULL THEN
    RAISE EXCEPTION 'Missing triggers on tables: %', missing_triggers;
  END IF;

  -- If we get here, the checks passed
  RAISE NOTICE 'DATABASE AND SECURITY GATES VERIFIED SUCCESSFULLY: Schema, Tables, RLS, Functions, and Triggers present.';
END $$;
