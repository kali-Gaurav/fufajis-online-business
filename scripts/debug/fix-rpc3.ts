import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  try {
    await sql`
CREATE OR REPLACE FUNCTION public.rpc_complete_login_success(
    p_user_id UUID,
    p_email TEXT,
    p_role TEXT,
    p_session_data JSONB,
    p_correlation_id TEXT,
    p_idempotency_key UUID
) RETURNS VOID AS $$
BEGIN
    PERFORM security.rpc_complete_login_success(
        p_user_id, p_email, p_role, p_session_data, p_correlation_id, p_idempotency_key
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'security', 'public';
    `;
    await sql`NOTIFY pgrst, 'reload schema'`;
    console.log('Created public wrapper and reloaded schema');
  } catch(e) { console.error(e) }
  process.exit(0);
}
run();
