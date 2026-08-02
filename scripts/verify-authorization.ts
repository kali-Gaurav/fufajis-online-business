// scripts/verify-authorization.ts
import { createClient } from '@supabase/supabase-js';

import postgres from 'postgres';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://mxjtgpunctckovtuyfmz.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE;
const DATABASE_URL = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || 'postgresql://postgres:postgres@localhost:5432/postgres';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY || !DATABASE_URL) {
  console.error('Missing required environment variables. Make sure they are loaded.');
  process.exit(1);
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const supabaseAnon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const sql = postgres(DATABASE_URL);

let customerId = '';
let customerJwt = '';
let employeeId = '';
let employeeJwt = '';

async function testEndpoint(endpoint: string, payload: any, token?: string) {
  const url = `${SUPABASE_URL}/functions/v1/auth-core/auth/${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });
  
  const text = await response.text();
  try { return { status: response.status, data: JSON.parse(text) }; } 
  catch(e) { return { status: response.status, data: text }; }
}

async function runTests() {
  console.log('--- Starting Gate 3: Authorization (RBAC) Verification ---');
  let failures = 0;

  // Setup
  console.log('\n[SETUP] Seeding RBAC users...');
  
  // 1. Customer
  const { data: cAuth } = await supabaseAdmin.auth.admin.createUser({
    email: 'customer@fufaji.local', password: 'Password123!', email_confirm: true
  });
  customerId = cAuth.user!.id;
  try {
    await sql`
      INSERT INTO security.privileged_credentials (user_id, email, role, status, password_hash, password_salt)
      VALUES (${customerId}, 'customer@fufaji.local', 'customer', 'active', 'x', 'x')
      ON CONFLICT (user_id) DO UPDATE SET status = 'active'
    `;
  } catch (e) { console.error('Customer upsert error:', e); }

  const { data: cLogin } = await supabaseAnon.auth.signInWithPassword({ email: 'customer@fufaji.local', password: 'Password123!' });
  customerJwt = cLogin.session!.access_token;

  // 2. Employee
  const { data: eAuth } = await supabaseAdmin.auth.admin.createUser({
    email: 'employee@fufaji.local', password: 'Password123!', email_confirm: true
  });
  employeeId = eAuth.user!.id;
  try {
    await sql`
      INSERT INTO security.privileged_credentials (user_id, email, role, status, password_hash, password_salt)
      VALUES (${employeeId}, 'employee@fufaji.local', 'employee', 'active', 'x', 'x')
      ON CONFLICT (user_id) DO UPDATE SET status = 'active'
    `;
  } catch (e) { console.error('Employee upsert error:', e); }
  const { data: eLogin } = await supabaseAnon.auth.signInWithPassword({ email: 'employee@fufaji.local', password: 'Password123!' });
  employeeJwt = eLogin.session!.access_token;

  // Tests
  console.log('\n[TEST] Customer accessing admin endpoint (password-setup)');
  const res1 = await testEndpoint('password-setup', { user_id: '123', password: 'x' }, customerJwt);
  if (res1.status === 403 || res1.status === 401 || (res1.status === 400 && res1.data.error_code === 'UNAUTHORIZED')) {
    console.log('✅ Customer rejected from admin endpoint');
  } else {
    console.error('❌ Customer not properly rejected:', res1);
    failures++;
  }

  console.log('\n[TEST] Employee accessing admin endpoint (password-setup)');
  const res2 = await testEndpoint('password-setup', { user_id: '123', password: 'x' }, employeeJwt);
  if (res2.status === 403 || res2.status === 401 || (res2.status === 400 && res2.data.error_code === 'UNAUTHORIZED')) {
    console.log('✅ Employee rejected from admin endpoint');
  } else {
    console.error('❌ Employee not properly rejected:', res2);
    failures++;
  }

  console.log('\n[TEST] Invalid JWT');
  const res3 = await testEndpoint('password-setup', { user_id: '123', password: 'x' }, 'invalid_token');
  if (res3.status === 401) {
    console.log('✅ Invalid JWT rejected');
  } else {
    console.error('❌ Invalid JWT allowed:', res3);
    failures++;
  }

  console.log('\n[TEST] Revoked Account Access');
  await sql`UPDATE security.privileged_credentials SET status = 'revoked' WHERE user_id = ${employeeId}`;
  
  const res4 = await testEndpoint('password-change', { current_password: 'x', new_password: 'y' }, employeeJwt);
  if (res4.status === 403 || res4.status === 401 || (res4.status === 400 && res4.data.error_code === 'UNAUTHORIZED')) {
    console.log('✅ Revoked account correctly blocked even with valid JWT');
  } else {
    console.error('❌ Revoked account still allowed access:', res4);
    failures++;
  }

  // Teardown
  console.log('\n[TEARDOWN] Cleaning up...');
  await supabaseAdmin.auth.admin.deleteUser(customerId);
  await supabaseAdmin.auth.admin.deleteUser(employeeId);

  if (failures > 0) {
    console.log(`\n❌ RBAC Verification Failed with ${failures} errors.`);
    process.exit(1);
  } else {
    console.log('\n✅ RBAC Verification Completed Successfully.');
  }
}

runTests();
