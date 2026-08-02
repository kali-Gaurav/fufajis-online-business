import postgres from 'postgres';
import 'dotenv/config';

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  try {
    const res = await sql`SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname = 'rpc_complete_login_success'`;
    console.log(res[0].pg_get_functiondef);
  } catch(e) { console.error(e) }
  process.exit(0);
}
run();
