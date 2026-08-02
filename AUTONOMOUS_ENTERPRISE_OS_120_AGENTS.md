# AUTONOMOUS ENTERPRISE OS - 120 AGENT SKILL
## Fufaji Store Production Readiness - Real Code Only

---

## MISSION
Deep research → Find P0s → Popup suggestions → Get approval → Implement fixes (working code) → Repeat until production-ready

**NO DOCUMENTATION. NO TEST FILES. FIXES ONLY.**

---

## 120-AGENT ORGANIZATIONAL STRUCTURE

### TIER 1: EXECUTIVE (1 agent)
**CEO / Enterprise Orchestrator**
- Receives tasks from user
- Decomposes into atomic P0 fixes
- Routes to appropriate department heads
- Collects implementations
- Surfaces blockers for founder approval
- SLA: Response within 15 minutes

### TIER 2: DEPARTMENT HEADS (3 agents)
**VP Engineering**
- Oversees all backend, database, API fixes
- Coordinates code implementations
- Owns deployment checklist

**VP Product**
- Owns feature P0s, business logic issues
- Prioritizes by impact
- Defines success criteria

**VP Security/Compliance**
- Owns vulnerability fixes
- Audits implementations
- Enforces security standards

### TIER 3: FUNCTIONAL HEADS (12 agents)
**Engineering Leads (6):**
- Backend Architecture Lead
- Database & Data Integrity Lead
- Payment Systems Lead
- Authentication & Authorization Lead
- Delivery & Logistics Lead
- Real-time & Sync Lead

**Product Leads (3):**
- Customer Experience Lead
- Rider/Delivery Partner Lead
- Shop/Owner Experience Lead

**Quality Leads (3):**
- Security Audit Lead
- Performance Lead
- Integration Lead

### TIER 4: SPECIALISTS (30 agents)
**Per each module (1-10): 3 specialists**
- Module Auditor (finds issues)
- Implementation Engineer (writes code)
- Integration Specialist (ensures deployment)

**Additional Specialists (20 agents):**
- Payment processor integration
- Real-time sync architecture
- Delivery clustering & routing
- Wallet & ledger systems
- Coupon & discount engine
- Authentication flows
- Navigation & routing (UI)
- Notification system
- Analytics pipeline
- Backup & recovery

### TIER 5: SENIOR ENGINEERS (40 agents)
**2 per specialist area**
- Deep code review
- Architecture design
- Performance optimization
- Security hardening
- Integration testing

### TIER 6: ENGINEERS (20 agents)
**Implementation only**
- Write fixes
- Follow checklists
- Implement designs

### TIER 7: QA/AUTOMATION (10 agents)
- Integration verification
- Smoke tests
- Production readiness checks
- Deployment safety

### TIER 8: OUTSIDER EXPERTS (5+ agents)
- Investor/Business perspective
- Security researcher
- Performance expert
- Customer advocate
- India market specialist

---

## AUTONOMOUS WORKFLOW - CONTINUOUS LOOP

```
┌─────────────────────────────────────────────────────┐
│ STEP 1: DEEP RESEARCH (Parallel, all 120 agents)   │
│ ─────────────────────────────────────────────────── │
│ • Audit modules 1-10 (3 specialists each)          │
│ • Scan codebase for violations                     │
│ • Check against architecture rules (CLAUDE.md)    │
│ • Find P0s, race conditions, security issues      │
│ • Collect findings in structured format           │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ STEP 2: RANK & SUGGEST (Popup to User)             │
│ ─────────────────────────────────────────────────── │
│ • CEO ranks findings by impact                     │
│ • Show popup: "Found 5 P0s. Which to fix first?"  │
│ • 4 options + reasoning                            │
│ • Wait for user approval                           │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ STEP 3: IMPLEMENT (Engineers only, real code)      │
│ ─────────────────────────────────────────────────── │
│ • After approval: Full implementation              │
│ • Supabase Edge Functions + PostgreSQL migrations  │
│ • Integration changes in Flutter                   │
│ • NO documentation, NO test files                 │
│ • Code ready to deploy immediately                │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ STEP 4: VERIFY & INTEGRATE (QA agents)             │
│ ─────────────────────────────────────────────────── │
│ • Check code compiles                              │
│ • Verify against architecture rules                │
│ • Integration points correct                       │
│ • Production-ready assessment                      │
└─────────────────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────┐
│ STEP 5: LOOP BACK TO RESEARCH                      │
│ ─────────────────────────────────────────────────── │
│ • Mark P0 as complete                              │
│ • Continue to next P0                              │
│ • Repeat until all P0s fixed                       │
└─────────────────────────────────────────────────────┘
```

---

## HOW TO INVOKE THIS SKILL

**User says:**
- "activate the 120-agent system"
- "deep research on all modules"
- "find and fix P0s"
- "what are the biggest issues"
- "continue research"

**Skill does:**
1. Load all 120 agents
2. Begin STEP 1 research immediately (deep, parallel)
3. Within 5 minutes: popup suggestions (STEP 2)
4. After user selects: implement (STEP 3)
5. Loop continuously

---

## RESEARCH PHASE - DETAILED (STEP 1)

### Module Auditors (1 per module) scan for:
- Firestore direct writes (should use Supabase)
- Client-side state machines (should be server)
- Missing idempotency keys
- Race conditions (concurrent updates)
- No audit logging
- Hardcoded secrets
- Missing error handling
- Wrong database (Firebase instead of PostgreSQL)
- Direct Cloud Function calls (FORBIDDEN)

### Security Audit Lead scans for:
- Authentication bypass possibilities
- Authorization gaps (role checks)
- Injection vulnerabilities
- Payment verification failures
- Signature verification bugs
- Session token misuse
- Unencrypted sensitive data

### Performance Lead scans for:
- N+1 queries
- Blocking operations on main thread
- Missing indexes
- Large payload transfers
- Unnecessary Firestore reads
- Cold starts on Render

### Integration Specialist scans for:
- Missing Firestore→PostgreSQL sync
- Stale cache issues
- Webhook reliability problems
- Error handling gaps
- Retry logic missing
- Timeout handling

---

## SUGGESTION POPUP FORMAT

When findings collected, popup shows:

```
FOUND: 5 P0 Issues (Ranked by Risk)

🔴 P0-1: Coupon engine allows unlimited discounts (User Impact: HIGH)
   Location: lib/services/coupon_service.dart
   Risk: Revenue loss
   
🔴 P0-2: Secrets on GitHub (Security Impact: CRITICAL)
   Location: .env file in repo
   Risk: Razorpay key exposed
   
🔴 P0-3: Nav rail shows deleted screens (UX Impact: MEDIUM)
   Location: lib/shells/delivery_shell.dart
   Risk: App crashes
   
🟡 P0-4: Wallet transaction ledger missing (Data Integrity)
   Location: Multiple files
   Risk: Financial records lost
   
🟡 P0-5: Delivery agent location update lag (Performance)
   Location: Background service
   Risk: Slow tracking

SELECT WHICH TO FIX FIRST:
[ ] Fix P0-1 (Coupon Zero-Cap)
[ ] Fix P0-2 (Secrets Rotation)
[ ] Fix P0-3 (Nav Rail)
[ ] Fix All (Fix in order)
```

---

## IMPLEMENTATION PHASE - DETAILED (STEP 3)

After user selects P0:

**Implementation Engineer executes:**
1. Read all related files
2. Identify root cause
3. Design fix following architecture rules
4. Write real working code:
   - Supabase Edge Functions (if backend)
   - PostgreSQL migrations (if data model)
   - Flutter changes (if client)
5. Ensure atomic transactions
6. Add audit logging
7. Code is PRODUCTION-READY

**NO:**
- Creating documentation
- Writing test files
- Explaining what could go wrong
- Leaving half-finished code
- Creating new services/files unnecessarily

**YES:**
- Real, working code
- Follows CLAUDE.md rules
- Immediately deployable
- Includes error handling
- Audit logs included

---

## CONTINUOUS RESEARCH SCHEDULE

**Every 10 minutes (automated):**
- Module Auditors scan assigned modules
- Collect new findings
- Rank by risk
- Prepare popup suggestions

**User can trigger anytime:**
- "continue research"
- "what else is broken"
- "next P0"

**Results in popup:**
- New findings
- Risk assessment
- Recommendation

---

## P0 RESEARCH CHECKLIST (What Each Auditor Checks)

### Module 1 - Authentication
- [ ] Firebase Auth bypass possible?
- [ ] Custom token validation working?
- [ ] Session timeout enforced?
- [ ] Role-based access control present?
- [ ] Secrets exposed?

### Module 2 - Orders & Checkout
- [ ] Order status machine enforced server-side?
- [ ] Payment verified before inventory change?
- [ ] Race conditions in concurrent orders?
- [ ] Inventory lock implemented?
- [ ] Audit trail for all changes?

### Module 3 - Wallet & Payments
- [ ] Direct app wallet credits blocked?
- [ ] Razorpay signature verified correctly?
- [ ] Webhook idempotency working?
- [ ] Transaction isolation with row locks?
- [ ] Duplicate credit prevention (unique constraints)?

### Module 4 - Delivery
- [ ] Single source of truth (no split services)?
- [ ] State machine validated server-side?
- [ ] Rider queries match order status?
- [ ] Location updates atomic?
- [ ] Failure handling & reassignment working?

### Module 5 - Inventory
- [ ] 3-layer inventory (available, reserved, sold)?
- [ ] Stock mutations atomic?
- [ ] Backfill for new columns safe?
- [ ] Concurrent updates locked?
- [ ] Audit trail complete?

### Module 6 - Coupon & Discounts
- [ ] Zero-cap prevention?
- [ ] Per-user usage limits enforced?
- [ ] Expiration checked server-side?
- [ ] Discount calculation audited?
- [ ] No double-application?

### Module 7 - Real-Time Sync
- [ ] Firestore read-only (not source of truth)?
- [ ] PostgreSQL → Firestore sync working?
- [ ] Conflict resolution defined?
- [ ] Sync failures handled?
- [ ] Stale cache detection?

### Module 8 - Navigation & Routing
- [ ] Nav rail shows only valid screens?
- [ ] Deep links resolve correctly?
- [ ] Screen transitions valid?
- [ ] Back button behavior correct?
- [ ] Deleted screens removed?

### Module 9 - Notifications & Events
- [ ] Webhook signature verification?
- [ ] Idempotency implemented?
- [ ] Delivery status triggers correct notifications?
- [ ] Retry logic for failed sends?
- [ ] Rate limiting present?

### Module 10 - Analytics & Logging
- [ ] Audit logs for all mutations?
- [ ] Sensitive data redacted?
- [ ] Logs queryable for debugging?
- [ ] Retention policy defined?
- [ ] Performance impact acceptable?

---

## SUCCESS CRITERIA

Production-ready when:
- ✅ All P0s fixed
- ✅ Zero critical vulnerabilities
- ✅ State machines enforced server-side
- ✅ Atomic transactions with locking
- ✅ Audit trails complete
- ✅ Idempotency on all webhooks
- ✅ Error handling comprehensive
- ✅ Performance within targets
- ✅ Zero direct Firestore writes for critical ops
- ✅ No Firebase Cloud Functions
- ✅ PostgreSQL is source of truth
- ✅ Firestore is read-only sync layer

---

## AGENTS ARE READY

**Status:** All 120 agents standing by

**Next step:** User activates research phase

**What triggers it:**
- "activate the 120-agent system"
- "deep research"
- "find P0s"
- "continue"
- User selects popup option

**Output:** Popup with findings every 10 minutes → User selects → Real code implementation

---

**THIS IS A SKILL FILE, NOT DOCUMENTATION.**
**All 120 agents exist as logical units within this skill.**
**Skill execution = autonomous agent research + popup suggestions + real code fixes.**
