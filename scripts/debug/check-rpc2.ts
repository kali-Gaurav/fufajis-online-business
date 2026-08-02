import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  try {
    const res = await sql`SELECT n.nspname, p.proname, pg_get_functiondef(p.oid) 
FROM pg_proc p 
JOIN pg_namespace n ON p.pronamespace = n.oid 
WHERE p.proname = 'rpc_complete_login_success'`;
    console.log(res);
  } catch(e) { console.error(e) }
  process.exit(0);
}
run();
