import fs from 'fs';
import dotenv from 'dotenv';
dotenv.config();
import postgres from 'postgres';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL not found in .env");
  process.exit(1);
}

const sql = postgres(connectionString);

async function runMigration() {
  try {
    const migrationSql = fs.readFileSync('supabase/migrations/20260711_create_supplier_system.sql', 'utf8');
    console.log("Running migration...");
    await sql.unsafe(migrationSql);
    console.log("Migration executed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
}

runMigration();
