import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  try {
    await sql`NOTIFY pgrst, 'reload schema'`;
    console.log('Reloaded schema cache');
  } catch(e) { console.error(e) }
  process.exit(0);
}
run();
