import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  try {
    await sql`DROP FUNCTION IF EXISTS public.rpc_complete_login_success(text, text, text, jsonb, text, uuid)`;
    await sql`DROP FUNCTION IF EXISTS security.rpc_complete_login_success(text, text, text, jsonb, text, uuid)`;
    console.log('Dropped text overloads');
  } catch(e) { console.error(e) }
  process.exit(0);
}
run();
