# MONITOR Phase: FIX #1 & #2 PR Monitoring (1 hour)

## Scheduled Task Setup

This task fires every 15 minutes for 1 hour after PR is created.

**Triggers every**: 15 minutes
**Duration**: 1 hour (4 checks total)
**Check**: PR status, CI, review comments, errors

---

## Check Template (for each 15-min interval)

### Check #1 (T+0:00)
```bash
gh pr status --state open | grep fix/inventory-and-cart-idempotency

# Output should show: OPEN
# If MERGED or CLOSED early, PASS and stop monitoring
```

**Check CI**:
- GitHub Actions: All checks passing?
- Build errors? Lint errors? Type errors?
- flutter analyze exit code 0?

**Check for red flags**:
- [ ] Network timeout during deployment
- [ ] Database migration failed
- [ ] Edge Function deployment rejected
- [ ] Critical review comments

---

### Check #2 (T+0:15)
```bash
gh pr view fix/inventory-and-cart-idempotency --json reviewDecision
```

**Watch for**:
- Request changes? → Fix immediately
- Comment mentions "conflict"? → Resolve merge conflicts
- "Cannot merge" message? → Check branch protection

---

### Check #3 (T+0:30)
```bash
gh pr view fix/inventory-and-cart-idempotency --json statusCheckRollup
```

**If any check fails**:
- Click "Details" on failed check
- Read error message
- If fixable: Create comment with fix, push new commit
- If blockers: Report to user immediately

---

### Check #4 (T+0:45)
```bash
# Final check before 1-hour window closes
gh pr view fix/inventory-and-cart-idempotency --json state,merged

# If merged: SUCCESS - Stop monitoring
# If still open: Report status and wait for manual review
```

---

## Incident Response

### If: Build Fails

Check logs:
```bash
gh run view -Ruser/repo --json conclusion,conclusion,logs
```

Likely issues:
- `flutter analyze` errors in new files
- Import missing in checkout_service.dart
- TypeScript compilation error in Edge Functions

**Action**: Create PR comment with fix, push commit

### If: Edge Function Deployment Fails

Check Supabase dashboard:
- Did migration run successfully?
- Are environment variables set (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)?
- Do function files have correct Deno imports?

**Action**: Fix function code, redeploy via Supabase CLI

### If: Review Requests Changes

If reviewer asks to:
- Add unit tests → Create new commit with tests
- Change error messages → Edit Edge Functions
- Refactor version tracking → Edit CartItem

**Action**: Make changes, push new commit, request re-review

---

## Success Criteria

✅ **PASS** if by T+1:00:
- PR merged to main, OR
- All CI checks green + approved + awaiting merge, OR
- Comments resolved + author ready to merge

❌ **FAIL** if:
- Merge conflicts unresolved after 1 hour
- Critical build error not fixed
- Blocker review comment with no author response

---

## Report to User

After 1 hour, send report:

**If ✅ PASS**:
```
PR fix/inventory-and-cart-idempotency: READY FOR MERGE
- CI: All checks passing
- Review: Approved (0 changes requested)
- Status: Awaiting user to merge or wait for auto-merge

Next: Deploy to production + manual verification tests
```

**If ⏳ IN PROGRESS**:
```
PR fix/inventory-and-cart-idempotency: IN REVIEW
- CI: Passing
- Review: 1 approval, 1 change requested
- Status: Awaiting author response to review comment

Details: [link to comment]
```

**If ❌ FAIL**:
```
PR fix/inventory-and-cart-idempotency: BLOCKED
- Issue: Merge conflict / Build failure / Review blocker
- Details: [specific error]
- Action Required: User must resolve and push new commit

Details: [link to failing check or comment]
```

---

## Escalation

If PR is:
- Merged: Continue to deployment monitoring (out of scope for this task)
- Stalled >1 hour: Check if scheduled task needs to extend
- Abandoned: Set phase to `abandoned` in state.md
