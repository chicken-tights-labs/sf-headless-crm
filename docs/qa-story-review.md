# QA story review (issue → org click-through → merge)

**Purpose:** One place for the human reviewer (Maria / QA lead) to validate a **single story** with their own eyes and tell the agent to merge. Green CI is not approval.

**Not this doc:** government-client UAT → [`qa-practice/UAT_HANDOFF_TEMPLATE.md`](qa-practice/UAT_HANDOFF_TEMPLATE.md). Shared workflow → [`WORKFLOW.md`](WORKFLOW.md). Org facts → [`environment.md`](environment.md) and the Sprint 0 baseline.

This is the Salesforce version of the rudis-ops `docs/qa-story-review.md` playbook. There is no Vercel Preview in this repo.

---

## How the pieces fit

```text
GitHub issue (one story)
  → feature branch + PR (one PR)
    → CI green (`validate-and-test`; Salesforce PRs also dry-run and Playwright)
    → branch UI deployed to the review org (required for Lightning changes)
      → YOU as QA: Manual test on this PR only
        → chat: "tests confirmed" (QA pass → Ready for UAT, no merge)
          → YOU as government client: UAT
            → chat: "[PO] UAT Approved" or "[PO] UAT Rejected"
              → Brett (Release Engineer) squash-merges only after UAT Approved
```

| Layer                | What you use                                                     |
| -------------------- | ---------------------------------------------------------------- |
| **Every product PR** | This playbook + that PR’s **Manual test** checklist              |
| **QA practice UAT**  | Client script after QA pass. You do not sign UAT for the client  |
| **Playwright**       | Regression evidence. Does **not** replace the per-PR Manual test |

---

## Where to open the app

There is **no per-PR Salesforce Preview URL**. PR CI does not deploy the branch UI. A green Playwright run on the PR is a regression check of whatever is already in the org.

CI classifies each PR before spending org time:

| Lane           | What changed                                             | PR CI                                         | After merge                         |
| -------------- | -------------------------------------------------------- | --------------------------------------------- | ----------------------------------- |
| **docs**       | Docs and process files only                              | Lint + Jest. No org login                     | No deploy                           |
| **automation** | `playwright/` files, optionally plus docs                | Lint + Jest + Playwright. No metadata dry-run | Playwright only. No metadata deploy |
| **salesforce** | `force-app`, workflows, package files, or any other path | Dry-run + `RunRelevantTests` + Playwright     | Deploy + smoke check + Playwright   |

A skipped org job on a docs PR is expected. A skipped org job on a Salesforce PR is a failure.

### 1) Preferred — review org on this PC

1. Confirm the org alias. On this PC the default target org is `chickentightslabs`.
2. Confirm that org is Chicken Tights Labs, Developer Edition, not a sandbox.
3. If this PR changes Lightning, Apex used by a screen, or Home placement, the **PR branch must already be deployed** to that org. If the PR Manual test does not say the branch was deployed, stop and ask.
4. Open the org:

```powershell
sf org open --target-org chickentightslabs
```

5. In Boxing Gym CRM, open the **exact Lightning URL** from the PR Manual test. Typical Home URL:

`https://chickentightslabs-dev-ed.develop.lightning.force.com/lightning/page/home`

6. Refresh the page after a deploy so Lightning is not showing a cached component.
7. Walk **only** the Story checklist in the PR. Do not run the whole smoke suite unless the PR asks for it.

Home override is large-screen only. Review Lightning on a desktop-width window.

### 2) Fallback — scratch org

Use a scratch org only when Dev Hub is available and Maria asked for one. Do not invent aliases. Do not deploy experimental work to a production org.

Hermes / VM docs may say `my-gym`. On this PC use `chickentightslabs` unless Maria names another alias.

---

## Login

This PC uses the Salesforce CLI session for alias `chickentightslabs`. There is no staging seed password table like rudis-ops.

```powershell
sf org display --target-org chickentightslabs
sf org open --target-org chickentightslabs
```

If the browser lands on the Salesforce login page, log in as the already-authorized org user, then open Boxing Gym CRM.

Never paste auth URLs, access tokens, `SFDX_AUTH_URL`, or Playwright `.auth` files into chat, PRs, or git.

After a deploy, assign `Boxing_Gym_CRM_Access` if custom fields fail with `No such column`.

Named seed for Playwright / UAT: Franchise Location `Chicken Tights — QA Gym (E2E)`. Demo data uses `Chicken Tights — Lexington, NC`. Do not mix those names in one script.

---

## Rules while testing

1. Review **this PR only**. One story, one checklist.
2. For a Lightning change, click the org that has **this branch**, not yesterday’s `main`.
3. Parallel PRs share `chickentightslabs` and can collide on test records. Use the named records in the Manual test.
4. Docs-only PRs may not need a login. Follow that PR’s Manual test.
5. A skipped Playwright test is a known gap, not a pass.
6. Do not merge while `validate-and-test` is red.
7. QA practice: QA pass is Ready for UAT, not Done. Do not sign UAT for the government client.

---

## Step-by-step review (copy this)

```text
Story review
- [ ] Open the GitHub issue — confirm this is the story you meant to test
- [ ] Open the linked PR — title matches the issue; validate-and-test is green
- [ ] Confirm the review org alias and that this branch is deployed if the UI changed
- [ ] Open the exact Lightning URL from the PR Manual test
- [ ] Confirm the app is Boxing Gym CRM
- [ ] Walk the PR Story checklist only — mark each box as you go
- [ ] Note anything broken or unclear in chat (do not merge yet)
```

When every checklist item passes, reply in the agent chat:

- `tests confirmed` — QA pass. The story moves to Ready for UAT. Nothing merges.

Then, as the government client, walk UAT and reply:

- `[PO] UAT Approved` — Brett (Release Engineer) confirms `validate-and-test` is green and the branch is mergeable, squash-merges, and reports the merge commit and CD run.
- `[PO] UAT Rejected` with the failed AC and what you saw — the story returns to In QA. Brett does not merge.

**Do not** treat green CI or a QA pass alone as approval to merge.

If something fails, say what failed (URL, button, expected vs actual). The agent fixes on the same PR. After the next deploy of that branch, re-run only the failed steps.

---

## What lives where

| Doc / surface                       | Use for                                                               |
| ----------------------------------- | --------------------------------------------------------------------- |
| **PR Manual test block**            | This story’s click path (source of truth for _this_ merge)            |
| **This playbook**                   | Where to open the org + merge phrases + shared-org rules              |
| **`docs/qa-practice/`**             | Scrum roles, UAT package, Sprint 0 baseline                           |
| **`docs/acceptance-and-review.md`** | Gherkin and UAT script shape                                          |
| **CI `validate-and-test`**          | Required merge gate. Does **not** prove branch Lightning UI           |
| **Playwright**                      | Smoke / story automation. Does **not** replace the per-PR Manual test |

---

## Agent expectations (so handoffs stay useful)

1. Every PR includes a **Manual test** section: org alias, exact URL, whether this branch is deployed, and a story checklist.
2. The chat message that asks you to validate repeats that URL, alias, and checklist.
3. One story per PR. Brett waits for `[PO] UAT Approved` before merge.
4. Link this playbook: `docs/qa-story-review.md`.
5. Never paste secrets or login OTPs.

---

## Related

- [`WORKFLOW.md`](WORKFLOW.md) — merge and deploy rules
- [`.cursor/rules/pr-manual-test-handoff.mdc`](../.cursor/rules/pr-manual-test-handoff.mdc) — agent rule for Manual test blocks
- [`.github/pull_request_template.md`](../.github/pull_request_template.md)
