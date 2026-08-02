import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

async function run() {
  try {
    await sql`
CREATE OR REPLACE FUNCTION public.rpc_insert_audit_log(
    p_event_type TEXT,
    p_status TEXT,
    p_user_id TEXT,
    p_reason TEXT,
    p_metadata JSONB,
    p_email TEXT DEFAULT NULL,
    p_role TEXT DEFAULT NULL,
    p_ip_address TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL,
    p_device_id TEXT DEFAULT NULL,
    p_app_version TEXT DEFAULT NULL,
    p_platform TEXT DEFAULT NULL,
    p_actor_id TEXT DEFAULT NULL,
    p_actor_role TEXT DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
    INSERT INTO security.audit_logs (
        event_type, status, user_id, reason, metadata, email, role,
        ip_address, user_agent, device_id, app_version, platform, actor_id, actor_role
    ) VALUES (
        p_event_type, p_status, p_user_id, p_reason, p_metadata, p_email, p_role,
        p_ip_address, p_user_agent, p_device_id, p_app_version, p_platform, p_actor_id, p_actor_role
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'security', 'public';
    `;
    await sql`NOTIFY pgrst, 'reload schema'`;
    console.log('Created public.rpc_insert_audit_log');
  } catch(e) { console.error(e) }
  process.exit(0);
}
run();
