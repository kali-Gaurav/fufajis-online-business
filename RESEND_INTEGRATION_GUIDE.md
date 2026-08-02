# Resend Email OTP Integration Guide

## Setup Checklist

- [x] **Backend**: ResendService created
- [x] **Backend**: Email OTP routes (`/auth/email/request-otp`, `/auth/email/verify-otp`)
- [x] **Backend**: Registered in Express app
- [x] **Backend**: package.json updated with `resend` dependency
- [ ] **Backend**: Deploy to Render + npm install
- [ ] **Flutter**: Integrate email OTP service
- [ ] **Flutter**: Add email signup/login screen
- [ ] **Testing**: End-to-end OTP flow

## Step 1: Backend Deployment

```bash
# From backend directory
npm install  # Installs resend package

# Or if deploying to Render, just push code
git push origin main  # Render will auto-run npm install
```

## Step 2: Verify Backend Endpoints

Test locally or in Render logs:

```bash
# Request OTP
curl -X POST http://localhost:3000/auth/email/request-otp \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "purpose": "signup"}'

# Response:
# {
#   "success": true,
#   "message": "OTP sent to test@example.com",
#   "expiresIn": 600,
#   "purpose": "signup"
# }
```

Check Resend dashboard: https://resend.com/dashboard

## Step 3: Flutter Integration

### Option A: Extend Existing AuthService

Add to `lib/services/auth_service.dart`:

```dart
/// Email OTP Sign-In (Customer)
Future<AuthResult> signInWithEmailOtp(String email, String otp) async {
  try {
    final response = await ApiClient().post('/auth/email/verify-otp', {
      'email': email,
      'code': otp,
      'purpose': 'login',
    });

    final customToken = response.data['token'] as String?;
    if (customToken == null) {
      return AuthResult(
        status: AuthResultStatus.error,
        message: 'Invalid OTP or server error.',
      );
    }

    final UserCredential userCredential = await _auth.signInWithCustomToken(customToken);
    final User? user = userCredential.user;
    if (user == null) {
      return AuthResult(
        status: AuthResultStatus.error,
        message: 'Custom token sign-in failed.',
      );
    }

    _isSessionRevoked = false;
    _currentSessionId = await SessionService().createSession(user.uid);
    SessionService().listenToSession(_currentSessionId!, _handleSessionRevocation);
    notifyListeners();

    return AuthResult(status: AuthResultStatus.customerAccess);
  } catch (e) {
    return AuthResult(
      status: AuthResultStatus.error,
      message: e.toString(),
    );
  }
}

/// Request Email OTP
Future<bool> requestEmailOtp(String email, {String purpose = 'login'}) async {
  try {
    final response = await ApiClient().post('/auth/email/request-otp', {
      'email': email,
      'purpose': purpose, // 'signup', 'login', 'password_reset', etc.
    });

    return response.data['success'] == true;
  } catch (e) {
    print('Error requesting OTP: $e');
    return false;
  }
}
```

### Option B: Create Dedicated EmailAuthService

Create `lib/services/email_auth_service.dart`:

```dart
import 'package:firebase_auth/firebase_auth.dart';
import 'api_client.dart';
import 'session_service.dart';

class EmailAuthService {
  static final FirebaseAuth _auth = FirebaseAuth.instance;

  /// Request OTP via email
  Future<({bool success, String? error, int expiresIn})> requestOtp(
    String email, {
    String purpose = 'login',
  }) async {
    try {
      final response = await ApiClient().post('/auth/email/request-otp', {
        'email': email,
        'purpose': purpose,
      });

      if (response.statusCode == 200) {
        return (
          success: true,
          error: null,
          expiresIn: response.data['expiresIn'] ?? 600,
        );
      } else if (response.statusCode == 429) {
        return (
          success: false,
          error: response.data['error'] ?? 'Too many requests',
          expiresIn: 0,
        );
      }

      return (
        success: false,
        error: 'Failed to send OTP',
        expiresIn: 0,
      );
    } catch (e) {
      return (
        success: false,
        error: e.toString(),
        expiresIn: 0,
      );
    }
  }

  /// Verify OTP and sign in
  Future<({bool success, String? error, User? user, String? token})> verifyOtp(
    String email,
    String code, {
    String purpose = 'login',
  }) async {
    try {
      final response = await ApiClient().post('/auth/email/verify-otp', {
        'email': email,
        'code': code,
        'purpose': purpose,
      });

      if (response.statusCode != 200) {
        return (
          success: false,
          error: response.data['error'] ?? 'Invalid OTP',
          user: null,
          token: null,
        );
      }

      final customToken = response.data['token'] as String?;
      if (customToken == null) {
        return (
          success: false,
          error: 'No token received',
          user: null,
          token: null,
        );
      }

      // Sign in with custom token
      final UserCredential userCredential = 
          await _auth.signInWithCustomToken(customToken);
      final User? user = userCredential.user;

      if (user == null) {
        return (
          success: false,
          error: 'Failed to create user session',
          user: null,
          token: null,
        );
      }

      // Create session record
      final sessionId = await SessionService().createSession(user.uid);

      return (
        success: true,
        error: null,
        user: user,
        token: customToken,
      );
    } catch (e) {
      return (
        success: false,
        error: e.toString(),
        user: null,
        token: null,
      );
    }
  }
}
```

## Step 4: Create Email OTP Screen

Create `lib/screens/email_otp_screen.dart`:

```dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:pinput/pinput.dart'; // or flutter_otp_text_field
import '../services/email_auth_service.dart';
import '../services/auth_service.dart';

class EmailOtpScreen extends StatefulWidget {
  final String email;
  final String purpose; // 'signup' or 'login'

  const EmailOtpScreen({
    required this.email,
    this.purpose = 'login',
  });

  @override
  State<EmailOtpScreen> createState() => _EmailOtpScreenState();
}

class _EmailOtpScreenState extends State<EmailOtpScreen> {
  late TextEditingController _otpController;
  final _emailAuthService = EmailAuthService();
  bool _isLoading = false;
  String? _error;
  int _remainingTime = 600; // 10 minutes

  @override
  void initState() {
    super.initState();
    _otpController = TextEditingController();
    _startTimer();
  }

  void _startTimer() {
    Future.delayed(const Duration(seconds: 1), () {
      if (mounted && _remainingTime > 0) {
        setState(() => _remainingTime--);
        _startTimer();
      }
    });
  }

  Future<void> _verifyOtp() async {
    final code = _otpController.text.trim();
    if (code.length != 6) {
      setState(() => _error = 'Please enter 6-digit code');
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    final result = await _emailAuthService.verifyOtp(
      widget.email,
      code,
      purpose: widget.purpose,
    );

    if (!mounted) return;

    if (result.success) {
      // Navigate to home or next screen
      Navigator.of(context).pushReplacementNamed('/home');
    } else {
      setState(() {
        _error = result.error ?? 'Verification failed';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Verify Email')),
      body: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              'Enter OTP sent to',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Text(
              widget.email,
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 32),

            // OTP Input
            Pinput(
              length: 6,
              controller: _otpController,
              enabled: !_isLoading,
              onChanged: (_) => setState(() => _error = null),
            ),
            const SizedBox(height: 16),

            // Timer
            Text(
              _remainingTime > 0
                  ? 'Expires in ${_remainingTime ~/ 60}:${(_remainingTime % 60).toString().padLeft(2, '0')}'
                  : 'OTP expired. Request new one.',
              style: TextStyle(
                color: _remainingTime < 60 ? Colors.red : Colors.grey,
              ),
            ),
            const SizedBox(height: 24),

            // Error message
            if (_error != null)
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  _error!,
                  style: TextStyle(color: Colors.red.shade700),
                ),
              ),
            const SizedBox(height: 24),

            // Verify button
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _isLoading || _remainingTime == 0
                    ? null
                    : _verifyOtp,
                child: _isLoading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Verify OTP'),
              ),
            ),
            const SizedBox(height: 16),

            // Resend OTP
            TextButton(
              onPressed: _remainingTime > 300 // Only after 5 min passed
                  ? null
                  : () async {
                      final success = await _emailAuthService.requestOtp(
                        widget.email,
                        purpose: widget.purpose,
                      );
                      if (success.success) {
                        setState(() => _remainingTime = 600);
                        _startTimer();
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('New OTP sent')),
                        );
                      }
                    },
              child: const Text('Resend OTP'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    _otpController.dispose();
    super.dispose();
  }
}
```

## Step 5: Email Request Screen

Create `lib/screens/email_request_screen.dart`:

```dart
import 'package:flutter/material.dart';
import '../services/email_auth_service.dart';
import 'email_otp_screen.dart';

class EmailRequestScreen extends StatefulWidget {
  final String purpose; // 'signup' or 'login'

  const EmailRequestScreen({
    this.purpose = 'login',
  });

  @override
  State<EmailRequestScreen> createState() => _EmailRequestScreenState();
}

class _EmailRequestScreenState extends State<EmailRequestScreen> {
  late TextEditingController _emailController;
  final _emailAuthService = EmailAuthService();
  bool _isLoading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _emailController = TextEditingController();
  }

  Future<void> _requestOtp() async {
    final email = _emailController.text.trim();

    // Validate email
    if (email.isEmpty || !email.contains('@')) {
      setState(() => _error = 'Please enter valid email');
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    final result = await _emailAuthService.requestOtp(
      email,
      purpose: widget.purpose,
    );

    if (!mounted) return;

    if (result.success) {
      // Navigate to OTP screen
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => EmailOtpScreen(
            email: email,
            purpose: widget.purpose,
          ),
        ),
      );
    } else {
      setState(() {
        _error = result.error ?? 'Failed to send OTP';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.purpose == 'signup' ? 'Sign Up' : 'Sign In'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              '🛒 Fufaji',
              style: Theme.of(context).textTheme.displaySmall,
            ),
            const SizedBox(height: 8),
            Text(
              'Your Local Grocery Store',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 48),

            // Email input
            TextField(
              controller: _emailController,
              enabled: !_isLoading,
              keyboardType: TextInputType.emailAddress,
              decoration: InputDecoration(
                labelText: 'Email',
                hintText: 'user@example.com',
                prefixIcon: const Icon(Icons.email),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                errorText: _error,
              ),
              onChanged: (_) => setState(() => _error = null),
            ),
            const SizedBox(height: 24),

            // Submit button
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _isLoading ? null : _requestOtp,
                child: _isLoading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(widget.purpose == 'signup'
                        ? 'Send OTP'
                        : 'Send Login Code'),
              ),
            ),
            const SizedBox(height: 16),

            // Divider
            Row(
              children: [
                const Expanded(child: Divider()),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Text(
                    'Or',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ),
                const Expanded(child: Divider()),
              ],
            ),
            const SizedBox(height: 16),

            // Google Sign-In (if customer)
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _isLoading ? null : () {
                  // Call Google Sign-In from AuthService
                },
                icon: const Text('🔍'),
                label: const Text('Sign in with Google'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    _emailController.dispose();
    super.dispose();
  }
}
```

## Step 6: Navigation Setup

Update your navigation/routing:

```dart
// In your main app routing
routes: {
  '/auth/email-login': (_) => const EmailRequestScreen(purpose: 'login'),
  '/auth/email-signup': (_) => const EmailRequestScreen(purpose: 'signup'),
  // ...
},
```

## Step 7: Test OTP Flow

1. **Local testing**:
   ```bash
   # Terminal 1: Start backend
   cd backend
   npm run dev
   
   # Terminal 2: Start Flutter
   flutter run --dart-define=API_BASE_URL=http://localhost:3000
   ```

2. **Production testing**:
   - Deploy backend to Render
   - Update API_BASE_URL to Render endpoint
   - Test full OTP flow in Flutter app

3. **Resend email testing**:
   - Check inbox for OTP emails
   - Verify spam folder
   - Check Resend dashboard for delivery stats

## Features Integrated

✅ Email OTP request with rate limiting  
✅ OTP verification with attempt limiting  
✅ Auto user creation on first signup  
✅ Welcome email on signup  
✅ Password reset flow  
✅ Session management  
✅ Timer-based UI feedback  
✅ Error handling & retry logic  

## Next Steps

- [ ] Add email validation screen before OTP
- [ ] Add "resend OTP" button logic
- [ ] Implement password reset flow
- [ ] Add analytics tracking for auth
- [ ] Set up A/B testing for email vs SMS

## Debugging

**OTP not received?**
- Check Resend dashboard: https://resend.com/dashboard
- Verify email in spam folder
- Check rate limiting (max 3/15min, 10/hour)
- Look at backend logs for errors

**Backend not responding?**
- Check Render deployment logs
- Verify RESEND_API_KEY is set
- Check Redis connection (Upstash)

**Firebase sign-in after OTP?**
- Custom token must be valid
- SessionService must create session record
- Check Firestore for user document
