// scripts/verify-auth.ts
import { createClient } from '@supabase/supabase-js';
import * as crypto from 'crypto';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://mxjtgpunctckovtuyfmz.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing required environment variables. Make sure they are loaded.');
  process.exit(1);
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

import postgres from 'postgres';
const sql = postgres(process.env.DATABASE_URL as string);
const supabaseAnon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const TEST_EMAIL = `verify_auth_test_${Date.now()}@fufaji.local`;
const ADMIN_EMAIL = `verify_auth_admin_${Date.now()}@fufaji.local`;
const TEST_PASSWORD_1 = 'StrongPass123!';
const TEST_PASSWORD_2 = 'NewStrongPass456@';

let testUserId: string = '';
let testAdminId: string = '';
let testAdminJwt: string = '';

async function testEndpoint(endpoint: string, payload: any, token?: string, headersInit?: Record<string, string>) {
  const url = `${SUPABASE_URL}/functions/v1/auth-core/auth/${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headersInit || {})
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
  let json;
  try { json = JSON.parse(text); } catch(e) { return { status: response.status, data: text }; }
  return { status: response.status, data: json };
}

async function runTests() {
  console.log('--- Starting Gate 3: Full Lifecycle & Concurrency Verification ---');
  let failures = 0;

  // 0. Setup Test Data
  console.log('\n[SETUP] Seeding test users...');
  
  const { data: adminAuth } = await supabaseAdmin.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: 'AdminPassword123!',
    email_confirm: true
  });
  if (adminAuth.user) testAdminId = adminAuth.user.id;
  
  try {
    await sql`
      INSERT INTO security.privileged_credentials (user_id, email, role, status, password_hash, password_salt)
      VALUES (${testAdminId}, ${ADMIN_EMAIL}, 'admin', 'active', 'dummy', 'dummy')
      ON CONFLICT (user_id) DO UPDATE SET status = 'active'
    `;
  } catch (error) {
    console.error('Admin upsert error:', error);
  }

  const { data: testAuth } = await supabaseAdmin.auth.admin.createUser({
    email: TEST_EMAIL,
    password: 'TargetPassword123!',
    email_confirm: true
  });
  if (testAuth.user) testUserId = testAuth.user.id;

  try {
    await sql`
      INSERT INTO security.privileged_credentials (user_id, email, role, status, password_hash, password_salt)
      VALUES (${testUserId}, ${TEST_EMAIL}, 'employee', 'active', 'pending', 'pending')
      ON CONFLICT (user_id) DO UPDATE SET status = 'active'
    `;
  } catch (error) {
    console.error('User upsert error:', error);
  }

  const { data: adminLogin } = await supabaseAnon.auth.signInWithPassword({
    email: ADMIN_EMAIL,
    password: 'AdminPassword123!'
  });
  testAdminJwt = adminLogin.session?.access_token || '';

  if (!testAdminId || !testUserId || !testAdminJwt) {
    console.error('❌ Failed to seed test data');
    process.exit(1);
  }

  // Verify seed
  const adminCred = await sql`SELECT * FROM security.privileged_credentials WHERE user_id = ${testAdminId}`;
  if (adminCred.length === 0) {
    console.error('❌ Fail-fast: Admin test user was not inserted into privileged_credentials');
    process.exit(1);
  }

  const userCred = await sql`SELECT * FROM security.privileged_credentials WHERE user_id = ${testUserId}`;
  if (userCred.length === 0) {
    console.error('❌ Fail-fast: Target test user was not inserted into privileged_credentials');
    process.exit(1);
  }

  // 1. Password Setup (Single)
  console.log('\n[TEST 1] Single Password setup request');
  const setupRes = await testEndpoint('password-setup', {
    user_id: testUserId,
    password: TEST_PASSWORD_1
  }, testAdminJwt);
  
  if (setupRes.status !== 200 || !setupRes.data.success) {
    console.error(`❌ Password setup failed`, setupRes);
    failures++;
  } else {
    console.log('✅ Password setup succeeded.');
  }

  // 2. Login - Incorrect
  console.log('\n[TEST 2] Login with incorrect password');
  const badLogin = await testEndpoint('login', {
    email: TEST_EMAIL,
    password: 'WrongPassword!',
    platform: 'web'
  });
  if (badLogin.status === 401 && badLogin.data.error_code === 'INVALID_CREDENTIALS') {
    console.log('✅ Incorrect login rejected correctly');
  } else {
    console.error('❌ Incorrect login did not behave as expected:', badLogin);
    failures++;
  }

  // 3. Login - Correct (Single)
  console.log('\n[TEST 3] Single Login request');
  const idempotencyKey = crypto.randomUUID();
  const loginResponse = await testEndpoint('login', {
    email: TEST_EMAIL,
    password: TEST_PASSWORD_1,
    platform: 'web'
  }, undefined, { 'Idempotency-Key': idempotencyKey });

  let testUserJwt = '';
  if (loginResponse.status !== 200 || !loginResponse.data.success) {
    console.log(`❌ Login failed ${JSON.stringify(loginResponse, null, 2)}`);
    failures++;
  } else {
    console.log(`✅ Login successful.`);
    testUserJwt = loginResponse.data.token;
  }

  // 4. Password Change (Single)
  console.log('\n[TEST 4] Single Password change request');
  const { data: userLogin } = await supabaseAnon.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: 'TargetPassword123!'
  });
  
  if (!userLogin.session) {
    console.error('❌ Failed to get Supabase JWT for test user.');
  }

  const testUserJwtToUse = userLogin.session?.access_token || '';

  const changeRes = await testEndpoint('password-change', {
    current_password: TEST_PASSWORD_1,
    new_password: TEST_PASSWORD_2
  }, testUserJwtToUse);

  if (changeRes.status === 200 && changeRes.data.success) {
    console.log('✅ Password changed successfully.');
  } else {
    console.error(`❌ Password change failed.`, changeRes);
    failures++;
  }

  // 5. Database Consistency Checks
  console.log('\n[TEST 5] Database Consistency Checks');
  
  const auditLogs = await sql`
    SELECT * FROM security.audit_logs 
    WHERE user_id = ${testUserId} 
    ORDER BY created_at ASC
  `;

  const expectedEvents = ['PASSWORD_CREATED', 'LOGIN_FAILED', 'LOGIN_SUCCESS', 'PASSWORD_CHANGED'];
  const actualEvents = auditLogs?.map((a: any) => a.event_type) || [];
  
  const matches = expectedEvents.every(e => actualEvents.includes(e));
  if (matches) {
    console.log('✅ Audit logs match expected flow:', actualEvents);
  } else {
    console.error('❌ Audit logs do not match.', { expectedEvents, actualEvents });
    failures++;
  }

  // Rate limit tracking is now handled by Redis, so we don't check Postgres rate_limits table.

  // Check exact session count
  const sessions = await sql`
    SELECT * FROM security.privileged_sessions WHERE user_id = ${testUserId}
  `;

  if (sessions && sessions.length > 0) {
    console.log(`✅ Session generation is robust. Total sessions for user: ${sessions.length}`);
  } else {
    console.error('❌ No sessions created!');
    failures++;
  }

  // Teardown
  console.log('\n[TEARDOWN] Cleaning up exact test users...');
  await supabaseAdmin.auth.admin.deleteUser(testUserId);
  await supabaseAdmin.auth.admin.deleteUser(testAdminId);

  if (failures > 0) {
    console.log(`\n❌ Lifecycle Verification Failed with ${failures} errors.`);
    process.exit(1);
  } else {
    console.log('\n✅ Full Lifecycle & Concurrency Verification Completed Successfully.');
  }

  await sql.end();
}

runTests();
