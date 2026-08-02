# Unify Database Schema and Run Integration Tests

The database schema is currently severely fragmented across four different migration directories (db/migrations, src/db/migrations, migrations, and supabase/migrations). The testing framework is attempting to truncate tables that don't currently exist in the Supabase instance, causing the integration tests to fail.

## User Review Required
> [!CAUTION]
> The test suite uses the DATABASE_URL in your .env file (postgresql://postgres.mxjt...). To proceed with integration testing, we must synchronize the Supabase database with the latest application code schema. This requires dropping the current schema in the Supabase database and running the new unified migrations.
> **This will permanently delete all existing data in that Supabase project.** 
> Please reply with **'APPROVE'** if this Supabase project is purely for testing/development and it is safe to wipe it clean.

## Proposed Changes
1. Create a scripts/apply-unified-migrations.js script to connect to the Supabase database.
2. The script will drop the existing public schema and recreate it cleanly.
3. The script will sequentially apply the correct, final migration schemas needed for Phase 4 (Authentication, Profiles, Checkout, Warehouse, Delivery).
4. Update pool.js to completely skip automatic migrations (since we will manage it cleanly via the script).
5. Re-run 
px jest src/__tests__/integration to verify the End-to-End order lifecycle.

## Verification Plan
We will know this was successful when the e2e-order-lifecycle.test.js passes without elation does not exist or column does not exist errors.
