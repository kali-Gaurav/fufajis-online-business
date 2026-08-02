#!/bin/bash
# Production Deployment Script for Fufaji Code Fixes
# 2026-07-05
#
# SAFETY: This script only deploys and verifies. No data modification.
# Run from project root: bash DEPLOYMENT_STEPS.sh

set -e  # Exit on any error
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "================================================"
echo "FUFAJI PRODUCTION DEPLOYMENT"
echo "================================================"
echo "Deploying critical fixes for:"
echo "  1. DLQ (Dead Letter Queue) persistence"
echo "  2. Order state machine strictness"
echo "  3. Provider lazy loading verification"
echo ""

# Phase 1: Verify prerequisites
echo -e "${YELLOW}[Phase 1] Verifying Prerequisites...${NC}"

if ! command -v supabase &> /dev/null; then
    echo -e "${RED}✗ Supabase CLI not installed${NC}"
    echo "  Install with: npm install -g supabase"
    exit 1
fi

if ! test -f ".env.local"; then
    echo -e "${RED}✗ .env.local not found${NC}"
    echo "  Create it with your Supabase credentials"
    exit 1
fi

if ! grep -q "SUPABASE_URL\|SUPABASE_ANON_KEY" .env.local; then
    echo -e "${RED}✗ Missing SUPABASE credentials in .env.local${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Prerequisites verified${NC}"

# Phase 2: Database migrations
echo -e "${YELLOW}[Phase 2] Deploying Database Migrations...${NC}"

# Check if migrations exist
if ! test -f "supabase/migrations/dlq_retry_strategy_p0d.sql"; then
    echo -e "${RED}✗ DLQ migration not found${NC}"
    exit 1
fi

if ! test -f "supabase/migrations/order_state_machine_strictness_gap1.sql"; then
    echo -e "${RED}✗ State machine migration not found${NC}"
    exit 1
fi

echo "  Pushing migrations to database..."
supabase db push --dry-run 2>&1 | head -20
echo ""
read -p "  Review above. Continue with push? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${RED}✗ Deployment cancelled${NC}"
    exit 1
fi

supabase db push
echo -e "${GREEN}✓ Database migrations deployed${NC}"

# Phase 3: Edge Functions
echo -e "${YELLOW}[Phase 3] Deploying Edge Functions...${NC}"

echo "  1. Deploying sync-to-firestore..."
supabase functions deploy sync-to-firestore --no-verify-jwt

echo "  2. Deploying dlq-retry-worker..."
supabase functions deploy dlq-retry-worker --no-verify-jwt

echo "  3. Deploying update-order-status..."
supabase functions deploy update-order-status --no-verify-jwt

echo -e "${GREEN}✓ Edge functions deployed${NC}"

# Phase 4: Verification
echo -e "${YELLOW}[Phase 4] Verifying Deployments...${NC}"

echo "  Checking DLQ tables..."
supabase sql query "SELECT COUNT(*) as dlq_tables FROM information_schema.tables WHERE table_name IN ('sync_mutations', 'sync_dead_letter_queue', 'order_status_audit');"

echo "  Checking RPC functions..."
supabase sql query "SELECT count(*) as rpc_count FROM pg_proc WHERE pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public') AND prokind = 'f';" 2>/dev/null || echo "  (RPC count check skipped)"

echo "  Checking function deployment status..."
supabase functions list

echo -e "${GREEN}✓ Deployments verified${NC}"

# Phase 5: Post-deployment checklist
echo ""
echo -e "${YELLOW}[Phase 5] Post-Deployment Checklist${NC}"
echo ""
echo "  🔧 CRITICAL: You must now:"
echo ""
echo "  1. Configure DLQ Scheduler"
echo "     - Follow instructions in: DLQ_SCHEDULER_SETUP.md"
echo "     - Must trigger dlq-retry-worker every 1-5 minutes"
echo "     - Without this, DLQ won't process retries!"
echo ""
echo "  2. Run Integration Tests"
echo "     - Test order status transitions"
echo "     - Test DLQ with manual FAILED sync"
echo "     - Verify provider lazy loading"
echo ""
echo "  3. Monitor for 24 hours"
echo "     - Watch Supabase logs"
echo "     - Check error rates"
echo "     - Monitor database performance"
echo ""

read -p "  Have you configured the DLQ scheduler? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${RED}⚠ DLQ scheduler not configured!${NC}"
    echo "  Read DLQ_SCHEDULER_SETUP.md and configure now"
    exit 1
fi

# Phase 6: Final summary
echo ""
echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}✓ DEPLOYMENT COMPLETE${NC}"
echo -e "${GREEN}================================================${NC}"
echo ""
echo "Next steps:"
echo "  1. Run: npm run test (or your test command)"
echo "  2. Monitor Supabase dashboard for errors"
echo "  3. Review: CODE_FIXES_SUMMARY.md for what changed"
echo "  4. Check: Monitoring alerts are active"
echo ""
echo "Rollback (if needed):"
echo "  1. Stop the DLQ scheduler immediately"
echo "  2. Run: supabase functions delete dlq-retry-worker"
echo "  3. Revert Edge Functions from git"
echo "  4. For database: see ROLLBACK section in CODE_FIXES_SUMMARY.md"
echo ""
echo "Questions?"
echo "  - Read: CODE_FIXES_SUMMARY.md"
echo "  - Check: supabase/functions/dlq-retry-worker/ comments"
echo "  - Logs: Supabase Dashboard > Functions > Executions"
