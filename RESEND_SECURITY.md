# Resend Email OTP - Security Implementation

## Overview

Secure, production-grade email OTP authentication system with:
- ✅ **Argon2 Hashing** - OTPs never stored in plain text
- ✅ **PostgreSQL Storage** - Verified source of truth
- ✅ **Rate Limiting** - Prevents brute force & abuse
- ✅ **Cooldown Periods** - 60-second delay between requests
- ✅ **Automatic Cleanup** - Expired records deleted every 5 minutes
- ✅ **Audit Logging** - All attempts tracked

---

## Database Schema

```sql
CREATE TABLE email_verifications (
  id UUID PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  purpose VARCHAR(50) NOT NULL,  -- signup|login|password_reset|email_verification
  otp_hash TEXT NOT NULL,         -- NEVER plain OTP
  expires_at TIMESTAMP NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL,

  CONSTRAINT unique_email_purpose UNIQUE (email, purpose)
);

-- Indexes for fast lookups and cleanup
CREATE INDEX idx_email_verifications_email_purpose ON email_verifications(email, purpose);
CREATE INDEX idx_email_verifications_expires_at ON email_verifications(expires_at);
```

---

## OTP Flow (Secure)

### 1. Request OTP

```
Client Request
    ↓
Validate email
    ↓
Check rate limits (5/hour, 30/day)
    ↓
Check cooldown (60 seconds)
    ↓
Generate OTP (crypto random: 100000-999999)
    ↓
Hash with Argon2 (NOT plain text)
    ↓
Store hash in PostgreSQL
    ↓
Send plain OTP via Resend email
    ↓
Delete plain OTP from memory
    ↓
Return success (no OTP shown to anyone)
```

**Why this is secure:**
- ✅ OTP is hashed before storage
- ✅ If database is compromised, OTPs cannot be recovered
- ✅ Even if Redis cache is compromised, only rate-limit keys exist (no OTPs)
- ✅ Rate limiting prevents automated attacks

### 2. Verify OTP

```
Client sends email + code
    ↓
Fetch record from PostgreSQL
    ↓
Check expiry (10 minutes)
    ↓
Check attempts (max 5)
    ↓
Verify code against hash with Argon2.verify()
    ↓
If match → mark verified, delete OTP
    ↓
If no match → increment attempts
    ↓
If 5 attempts → delete OTP, force new request
    ↓
Return custom token / reset token
```

**Why this is secure:**
- ✅ Hash verification is constant-time (prevents timing attacks)
- ✅ Attempts tracked to prevent brute force
- ✅ Expired OTPs cannot be verified
- ✅ OTP deleted immediately after successful verification

---

## Rate Limiting

### Request Rate Limits

```
5 OTPs per hour per email     (3600 seconds)
30 OTPs per day per email     (86400 seconds)
60 second cooldown between requests
```

**Stored in Redis** (not in PostgreSQL):
```
otp:rate:1h:{email}      → counter
otp:rate:1d:{email}      → counter
otp:cooldown:{email}:{purpose} → "1" (presence check)
```

### Attempt Limits

```
Max 5 failed verification attempts
After 5 fails → OTP deleted (force new request)
```

**Stored in PostgreSQL**:
```
email_verifications.attempts = 0-5
```

---

## Hashing Algorithm: Argon2

**Why Argon2 over bcrypt/scrypt:**
- ✅ Resistant to GPU/ASIC attacks
- ✅ Memory-hard function
- ✅ Better for hashing short values (OTPs)
- ✅ Industry standard (OWASP approved)

**Implementation:**

```javascript
const argon2 = require('argon2');

// Hash OTP before storage
const hashedOtp = await argon2.hash(otp, {
  type: argon2.argon2i,        // Memory-hard variant
  memoryCost: 2 ** 16,         // 64 MB
  timeCost: 3,                 // 3 iterations
  parallelism: 1,              // Single thread
});

// Verify OTP (constant-time)
const isValid = await argon2.verify(hashedOtp, userProvidedCode);
```

**Why these settings:**
- Memory-hard prevents GPU cracking
- 64 MB + 3 iterations = ~100ms per hash (acceptable for UX)
- Constant-time comparison prevents timing attacks

---

## Files & Implementation

### Backend Files

1. **`ResendService.js`** - Resend email client
2. **`routes/email-otp.js`** - OTP request/verify endpoints
3. **`jobs/email-verification-cleanup.js`** - Cleanup expired records
4. **`migrations/004_create_email_verifications.sql`** - Database schema
5. **`package.json`** - Added `argon2` + `resend` dependencies

### Endpoints

```
POST /auth/email/request-otp
  Body: { email, purpose }
  Response: { success, message, expiresIn }
  
POST /auth/email/verify-otp
  Body: { email, code, purpose }
  Response: { success, token?, resetToken? }
```

### Cron Jobs

```
Every 5 minutes:
  - Delete expired OTP records (expires_at < NOW)
  - Delete stale unverified records (>24h old)
```

---

## Environment Variables

```bash
# API
RESEND_API_KEY=re_xxxxxxxxxxxxx          # From resend.com/api-keys
RESEND_FROM_EMAIL=noreply@fufaji.app     # Verified sender

# Database (already set)
DATABASE_URL=postgresql://...
SUPABASE_URL=...
SUPABASE_SECRET_KEY=...

# Rate Limiting (already set)
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

---

## Security Checklist

| Item | Status | Notes |
|------|--------|-------|
| OTP hashing | ✅ | Argon2 before storage |
| Plain OTP deletion | ✅ | Deleted from memory after hash |
| Rate limiting | ✅ | 5/hour, 30/day per email |
| Cooldown periods | ✅ | 60 seconds between requests |
| Attempt tracking | ✅ | Max 5 attempts, then delete |
| Expiry enforcement | ✅ | 10 minutes, checked on verify |
| Database schema | ✅ | Unique constraint on email+purpose |
| Cleanup job | ✅ | Runs every 5 minutes |
| Error messages | ✅ | No information leakage |
| Rate limit headers | ✅ | Retry-After returned |
| Audit logging | ✅ | All attempts tracked in DB |
| API key security | ✅ | Only in .env, never in code |

---

## Testing Checklist

- [ ] Request OTP → check rate limit works
- [ ] Verify OTP → check hash verification works
- [ ] Invalid OTP → check attempt counter
- [ ] 5 failed attempts → check OTP deleted
- [ ] Expired OTP → check deletion
- [ ] Cleanup job → verify stale records removed
- [ ] Email received → check Resend dashboard
- [ ] Database isolation → verify unique constraint

---

## Monitoring

Watch these metrics in production:

1. **OTP Request Rate**
   ```sql
   SELECT email, COUNT(*) as attempts
   FROM email_verifications
   WHERE created_at > NOW() - INTERVAL '1 hour'
   GROUP BY email
   ORDER BY attempts DESC;
   ```

2. **Failed Verifications**
   ```sql
   SELECT email, purpose, COUNT(*) as failed_attempts
   FROM email_verifications
   WHERE attempts >= 3
     AND created_at > NOW() - INTERVAL '24 hours'
   GROUP BY email, purpose;
   ```

3. **Cleanup Job Health**
   - Check logs for `[EmailVerificationCleanup]` every 5 minutes
   - Alert if job fails or runs slowly

4. **Resend Delivery**
   - Check Resend dashboard for bounce/complaint rates
   - Monitor email opens (if enabled)

---

## Potential Attacks & Mitigations

| Attack | Prevention |
|--------|-----------|
| Brute force (try all 6 digits) | Max 5 attempts, then new OTP |
| Rate limit bypass | Track per-email, per-day limits |
| Timing attacks | Constant-time Argon2 verification |
| Database compromise | OTPs hashed (Argon2) |
| Session hijacking | Custom token only after OTP verified |
| Spam registration | Cooldown + daily limits |
| OTP reuse | Deleted immediately after verification |
| Rainbow tables | Argon2 salting + high memory cost |

---

## Future Improvements

1. **Email Verification via Link** (optional)
   - Send unique token instead of OTP
   - Token stored in email_verifications table
   - Click link to auto-verify (no OTP entry needed)

2. **Passwordless Login with 2FA**
   - OTP + email verification required for sensitive ops
   - Backup codes for account recovery

3. **Progressive Rate Limiting**
   - Stricter limits for repeated failures
   - IP-based rate limiting for signup

4. **CAPTCHA Integration**
   - Add CAPTCHA to OTP request if rate limit hit
   - Prevent automated attacks

5. **Analytics Dashboard**
   - Track OTP success rates by region
   - Identify patterns in failed attempts

---

## Questions?

See `RESEND_SETUP.md` for API endpoint details.
See `RESEND_INTEGRATION_GUIDE.md` for Flutter integration.
