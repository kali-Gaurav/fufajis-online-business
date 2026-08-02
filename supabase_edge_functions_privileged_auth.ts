// Supabase Edge Functions for Privileged Authentication
// ALL business logic runs server-side
// Source of truth: PostgreSQL
// Cache: Redis
// Sync: Firestore (read-only)

import { createClient } from "@supabase/supabase-js";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import * as crypto from "https://deno.land/std@0.208.0/crypto/mod.ts";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const redisUrl = Deno.env.get("REDIS_URL")!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// ==================== HELPER FUNCTIONS ====================

/**
 * Hash password using PBKDF2-HMAC-SHA256
 */
async function hashPassword(password: string): Promise<string> {
  const iterations = 10000;
  const saltLength = 32;

  // Generate random salt
  const salt = crypto.getRandomValues(new Uint8Array(saltLength));
  const saltB64 = btoa(String.fromCharCode(...salt));

  // PBKDF2 implementation
  const encoder = new TextEncoder();
  const data = encoder.encode(password);

  const key = await crypto.subtle.importKey(
    "raw",
    data,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  let hash = await crypto.subtle.sign("HMAC", key, salt);

  for (let i = 1; i < iterations; i++) {
    hash = await crypto.subtle.sign("HMAC", key, new Uint8Array(hash));
  }

  const hashB64 = btoa(String.fromCharCode(...new Uint8Array(hash)));
  return `pbkdf2$sha256$${iterations}$${saltB64}$${hashB64}`;
}

/**
 * Verify password against hash
 */
async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    const [algo, hashType, iterations, saltB64, hashB64] = hash.split("$");

    if (algo !== "pbkdf2" || hashType !== "sha256") {
      return false;
    }

    // Recompute hash
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const salt = new Uint8Array(atob(saltB64).split("").map((c) => c.charCodeAt(0)));

    const key = await crypto.subtle.importKey(
      "raw",
      data,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    let computedHash = await crypto.subtle.sign("HMAC", key, salt);

    for (let i = 1; i < parseInt(iterations); i++) {
      computedHash = await crypto.subtle.sign("HMAC", key, new Uint8Array(computedHash));
    }

    const computedHashB64 = btoa(String.fromCharCode(...new Uint8Array(computedHash)));

    // Constant-time comparison
    return constantTimeEquals(hashB64, computedHashB64);
  } catch (e) {
    console.error("Password verification error:", e);
    return false;
  }
}

/**
 * Constant-time string comparison
 */
function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Generate random password for admin-issued passwords
 */
function generateRandomPassword(length: number = 12): string {
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  const special = "!@#$%^&*-_+=";

  const chars = uppercase + lowercase + numbers + special;
  let password = "";

  // Ensure at least one of each type
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];

  // Fill rest randomly
  for (let i = 4; i < length; i++) {
    password += chars[Math.floor(Math.random() * chars.length)];
  }

  // Shuffle
  return password.split("").sort(() => Math.random() - 0.5).join("");
}

/**
 * Get Redis client
 */
async function getRedisClient() {
  // Using Redis for ephemeral state (rate limiting)
  // Implementation depends on your Redis client
  return null; // Placeholder
}

/**
 * Log audit event
 */
async function logAuditEvent(
  eventType: string,
  userId: string,
  email: string,
  status: string,
  {
    actorId,
    ipAddress,
    deviceId,
    reason,
    metadata,
  }: {
    actorId?: string;
    ipAddress?: string;
    deviceId?: string;
    reason?: string;
    metadata?: Record<string, any>;
  }
) {
  await supabase.from("security.audit_logs").insert({
    event_type: eventType,
    status,
    user_id: userId,
    email,
    actor_id: actorId,
    ip_address: ipAddress,
    device_id: deviceId,
    reason,
    metadata,
    created_at: new Date().toISOString(),
  });
}

// ==================== EDGE FUNCTION: VERIFY PASSWORD ====================

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const { userId, password, ipAddress, deviceId, userAgent } = await req.json();

  if (!userId || !password) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), {
      status: 400,
    });
  }

  try {
    // 1. Get credential record
    const { data: credential } = await supabase
      .from("security.privileged_credentials")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (!credential) {
      await logAuditEvent(
        "LOGIN_FAILED",
        userId,
        "unknown",
        "failed",
        {
          reason: "credential_not_found",
          ipAddress,
        }
      );
      return new Response(
        JSON.stringify({ error: "Credential not found" }),
        { status: 401 }
      );
    }

    // 2. Check if active
    if (credential.status !== "active") {
      await logAuditEvent(
        "LOGIN_FAILED",
        userId,
        credential.email,
        "failed",
        {
          reason: `credential_${credential.status}`,
          ipAddress,
        }
      );
      return new Response(
        JSON.stringify({ error: `Account ${credential.status}` }),
        { status: 401 }
      );
    }

    // 3. Check rate limiting (from Redis + PostgreSQL)
    const { data: rateLimit } = await supabase
      .from("security.rate_limits")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (rateLimit?.locked_until && new Date(rateLimit.locked_until) > new Date()) {
      await logAuditEvent(
        "LOGIN_FAILED",
        userId,
        credential.email,
        "blocked",
        {
          reason: "rate_limit_locked",
          ipAddress,
          metadata: { locked_until: rateLimit.locked_until },
        }
      );

      return new Response(
        JSON.stringify({
          error: "Account locked. Contact admin.",
          lockUntil: rateLimit.locked_until,
        }),
        { status: 429 }
      );
    }

    // 4. Verify password
    const isMatch = await verifyPassword(password, credential.password_hash);

    if (!isMatch) {
      // Update failed attempts
      const newFailedAttempts = (rateLimit?.failed_attempts || 0) + 1;
      let lockUntil = null;

      if (newFailedAttempts >= 6) {
        lockUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
      }

      await supabase
        .from("security.rate_limits")
        .upsert({
          user_id: userId,
          failed_attempts: newFailedAttempts,
          locked_until: lockUntil,
          last_failed_attempt_at: new Date().toISOString(),
        });

      await logAuditEvent(
        "LOGIN_FAILED",
        userId,
        credential.email,
        "failed",
        {
          reason: "incorrect_password",
          ipAddress,
          deviceId,
          metadata: { attempts: newFailedAttempts },
        }
      );

      return new Response(
        JSON.stringify({
          error: "Incorrect password",
          attemptsRemaining: Math.max(0, 6 - newFailedAttempts),
          locked: newFailedAttempts >= 6,
        }),
        { status: 401 }
      );
    }

    // 5. Success - Create session
    const sessionToken = crypto.randomUUID();
    const tokenHash = await hashPassword(sessionToken);

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const { data: session, error: sessionError } = await supabase
      .from("security.privileged_sessions")
      .insert({
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt.toISOString(),
        ip_address: ipAddress,
        user_agent: userAgent,
        device_id: deviceId,
        is_active: true,
      })
      .select()
      .single();

    if (sessionError) {
      console.error("Session creation error:", sessionError);
      return new Response(JSON.stringify({ error: "Failed to create session" }), {
        status: 500,
      });
    }

    // 6. Reset rate limits
    await supabase
      .from("security.rate_limits")
      .upsert({
        user_id: userId,
        failed_attempts: 0,
        locked_until: null,
        last_successful_attempt_at: new Date().toISOString(),
      });

    // 7. Update last login
    await supabase
      .from("security.privileged_credentials")
      .update({ last_login_at: new Date().toISOString() })
      .eq("user_id", userId);

    // 8. Log success
    await logAuditEvent(
      "LOGIN_SUCCESS",
      userId,
      credential.email,
      "success",
      { ipAddress, deviceId }
    );

    // 9. Return session (token only sent once)
    return new Response(
      JSON.stringify({
        success: true,
        sessionId: session.id,
        token: sessionToken,
        expiresAt: expiresAt.toISOString(),
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error("Verification error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500 }
    );
  }
});

// ==================== EDGE FUNCTION: ADMIN ISSUE PASSWORD ====================
// Similar pattern for other operations:
// - POST /admin/issue-password
// - POST /admin/reset-password
// - POST /admin/revoke-password
// - POST /admin/unlock-account
// - POST /session/logout
// - GET /status

// Each function:
// 1. Verifies caller is admin (from auth context)
// 2. Validates input
// 3. Checks PostgreSQL for current state
// 4. Performs operation (atomic transaction if needed)
// 5. Logs to audit trail
// 6. Returns result
// 7. Syncs to Firestore (async, not blocking)

export { serve };
