## Issue Reference

<!-- Implementation PRs: Closes #N. EPIC-11 draft PRs: Relates to #N. -->

## Kanban ID

<!-- e.g. t_sf_07 -->

## What Changed

<!-- Summary of changes -->

## How It Was Verified

<!-- Test results, deploy dry-run, shell lint, manual checks -->

## Docs Updated

<!-- Links to any doc changes (WORKFLOW.md, environment.md, CRM-Documentation, etc.) -->

## Manual test (org)

**How to review:** [`docs/qa-story-review.md`](https://github.com/chicken-tights-labs/sf-headless-crm/blob/main/docs/qa-story-review.md) — open the review org, then walk this checklist only.

### Preferred — review org on this PC

1. Confirm alias `chickentightslabs` (Chicken Tights Labs, Developer Edition).
2. If this PR changes Lightning or Apex used by a screen, deploy **this branch** to that org before clicking. PR Playwright does not deploy branch UI.
3. Open the org:

```powershell
sf org open --target-org chickentightslabs
```

4. Open the exact Lightning URL below. Refresh after deploy.
5. Walk the **Story checklist** only.

**Lightning URL:** https://chickentightslabs-dev-ed.develop.lightning.force.com/lightning/page/home

**Branch deployed to review org?** Yes / No / N/A (docs-only)

### Fallback — scratch org

Use only if Maria asked for a scratch org. Do not invent aliases. Do not deploy to production.

### Login

Use the existing Salesforce CLI session for `chickentightslabs`. Do not paste auth URLs or tokens.

Named seed location: `Chicken Tights — QA Gym (E2E)`.

### Story checklist

- [ ] …
