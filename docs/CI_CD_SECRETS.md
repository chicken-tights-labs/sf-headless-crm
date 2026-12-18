# CI/CD Secrets Setup — Dev Org

## Required GitHub Secret (just one)

Set in your GitHub repo → Settings → Secrets and variables → Actions:

| Secret Name     | Value                                   | How to Get                                                                                                                                                                     |
| --------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SFDX_AUTH_URL` | The `force://` auth URL for the Dev Org | On the VM: `sf org auth show-sfdx-auth-url --target-org chickentightslabs --json` (the `sfdxAuthUrl` field). Do not use `sf org display`; CLI 2.156.8+ always redacts secrets. |

**Why one secret instead of three?** The VM already holds a working OAuth refresh token for the org (`force://...`). CI re-uses it via `sf org login sfdx-url`. No password in GitHub, no security-token reset, no Connected App needed. If the token ever expires or is revoked, regenerate it on the VM and update this one secret.

## How to Set It

```bash
# On the VM (auth URL never appears in chat or logs)
gh secret set SFDX_AUTH_URL < <(sf org auth show-sfdx-auth-url --target-org chickentightslabs --json | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['sfdxAuthUrl'])")
```

## Workflow Overview

1. **`ci.yml`** — Runs on every PR. It classifies the diff first. Salesforce or CI changes authenticate with `SFDX_AUTH_URL`, perform a check-only deploy with `RunRelevantTests`, then run Playwright. Automation-only PRs run Playwright and skip the dry-run. Docs-only PRs skip org login. `RunRelevantTests` avoids tripping on pre-existing org-only test classes (e.g., `DataManager_QuotaTest`) that depend on org-specific Documents not in the source repo. Failing tests or deployment errors will block the PR.
2. **`deploy.yml`** — Runs on push to `main`, and on manual `workflow_dispatch`. Salesforce merges deploy to the Dev Org with `RunRelevantTests`, then a post-deploy SOQL sanity check and Playwright. Docs-only merges skip the org. Automation-only merges rerun Playwright without a metadata deploy.

## What We Chose (and why) — Option C

- **CI auth:** single `SFDX_AUTH_URL` secret (OAuth refresh token) instead of username/password/token. Less secrets sprawl, no password rotation coupling, no security token reset needed.
- **Scratch org stage: removed for now.** Dev Hub isn't enabled in the Dev Org, and the JWT flow (connected app + cert) is a separate setup session. The scratch-org commands are preserved as comments in `ci.yml` for when that's ready.
- **Test level:** `RunRelevantTests` for both CI validation and CD deploys. The Dev Org contains pre-existing test classes (`DataManager_QuotaTest`, etc.) not in the sf-headless-crm source — `RunRelevantTests` runs only tests related to the deployed code, avoiding false failures from unrelated org-only tests.
- **Deploy trigger:** manual (`workflow_dispatch`) — deploys stay gated behind your PR review sign-off, consistent with the review-first workflow. Auto-deploy on merge can be enabled by uncommenting the `push:` trigger.

## Restoring the Scratch Org Stage (later)

1. Enable Dev Hub: Setup → Dev Hub (toggle, free, ~2 min)
2. Set up JWT auth for CI: create a Connected App + certificate, set `SF_JWT_KEY`/`SF_JWT_ISSUER`/`SF_JWT_SUBJECT` secrets
3. Uncomment the scratch-org block in `ci.yml`
4. Delete the `SFDX_AUTH_URL` secret if you want pure JWT auth

## Old Three-Secret Setup (superseded, kept for reference)

| Secret Name         | Value                                                                               |
| ------------------- | ----------------------------------------------------------------------------------- |
| `SF_USERNAME`       | Dev Org username                                                                    |
| `SF_PASSWORD`       | Dev Org password                                                                    |
| `SF_SECURITY_TOKEN` | Security token (reset in Setup → My Personal Information → Reset My Security Token) |

The old `deploy.yml` used username/password auth via `sfdxgithub/salesforce-cli-action` (which doesn't exist — it was never a real GitHub Action) and pointed at `https://test.salesforce.com` (sandbox login URL; the Dev Org uses `login.salesforce.com`). Fixed in PR #2.
