import { createClient } from '@supabase/supabase-js';

async function run() {
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE!,
    {
      global: {
        headers: { Authorization: '' }
      }
    }
  );

  const email = 'verify_auth_test_1783425102437@fufaji.local'; // The one from the recent run

  console.log('Fetching credential for:', email);
  const { data, error } = await supabase.rpc('rpc_get_credential_by_email', {
    p_email: email
  });
  
  console.log('RPC Result:', JSON.stringify({ data, error }, null, 2));
}

run().catch(console.error);
