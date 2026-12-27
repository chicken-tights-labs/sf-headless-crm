# Test Strategy — QA Lead Practice

Status: Draft for Sprint 0.
Org: Chicken Tights Labs Developer Edition, alias `chickentightslabs`.
This org is not Government Cloud Plus or Public Sector Solutions. Map the same habits in interviews; do not claim those environments.

## Goal

Prove staff journeys in the Boxing Gym CRM Lightning app, keep `main` releasable, and hand only QA-passed stories to the government client for UAT.

## Layers

| Layer            | Tool                                                  | What it proves                                                                                                                                                                                                  | Owner                          |
| ---------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| LWC unit         | Jest (`npm test`)                                     | Component behavior in isolation                                                                                                                                                                                 | Developer, QA reviews          |
| Apex             | `RunRelevantTests` on PR; targeted `sf apex run test` | Server rules, bulk, and error paths                                                                                                                                                                             | Developer, QA reviews coverage |
| Smoke E2E        | Playwright `salesforce-smoke.spec.ts`                 | App objects and list views still open, including Promo Code. Record-type checks fail if New or the named record type is missing. Waiver-block and franchise-isolation business rules run against named QA seed. | QA                             |
| Story E2E        | Playwright story specs                                | Critical staff click-path plus Salesforce field values                                                                                                                                                          | QA                             |
| QA click-through | Headed browser on the org that has the change         | Screen the PR actually changed                                                                                                                                                                                  | QA                             |
| UAT              | Client script                                         | Business acceptance                                                                                                                                                                                             | Government client              |
| Regression       | Playwright after Salesforce merge/deploy              | Previously shipped stories still work                                                                                                                                                                           | QA                             |
| CI lane          | `scripts/ci/classify-lane.mjs`                        | Docs and Playwright-only diffs skip unneeded org work                                                                                                                                                           | Developer, QA reviews          |

## In scope for Sprint 0 / Sprint 1

- Walk-in lead registration on Gym Manager Home. Playwright: `us-f001-lead-registration.spec.ts`.
- Waiver capture. Playwright: `us-f005-waiver-capture.spec.ts`.
- Merchandise sale, including oversell rollback.
- Booking blocked without a signed waiver. Playwright smoke rejects a `Booking__c` insert for `Chicken Tights QA NoWaiver Member (E2E)`.
- Franchise isolation as a Home Location lookup. Playwright queries named members at `Chicken Tights — QA Gym (E2E)` and `Chicken Tights — QA Gym B (E2E)`. This org is Public Read/Write with no sharing rules; the suite does not prove record hiding.

## Not automated yet

- Experience Cloud (not in this repo).
- Role-based login as trainer vs front desk vs manager. The suite currently uses the CLI admin session plus `Boxing_Gym_CRM_Access`.
- Performance and full security test packs.
- Agentforce.

## Data

- Playwright seed: `Chicken Tights QA Owner (E2E)`, `Chicken Tights — QA Gym (E2E)`, `Chicken Tights — QA Gym B (E2E)`, `Chicken Tights QA Member (E2E)`, `Chicken Tights QA NoWaiver Member (E2E)`, `Chicken Tights QA Isolation A (E2E)`, and `Chicken Tights QA Isolation B (E2E)`.
- Demo / UAT click-through data is a separate Lexington set. Do not mix the two names in one script.
- Create records in the UI, assert fields through the REST API, then delete the test record.

## Entry and exit

- Entry to QA: story is Ready, PR is open, CI is running or green.
- Exit from QA: each AC has pass/fail, Playwright evidence is attached, known gaps are written down.
- Exit from UAT: client checked every AC.
- Exit from release: merge, deploy, post-deploy Playwright, QA regression note on the issue.

## AI use

Cursor may draft extra edge cases from Gherkin and draft Playwright specs. QA reviews every assertion against the org before it counts.
