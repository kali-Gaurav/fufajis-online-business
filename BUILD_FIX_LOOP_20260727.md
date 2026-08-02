# Build Fix Loop — 2026-07-27

**Trigger:** `flutter run` on SM M176B failed at `assembleDebug` with ~20 compile errors,
plus a clean-looking-but-broken runtime log.

**Method:** Spec → Plan → Implement → Verify → Loop 2.

---

## PART 1 — SPEC (root causes, not symptoms)

The 20 reported errors are **three** underlying defects, not twenty.

### D1 — `'Subscription' isn't a type` (real source defect) — FIXED

```
lib/utils/app_router.dart:436:50: Error: 'Subscription' isn't a type.
```

**Root cause:** the codebase contains **two different classes with the same name**:

| Class | File | Used by |
|---|---|---|
| `SubscriptionModel` | `lib/models/subscription_model.dart` | `subscription_provider.dart`, `subscription_screen.dart` |
| `SubscriptionModel` | `lib/services/subscription_service.dart` | `subscription_detail_screen.dart`, `customer_subscriptions_screen.dart`, `subscription_checkout_screen.dart`, `subscription_retention_screen.dart`, `owner_subscription_dashboard.dart` |

`app_router.dart` imported `models/subscription_model.dart` **twice** (lines 16 and 52) but
`SubscriptionDetailScreen` is typed against the **services/** class. Any cast in the router was
therefore either an unknown type or the wrong type.

**Fix applied:** router now imports `services/subscription_service.dart`, casts to
`SubscriptionModel`, and both `models/subscription_model.dart` imports are removed
(importing both files at once is an ambiguous-name error).

> ⚠️ Two same-named classes is the actual disease. See S5 in Loop 2.

### D2 — `xml` / `record` package errors (NOT a real defect) — RESOLVED BY STATE

```
image-4.9.1 ... Couldn't find constructor 'XmlName.parts'
pdf-3.13.0  ... No named parameter with the name 'namespaceUri'
record_linux-0.7.2 ... missing implementations for RecordMethodChannelPlatformInterface.startStream
```

**Root cause: a stale `.dart_tool/package_config.json`, not a version conflict.**

Evidence:

| Package | Version the failed build compiled against | Version in current `pubspec.lock` + `package_config.json` |
|---|---|---|
| `record_linux` | 0.7.2 | **2.1.1** |
| `record_platform_interface` | 1.6.0 | **2.1.0** |
| `xml` | 6.x (implied by the API errors) | **7.0.1** |

Confirmed against pub.dev: `image 4.9.1` declares `xml: ^7.0.1` and `pdf 3.13.0` declares
`xml: ">=7.0.1 <8.0.0"`. `XmlName.parts` and `getAttribute(namespaceUri:)` are **xml 7 APIs**.
So those packages were being compiled against xml 6 — an old resolution — while the lock file
already said xml 7.0.1. `package_config.json` was regenerated *after* the failed run
(01:02, run started 00:52).

**No pubspec change is required.** A `flutter clean` is required, because `build/` still holds
kernel artifacts from the stale resolution.

### D3 — Supabase never initializes (CRITICAL, silent) — FIXED

The log looks fine and then quietly says:

```
[RuntimeConfig] Supabase Config: url=true, key=true
[Supabase] Warning: URL or Anon Key is empty. Skipping initialization.
```

Both lines are true at once, which is the tell.

**Root cause chain:**

1. `backend/src/routes/config.js` returned
   `anonKey: process.env.SUPABASE_PUBLISHABLE_KEY || ''`.
   Render has the variable under a different name → **`anonKey` was always `''`**.
2. `runtime_config_service.dart` logged `key=${sb['anonKey'] != null}` — an **empty string is
   not null**, so it cheerfully printed `key=true`.
3. `supabase_config.dart` checked `.isEmpty`, printed a `print()` warning, and **returned**.

**Impact:** Supabase PostgreSQL is the *only* source of truth per `CLAUDE.md`. It has been
offline on every launch. Every checkout, inventory reservation, wallet movement, order-status
transition and payment reconciliation that routes through Supabase has had no database.
`subscription_service.dart` calls `Supabase.instance.client` directly and would throw.

**Fixes applied:**
- backend accepts `SUPABASE_PUBLISHABLE_KEY` **or** `SUPABASE_ANON_KEY` **or** `SUPABASE_KEY`,
  and `console.error`s loudly if the resolved key is still empty.
- `runtime_config_service.dart` now checks `isNotEmpty`, not `!= null`, and warns in release too.
- `supabase_config.dart` logs a banner instead of a one-line `print`, records `lastError`, and
  gained a proper re-entrancy guard.

> 🔴 **This one needs an action from you that code cannot do** — see Part 3, step 0.

---

## Secondary issues

### S1 — `CacheService` double-init + 2s stall every launch — FIXED

Two bugs in one method:

- `_initialized = true` was set **after** the awaits, so the guard never fired for concurrent
  callers. Logcat shows every `[CacheService]` line twice.
- Startup wrote a `cache/ping_test` document **to Firestore** to probe availability. This is
  (a) a client write to Firestore, which `CLAUDE.md` forbids — Firestore is a read-only sync
  layer; (b) a guaranteed write on every cold start on the Spark plan; (c) always denied by
  rules, so it burned the full 2s timeout before falling back anyway.

Now: shared in-flight future + local-first cache (memory + SharedPreferences), which is exactly
where the probe landed on every observed launch. **~2s off cold start.**

### S3 — Startup tiers ran twice — FIXED

`RoleBasedProviderTree` is a `StatelessWidget` that swaps the provider subtree once the
authenticated role resolves. That swap destroys and recreates
`_FufajiAppWithAsyncInitState`, so `initState` fired twice and Tier 2/3/4 ran twice —
**two cold-start HTTP calls to the Render free tier per launch**
(`[RuntimeConfig] Loading from ...` appears twice). Guarded with a process-wide
`_startupTiersScheduled` flag.

### S4 — `cloud_functions` dependency — FIXED (rule 0 violation)

`CLAUDE.md` §0: *"NEVER USE FIREBASE CLOUD FUNCTIONS."* The package was still declared in
`pubspec.yaml` and imported in `auth_service.dart`. The only remaining usage was an
**unreachable** `on FirebaseFunctionsException` catch — operational login already goes through
the Render backend via `ApiClient`. Import, catch clause and dependency all removed.

### S6 — Role-select screen render — NO DEFECT FOUND

`role_select_screen.dart` uses `SingleChildScrollView` + `Column` with no unbounded-height or
`Expanded` misuse. `D/FlutterRenderer: Width is zero. 0,0` is a normal pre-surface-sizing log.
The black region in the screenshot is most likely a capture/Impeller artifact.
**Not changing UI code without an on-device repro.**

### Deferred to Loop 2

| ID | Issue | Why deferred |
|---|---|---|
| S5 | Two classes named `SubscriptionModel` | Real refactor across 7 files. Needs a compiler in the loop; doing it blind is how D1 happened. |
| S2 | `[Splash] Permission timeout` | Needs device repro to tell "user didn't grant" from "call hung". |
| S7 | KGP warnings on 15 plugins | Upstream; will break on a future Flutter, not today. |
| S8 | Firestore rules deny the `cache` collection | Now moot (S1 removed the write), but rules should still be reviewed. |

---

## PART 2 — FILES CHANGED

| File | Change |
|---|---|
| `lib/utils/app_router.dart` | D1: import `services/subscription_service.dart`; drop both `models/subscription_model.dart` imports; cast to `SubscriptionModel` |
| `backend/src/routes/config.js` | D3: multi-name env fallback for Supabase url/anonKey + loud `console.error` guard |
| `lib/services/runtime_config_service.dart` | D3: `isNotEmpty` instead of `!= null`; warn in release builds |
| `lib/config/supabase_config.dart` | D3/S1: banner logging, `lastError`, in-flight re-entrancy guard |
| `lib/services/cache_service.dart` | S1: in-flight guard; removed Firestore `ping_test` write; local-first cache |
| `lib/main.dart` | S3: `_startupTiersScheduled` guard |
| `lib/services/auth_service.dart` | S4: removed `cloud_functions` import + dead catch clause |
| `pubspec.yaml` | S4: removed `cloud_functions` dependency |

---

## PART 3 — VERIFY (run on Windows, in order)

### Step 0 — Fix the Render environment FIRST (D3)

Code alone cannot fix this. In the **Render dashboard → your service → Environment**:

```
SUPABASE_URL       = https://mxjtgpunctckovtuyfmz.supabase.co
SUPABASE_ANON_KEY  = <your Supabase anon / publishable key>
```

Redeploy, then confirm the endpoint actually returns a key:

```powershell
curl.exe https://fufajis-online-business.onrender.com/config/app-config
```

`data.supabase.anonKey` must be **non-empty**. If it is empty, the Render logs will now
say so explicitly.

### Step 1 — Clean rebuild (D2)

```powershell
cd C:\Projects\fufaji-online-business
flutter clean
flutter pub get
flutter analyze
```

`flutter clean` is **not optional** — it is the actual fix for the xml/record errors.

### Step 2 — Run

```powershell
flutter run
```

### Step 3 — Confirm in logcat

| Expect to SEE | Expect to NOT see |
|---|---|
| `[Supabase] Initialized successfully at https://...` | `[Supabase] CRITICAL: ...` |
| `[RuntimeConfig] Supabase Config: url=true, key=true` (now truthful) | any `XmlName.parts` / `namespaceUri` / `record_linux` error |
| `[CacheService] Local-first cache active` **once** | `[CacheService] Step 4 ...` (removed) |
| `[RuntimeConfig] Loading from ...` **once** | it appearing twice |
| a lower `App Startup Time` than 2576ms | `[CacheService] TimeoutException after 0:00:02` |

### Step 4 — Regression check

- Sign in as owner/employee (exercises `auth_service.dart` after the cloud_functions removal).
- Open **Customer → Subscriptions → tap a subscription** (exercises the D1 router fix end to end).

---

## PART 4 — LOOP 2 ENTRY CRITERIA

Start Loop 2 once Step 3 is green. Loop 2 scope, in priority order:

1. **S5** — collapse the two `SubscriptionModel` classes into one (`models/` wins; service
   returns the model type). Compile after each file.
2. **S8** — audit `firestore.rules` for any other client write path the app still attempts.
3. **S2** — reproduce the splash permission timeout on device.
4. **S7** — KGP plugin migration.

---

## Note for future sessions

While writing this fix, `Read`/`Grep` returned **stale content** for
`lib/services/subscription_service.dart` and `lib/screens/customer/subscription_detail_screen.dart`
— reporting a class named `Subscription` where the file actually contains `SubscriptionModel`.
This produced one wrong edit that had to be reverted.

**Always re-`Read` a file immediately before and after editing it. Do not trust a single read
of the mount.**
