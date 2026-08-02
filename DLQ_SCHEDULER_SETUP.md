# DLQ Consumer Scheduler Setup

## Overview
The `dlq-retry-worker` Edge Function processes failed Firestore syncs using exponential backoff retry.

It must be triggered every 1-5 minutes by one of these methods:

---

## Option 1: Supabase Cron (Recommended)
Supabase Cron API allows triggering functions on a schedule.

### Setup
1. Install `supabase-js` CLI locally
2. Create a cron job in your Supabase project:

```bash
curl -X POST https://<PROJECT_ID>.supabase.co/functions/v1/dlq-retry-worker \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"trigger": "cron"}'
```

**Cron Schedule:**
- Every 1 minute (recommended): `0 * * * *` 
- Every 5 minutes: `*/5 * * * *`

### Testing
```bash
# Test locally
curl http://localhost:54321/functions/v1/dlq-retry-worker
```

---

## Option 2: Render Background Worker
If using Render backend, add a cron job there:

```python
# render_bg_worker.py
import requests
import schedule
import time

def trigger_dlq():
    response = requests.post(
        "https://YOUR_SUPABASE_URL/functions/v1/dlq-retry-worker",
        headers={
            "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
            "Content-Type": "application/json"
        }
    )
    print(f"DLQ Consumer: {response.status_code}")

# Run every minute
schedule.every(1).minutes.do(trigger_dlq)

while True:
    schedule.run_pending()
    time.sleep(30)
```

---

## Option 3: External Cron Service
Use services like EasyCron or Uptime Robot:

**Service:** EasyCron  
**URL:** `https://YOUR_SUPABASE_URL/functions/v1/dlq-retry-worker`  
**Headers:**
```
Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY
Content-Type: application/json
```

**Frequency:** Every 1 minute  
**Timeout:** 10s  

---

## Monitoring

### Query DLQ Status
```sql
-- Check pending retries
SELECT COUNT(*) as pending_retries
FROM sync_mutations
WHERE status = 'FAILED' AND next_retry_at <= NOW();

-- Check DLQ'd items
SELECT COUNT(*) as dlq_count
FROM sync_dead_letter_queue
WHERE resolved_at IS NULL;

-- Check retry progress
SELECT 
  entity_type, 
  COUNT(*) as count,
  MAX(last_attempt_at) as last_attempt
FROM sync_dead_letter_queue
WHERE resolved_at IS NULL
GROUP BY entity_type;
```

### Logs
View DLQ consumer logs in Supabase Dashboard:
1. Go to `Functions`
2. Select `dlq-retry-worker`
3. View "Execution" tab for recent runs and error logs

---

## Success Metrics

After deployment, verify:

1. **Sync Success Rate:** Monitor `sync_mutations.status='SYNCED'` rows increasing
2. **DLQ Growth:** Should plateau (not grow indefinitely)
3. **Retry Backoff:** Items should retry with exponential delays:
   - Retry 1: 1 minute
   - Retry 2: 5 minutes
   - Retry 3: 15 minutes
   - Retry 4: 1 hour
   - Retry 5: 6 hours
   - Retry 6: 24 hours
   - Retry 7: 72 hours → **DLQ**

4. **No Orphaned Syncs:** All failures should either:
   - SYNCED (success)
   - DEAD_LETTER (max retries)
   - FAILED + scheduled retry (never stuck in FAILED forever)

---

## Troubleshooting

### "DLQ Worker not running"
- Verify function is deployed: `supabase functions deploy dlq-retry-worker`
- Check Supabase Dashboard → Functions → dlq-retry-worker for errors
- Verify scheduler is configured

### "Mutations stuck in FAILED"
- Check if `next_retry_at` is in the future (might not be due yet)
- Verify Firestore connection in `firebaseBridge`
- Check function logs for sync errors

### "Too many items in DLQ"
- Investigate root cause (Firestore quota? Network?)
- Manual remediation: update `sync_dead_letter_queue.resolved_at` to skip items
- Or manually retry with: `UPDATE sync_mutations SET status='FAILED', retry_count=0 WHERE ...`

---

## Deployment Checklist

Before going live:

- [ ] DLQ migration deployed (`dlq_retry_strategy_p0d.sql`)
- [ ] `dlq-retry-worker` function deployed
- [ ] Scheduler configured (Option 1, 2, or 3)
- [ ] sync-to-firestore updated to queue FAILED syncs to DLQ
- [ ] Monitoring queries set up
- [ ] Logs configured and accessible
- [ ] Test with manual failure: Set a sync mutation to FAILED, verify retry happens in 1 min
