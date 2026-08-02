# Resend Email Integration Setup

## Overview

Email OTP/verification system using **Resend** API for transactional emails.

## Files Added

1. **`src/services/ResendService.js`** - Resend email service
2. **`src/routes/email-otp.js`** - OTP request/verification endpoints
3. **Update to `src/app.js`** - Route registration

## Environment Variables

Already set in `.env`:
```
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=noreply@fufaji.app  # Optional: defaults to noreply@fufaji.app
```

**Replace `your_resend_api_key` with your actual Resend API key from https://resend.com/api-keys**

## Installation

```bash
npm install resend
```

Or if using Render, just push code — Render will run `npm install` automatically.

## API Endpoints

### 1. Request OTP via Email

**POST** `/auth/email/request-otp`

```json
{
  "email": "user@example.com",
  "purpose": "signup"  // or "login", "password_reset", "email_verification"
}
```

**Response:**
```json
{
  "success": true,
  "message": "OTP sent to user@example.com",
  "expiresIn": 600,
  "purpose": "signup"
}
```

**Rate Limiting:**
- Max 3 requests per 15 minutes
- Max 10 requests per hour

### 2. Verify OTP Code

**POST** `/auth/email/verify-otp`

```json
{
  "email": "user@example.com",
  "code": "123456",
  "purpose": "signup"
}
```

**Response (Login/Signup):**
```json
{
  "success": true,
  "token": "custom_auth_token",
  "user": {
    "id": "user_id",
    "email": "user@example.com",
    "name": "user",
    "verified": true
  }
}
```

**Response (Password Reset):**
```json
{
  "success": true,
  "resetToken": "reset_token_hash",
  "message": "Email verified. You can now reset your password."
}
```

## Usage in Flutter App

### Example: Email Sign-Up

```dart
// 1. Request OTP
final response = await http.post(
  Uri.parse('https://api.fufaji.app/auth/email/request-otp'),
  headers: {'Content-Type': 'application/json'},
  body: jsonEncode({
    'email': 'user@example.com',
    'purpose': 'signup',
  }),
);

// 2. User enters OTP in UI
// 3. Verify OTP
final verifyResponse = await http.post(
  Uri.parse('https://api.fufaji.app/auth/email/verify-otp'),
  headers: {'Content-Type': 'application/json'},
  body: jsonEncode({
    'email': 'user@example.com',
    'code': '123456',
    'purpose': 'signup',
  }),
);

if (verifyResponse.statusCode == 200) {
  final data = jsonDecode(verifyResponse.body);
  final token = data['token'];
  // Store token + user data locally
}
```

## Email Templates

All emails are styled with Fufaji branding:

- **OTP Code** - 6-digit verification code (valid 10 min)
- **Welcome Email** - Sent on first signup
- **Password Reset** - Reset link + instructions
- **Account Deletion** - Confirmation email

## Features

✅ **Rate Limiting** - Prevent abuse
✅ **OTP Expiry** - 10-minute validity
✅ **Attempt Limits** - Max 5 failed attempts
✅ **Auto User Creation** - Creates user on first signup
✅ **Welcome Email** - Auto-sent on signup
✅ **Reset Token** - Secure password reset flow
✅ **Custom Email Subject** - Purpose-based subject lines

## Security

- OTPs stored in **Redis** (not database)
- Attempt tracking prevents brute force
- Email validation before sending
- HMAC-signed tokens for password reset

## Testing Locally

```bash
# Update .env with Resend API key
RESEND_API_KEY=your_actual_key

# Start backend
npm run dev

# Test OTP request
curl -X POST http://localhost:3000/auth/email/request-otp \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "purpose": "login"
  }'

# Verify OTP (check email for code)
curl -X POST http://localhost:3000/auth/email/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "code": "123456",
    "purpose": "login"
  }'
```

## Next Steps

1. **Verify Resend API key** is correct in `.env`
2. **Update Flutter app** to call these endpoints
3. **Configure from email** - Update `RESEND_FROM_EMAIL` if using custom domain
4. **Test OTP flow** locally before deploying

## Troubleshooting

### Emails not sending?

Check:
1. `RESEND_API_KEY` is valid
2. `RESEND_FROM_EMAIL` is registered in Resend
3. Resend quota not exceeded

### OTP not received?

- Check spam folder
- Verify email address is correct
- Rate limit may have blocked (wait 15 min)

### Custom domain emails?

Update `.env`:
```
RESEND_FROM_EMAIL=noreply@yourdomain.com
```

Must be verified in Resend dashboard first.
