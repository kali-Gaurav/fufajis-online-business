# Authentication Architecture

This document describes the authentication architecture in the `auth-core` Edge Function and database schema.

## 1. Sequence Flow

### Login Flow
1. **Request Validation**: The login endpoint (`/auth/login`) receives email, password, and device metadata. It validates the email format.
2. **Rate Limiting Check**: Checks Upstash Redis for the `auth:rate_limit:<user_id>:locked` and `admin_lock` keys. If locked, the request is rejected immediately.
3. **Credential Retrieval**: Calls the RPC `rpc_get_credential_by_email` to retrieve the user's secure credentials (hash, salt, status). If not found, a failed attempt is recorded.
4. **Password Verification**: The provided password is hashed with the retrieved salt and compared against the stored hash. If invalid, a failed attempt is recorded.
5. **Success Handling**: If the password is valid, the rate limit is reset in Redis.
6. **Session Creation**: Generates a secure session token and refresh token, hashes them, and stores the metadata (IP, user agent, device ID).
7. **Complete Login**: Calls the RPC `rpc_complete_login_success` to persist the session in the database and update login timestamps.

### Password Setup Flow
- (Assumes JWT middleware validation to ensure the user is authorized)
- Validates the new password strength.
- Hashes and salts the new password.
- Calls an RPC like `rpc_complete_password_setup` to update the user's credential record and audit log.

### Password Change Flow
- Validates the old password.
- Checks password history limits to prevent reusing recent passwords.
- Updates the password hash and invalidates active sessions.
- Calls an RPC like `rpc_complete_password_change`.

## 2. RPC Catalog

The application relies on several PostgreSQL functions (RPCs) to securely encapsulate database logic and audit trailing.

- **`rpc_get_credential_by_email`**: Retrieves credential information securely using email, returning only necessary fields like password hash, salt, and status.
- **`rpc_complete_login_success`**: Handles database updates upon successful login. It inserts the new session into `security.privileged_sessions`, updates the last login timestamp in `security.privileged_credentials`, and emits an audit event.
- **`rpc_complete_login_failed`**: Logs a failed authentication attempt within the database, potentially updating the account status if locked.
- **`rpc_insert_audit_log`**: The core audit logging function that inserts events into `security.audit_logs`.
- **`rpc_get_user_role`**: Retrieves the current role of a user from `security.privileged_credentials` for Role-Based Access Control (RBAC).

## 3. Rate Limiting Architecture

The system uses **Upstash Redis** to protect against brute-force attacks via `auth-core/services/rate_limit.ts`.

- **Keys Used**: 
  - `auth:rate_limit:<userId>:attempts`: Counter for failed attempts within the time window.
  - `auth:rate_limit:<userId>:locked`: Temporary lock flag.
  - `auth:rate_limit:<userId>:admin_lock`: Permanent lock flag requiring administrative intervention.
- **Window**: The attempt window is 60 minutes (3600 seconds).
- **Lock Escalation**:
  - **3 failed attempts**: Temporary lock for 5 minutes.
  - **6 failed attempts**: Temporary lock for 15 minutes.
  - **7+ failed attempts**: Permanent lock (`admin_lock`) for 24 hours or until an admin unlocks the account.
- **Clearing Limits**: On a successful login, all rate limit keys for the user are deleted.

## 4. Audit Logging Flow

All security-related actions are passed through the `logAudit` service wrapper located in `auth-core/services/audit.ts`.

1. **Triggering**: Handlers call `logAudit()` with `eventType` (e.g., `LOGIN_FAILED`), `status` (`success`, `failed`, `blocked`), the `userId`, and a `reason`.
2. **Metadata Enrichment**: Request metadata (IP address, user agent, correlation ID, idempotency key, device ID) is attached to the payload.
3. **RPC Execution**: The service invokes the `rpc_insert_audit_log` PostgreSQL function.
4. **Storage**: The event is persisted in the database, allowing security operators to query failed attempts, successful logins, and password changes.

## 5. Session Lifecycle

Sessions are securely managed via the `security.privileged_sessions` table in the database.

- **Session Creation**: When a user logs in, tokens are generated. The raw token is returned to the client, while only the **SHA256 hash** of the token and refresh token are stored in the database.
- **Metadata**: The table records device information (`device_id`, `device_name`, `platform`), network context (`ip_address`, `user_agent`), and timeouts.
- **Timeouts**: Sessions have an `idle_timeout_minutes` (default 30 mins) and an `absolute_timeout_minutes` (default 24 hours).
- **Activity Tracking**: The `update_session_activity()` database trigger automatically updates `last_activity_at` when the session row is modified.
- **Auto-Deactivation**: The `auto_deactivate_expired_sessions()` database trigger automatically marks the session as `is_active = false` if the current time exceeds `expires_at`.
