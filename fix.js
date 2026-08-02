const postgres = require('postgres');

async function fix() {
  const sql = postgres(process.env.DATABASE_URL);
  
  await sql`NOTIFY pgrst, 'reload schema';`;
  console.log('Reloaded PostgREST schema cache!');
  
  await sql.end();
}

fix();
