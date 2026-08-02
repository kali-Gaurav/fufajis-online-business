import postgres from 'postgres';
import * as crypto from 'crypto';

const sql = postgres(process.env.DATABASE_URL as string);

async function run() {
  const email = 'verify_auth_test_1783423283398@fufaji.local';
  
  // Test RPC
  const rpcRes = await sql`SELECT public.rpc_get_credential_by_email(${email}) as cred`;
  console.log('RPC Result:', rpcRes[0]?.cred);

  // Test crypto (simulating Edge Function crypto)
  // Web Crypto is globalThis.crypto, but in Node we use crypto.webcrypto
  const webcrypto = crypto.webcrypto;
  const password = 'StrongPass123!';
  const salt = '765d7276d1c98ad3';
  const storedHash = '560391e984e7f09acd146b685b0fdbb27ae2a95cb888516ba139240a3a038633';

  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const saltBuf = encoder.encode(salt);

  const key = await webcrypto.subtle.importKey(
    'raw',
    saltBuf,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  let result = await webcrypto.subtle.sign('HMAC', key, data);
  for (let i = 1; i < 10000; i++) {
    result = await webcrypto.subtle.sign('HMAC', key, result);
  }

  const computedHash = Array.from(new Uint8Array(result))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  console.log('Computed Hash:', computedHash);
  console.log('Matches:', computedHash === storedHash);

  await sql.end();
}
run();
