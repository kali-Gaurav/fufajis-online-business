# Testing Guide: Google Sign-In Fixes

## Quick Test (5 minutes)

### Setup
```bash
flutter clean
flutter run
```

---

## Test Cases

### ✅ Test 1: Complete Sign-In Flow

**Steps:**
1. App loads → Login screen shows
2. Tap **Google Sign-In** button
3. Select your Google account
4. Complete sign-in flow
5. App navigates to home screen

**Expected:** ✅ Successful login, no error dialogs

**Check logcat:**
```bash
adb logcat -s flutter | grep "STEP\|SUCCESS\|Login complete"
```

Should see:
```
[Auth] STEP 1: Starting Google Sign-In
[Auth] STEP 2: Google auth succeeded: your-email@gmail.com ✅
[Auth] STEP 3: Got access token (abc...)
[Auth] STEP 4: Created Firebase credential
[Auth] STEP 5: Firebase sign-in success: uid123
[Auth] STEP 6: Role authorization: ✅ APPROVED
[Auth] STEP 7: Login complete
```

---

### ✅ Test 2: User Cancellation

**Steps:**
1. App loads → Login screen shows
2. Tap **Google Sign-In** button
3. Google dialog opens
4. Tap **back button** or **outside the dialog** to cancel
5. Observe UI feedback

**Expected:** ✅ Non-blocking snackbar appears:
> ℹ️ "Sign-in cancelled. Tap to try again." [Retry button]

**NOT Expected:** ❌ Full error dialog

**Check logcat:**
```bash
adb logcat -s flutter | grep "cancelled\|STEP 2"
```

Should see:
```
[Auth] STEP 2: User cancelled Google Sign-In dialog [success: false]
```

---

### ✅ Test 3: Network Error (Offline)

**Steps:**
1. Enable **Airplane Mode** on device
2. App loads → Login screen shows
3. Tap **Google Sign-In** button
4. Observe error message

**Expected:** ✅ Error dialog with:
> "Network error. Check your internet connection."

**Check logcat:**
```bash
adb logcat -s flutter | grep "Network error"
```

**Then:**
5. Disable Airplane Mode
6. Tap error dialog's **Try Again** button
7. Should succeed

---

### ✅ Test 4: Parcel Warning Check

**Steps:**
1. Complete Test 1 (successful sign-in)
2. Logout from app
3. Return to Login screen
4. Tap **Google Sign-In** again

**Expected:** 
- ⏱️ First attempt: Parcel warning may appear in logcat (non-blocking)
- ✅ Second attempt: Warning should not appear (cached)
- ✅ Sign-in succeeds either way

**Check logcat:**
```bash
adb logcat -s Parcel | head -20
```

May see:
```
W/Parcel  (31664): Expecting binder but got null!
```

**This is OK if:**
- It appears only on first auth attempt
- Sign-in still completes successfully
- It doesn't appear again after first successful login

---

## Regression Tests

### ❌ Make Sure These Still Work:

**Phone OTP Sign-In:**
1. Tap **Phone** button
2. Enter phone number
3. Receive OTP
4. Complete login

**Expected:** ✅ Same flow as before (no changes)

**Guest Mode:**
1. Tap **Continue as Guest**
2. Should show customer home

**Expected:** ✅ Same flow as before (no changes)

---

## Logcat Filtering Cheat Sheet

```bash
# Google Sign-In only
adb logcat -s flutter | grep -i "google\|auth\|sign"

# Errors only
adb logcat -s flutter | grep "❌\|ERROR"

# Auth steps
adb logcat -s flutter | grep "STEP"

# All Parcel warnings
adb logcat -s Parcel

# Real-time stream (tap buttons to see logs immediately)
adb logcat flutter:V
```

---

## Success Criteria

Your fixes are working if:

- ✅ **No Parcel warnings block the flow** (may appear, but don't prevent sign-in)
- ✅ **Cancellation shows snackbar, not error dialog**
- ✅ **Errors have helpful, specific messages** (not generic)
- ✅ **Timeout errors mention internet connection**
- ✅ **Config errors mention contacting support**
- ✅ **Logcat shows step-by-step auth progress**

---

## Troubleshooting

**If Parcel warning persists:**
1. Check `GOOGLE_SIGNIN_DIAGNOSTICS.md` 
2. Verify SHA1 certificate matches google-services.json
3. Run: `keytool -list -v -keystore ~/.android/debug.keystore`

**If sign-in still fails:**
1. Check Firebase Console → Authentication → Google provider enabled
2. Verify app package name: `com.fufajis.online`
3. Verify Firebase project: `fufaji-online-business`

---

## Time Estimates

| Test | Time |
|------|------|
| Test 1: Complete Sign-In | 1 min |
| Test 2: Cancellation | 1 min |
| Test 3: Network Error | 2 min |
| Test 4: Parcel Check | 2 min |
| Regression Tests | 3 min |
| **Total** | **~9 min** |

