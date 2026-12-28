# QA Lead Practice Playbook

Solo Scrum lab for this repo. You are the QA lead. Cursor plays the other roles on GitHub. Practice labels keep this work separate from open EPIC-06 and EPIC-11 stories.

## Roles

| Role                              | Who                                         | Does                                                                                            | Does not                                 |
| --------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------- |
| QA lead                           | You                                         | Test strategy, AC review, Playwright, QA sign-off, UAT package, defects, release recommendation | Approve UAT for the client               |
| BA 1                              | Cursor                                      | Front-desk journeys, happy path, business wording                                               | Change Git or merge                      |
| BA 2                              | Cursor                                      | Trainer and exception paths; may disagree with BA 1                                             | Rewrite AC after a UAT fail just to pass |
| Solution architect                | Cursor                                      | Objects, fields, FLS, `Boxing_Gym_CRM_Access`                                                   | Sign UAT                                 |
| Developer                         | Cursor                                      | Feature branch and PR                                                                           | Merge their own untested UI change       |
| Scrum master                      | Cursor                                      | Sprint goal, Ready/Done, blockers, ceremony notes                                               | Write code, change AC, or sign UAT       |
| Release engineer (Brett)          | Cursor                                      | Branches and squash-merges to `main` after `[PO] UAT Approved`; posts merge and CD evidence     | Sign UAT or merge on a QA pass alone     |
| Product owner / government client | You walk UAT; Cursor writes `[PO]` comments | Approve or reject UAT; judge whether the feature works                                          | Merge, manage Git, or debug Playwright   |

Every GitHub comment starts with a role tag: `[QA]`, `[BA1]`, `[BA2]`, `[SA]`, `[DEV]`, `[SM]`, `[RE]`, `[PO]`.

## Git

- Never commit or push on `main`.
- Start from a fresh `main`.
- One story, one branch, one PR.
- Branch names: `feat/EPICxx-USxx-short-name`, `test/qa-...`, `fix/qa-...`, or `docs/qa-...`.
- Open a PR. Wait for `validate-and-test`, QA sign-off, and government-client UAT approval. Then Brett squash-merges.
- `tests confirmed` in chat is a QA pass. It moves the story to Ready for UAT and does not merge.
- `[PO] UAT Approved` is the only merge trigger. `[PO] UAT Rejected` returns the story to In QA.
- Human click-through instructions live in [`docs/qa-story-review.md`](../qa-story-review.md). Every PR Manual test names the org alias and exact Lightning URL.
- After merge: `git checkout main` and `git pull --ff-only origin main`.
- No force-push, no `gh pr merge --admin`, no skipped hooks.

## Story states

`In QA` → `Ready for UAT` → `In UAT` → `UAT Approved` → `Released`

A failed UAT returns to `In QA`. QA pass means Ready for UAT, not Done. Client approval means Ready for Release. In this lab, release is Brett's squash-merge to `main` plus the post-merge deploy. Do not deploy to a Salesforce production org unless one is later confirmed.

## Definition of Ready

- User story and Gherkin AC are on the GitHub issue.
- Happy path and at least one negative path are written.
- Named seed data is identified.
- Architect confirmed objects, fields, and permissions.
- QA confirmed the story is testable in the org.

## Definition of Done

- `validate-and-test` is green. Salesforce PRs include the dry-run and Playwright. Docs-only PRs skip those org jobs on purpose.
- QA posted pass/fail against each AC and handed the story to the product owner.
- The government client walked UAT and approved every acceptance criterion.
- Brett squash-merged the PR to `main` only after that approval.
- Post-merge checks match the lane: Salesforce merges deploy and rerun Playwright; docs-only merges skip deploy; Playwright-only merges rerun Playwright without a metadata deploy.
- Defects have a regression test, or a written reason they stay manual.

## UAT handoff package

When QA passes, post this on the issue and move the story to Ready for UAT:

1. UAT script (10-15 minutes, exact URL, named records, one checkbox per AC). Use the template in `docs/acceptance-and-review.md`.
2. Exact Lightning URL.
3. Named seed records. Do not tell the client to pick any record.
4. Known limitations.
5. QA evidence: Playwright result, CI link, and org alias.

The client checks the business outcome. QA does not sign for the client.

## CI facts a QA lead must not forget

- CI classifies the diff as `docs`, `automation`, or `salesforce`. Only the Salesforce lane dry-runs `force-app`.
- Salesforce PR CI dry-runs metadata, then runs Playwright against the already-deployed org. A green PR Playwright run is a regression check of `main`. It does not prove a Lightning change on the branch.
- Automation-only PRs run Playwright and skip the metadata dry-run.
- Docs-only PRs skip org login, dry-run, and Playwright.
- Post-merge `deploy.yml` deploys `main` and reruns Playwright for Salesforce changes. That is the browser proof after release. Docs-only merges skip that workflow's org jobs.
- Parallel PRs share the same org and can collide on test records.
- A skipped Playwright test is a known gap, not a pass.
- On 2026-12-18, PR CI login and dry-run succeeded, then Playwright failed with `401 INVALID_AUTH_HEADER`. #109 fixed that by reading the token from `sf org auth show-access-token`. Do not merge while `validate-and-test` is red.

## Local Windows note

On this PC, Node cannot `execFile` the Salesforce CLI shims `sf` / `sf.cmd`. Playwright global setup starts the CLI with `cmd.exe /c sf` on Windows and still uses `sf` on Ubuntu CI. Local command:

```powershell
$env:SF_TARGET_ORG = "chickentightslabs"; npm run test:e2e
```

GitHub CI remains the official Playwright gate. Do not paste access tokens or auth URLs from a local run.
