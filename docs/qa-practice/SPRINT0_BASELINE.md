# Sprint 0 Playwright Baseline

Recorded: 2026-12-17
`main` SHA: `2fc3831`
Org alias: `chickentightslabs`
Org: Chicken Tights Labs, Developer Edition, not a sandbox
Instance: `https://chickentightslabs-dev-ed.develop.my.salesforce.com`
Lightning base URL used by Playwright: `https://chickentightslabs-dev-ed.develop.lightning.force.com`

## Local run on this Windows PC

Command: `$env:SF_TARGET_ORG = "chickentightslabs"; npm run test:e2e`

Result: **failed in global setup**. Zero tests executed.

```
Error: Could not resolve a Salesforce session via the "sf" CLI (chickentightslabs).
spawnSync sf ENOENT
```

Cause: Node `execFileSync('sf')` cannot start the Windows Salesforce CLI shims (`sf.cmd`, `sf.ps1`). PowerShell can run `sf org display --target-org chickentightslabs`. `#101` starts the CLI with `cmd.exe /c sf` on Windows. Direct `sf.cmd` still fails with `EINVAL`.

This was a local QA environment defect. It is not evidence that the org suite is red.

Retest after `#101`: `$env:SF_TARGET_ORG = "chickentightslabs"; npm run test:e2e` got past global setup. Result: 6 passed, 2 skipped.

## CI evidence for the same SHA

PR validation for #91 (`feat/EPIC11-USD005-api-docs`): [run 40624236956](https://github.com/chicken-tights-labs/sf-headless-crm/actions/runs/40624236956)

- 6 passed
- 2 skipped
- 0 failed

Post-merge deploy of `2fc3831`: [run 40624651456](https://github.com/chicken-tights-labs/sf-headless-crm/actions/runs/40624651456)

- 6 passed
- 2 skipped
- 0 failed

### Passed

1. All 15 custom objects are accessible in Lightning
2. Franchise_Location__c list view loads
3. Deployed list views render (Active Members, This Week's Classes)
4. Waiver_Record__c has Primary_Waiver record type
5. Member__c has Active_Member record type
6. US-F001 successful walk-in lead registration on the standard Lead New form

### Skipped

1. Cannot book class without waiver (validation rule)
2. Franchise isolation works across locations

## CI on 2026-12-18

PR #99 docs-only run: [50213087876](https://github.com/chicken-tights-labs/sf-headless-crm/actions/runs/50213087876)

- Org login succeeded
- Dry-run deploy succeeded, 310/310
- Playwright global setup failed: `401 INVALID_AUTH_HEADER` on the first seed query
- Rerun failed the same way

`main` is not currently protected by a green Playwright gate until this is fixed. Do not treat the 2026-10-28 green runs as the live baseline.

## Auth fix

#108 / PR #109 changed Playwright to read the access token from `sf org auth show-access-token`. PR #109 CI: 6 passed, 2 skipped. This playbook branch now includes that fix from `main` (`fd74363`).

#101 starts the Salesforce CLI on Windows so local `npm run test:e2e` can get past global setup. Official Playwright is still GitHub CI.

## Home walk-in errors, 2026-12-18

QA click-through on Boxing Gym CRM Home found that failed Register Walk-In left the card blank. #110 shows the Salesforce message. After deploying `epic04LeadRegistrationForm` to `chickentightslabs`:

- Phone `555-0199` showed `Please enter a valid 10-digit phone number` and created no lead
- Blank Last Name showed `Required fields are missing: [Last Name]` and created no lead
- A valid save still showed `Lead registered successfully! Lead ID: ...`

## Home walk-in Playwright, 2026-12-18 (#102)

Local: `$env:SF_TARGET_ORG = "chickentightslabs"; npm run test:e2e`

- 7 passed
- 2 skipped
- 0 failed

US-F001 now fills `epic04LeadRegistrationForm` on Boxing Gym CRM Home. Phone is 10 digits (`5550100100`) because `555-0100` fails `Valid_Phone_Format`. Missing Last Name asserts `Required fields are missing: [Last Name]` and no new `Lead__c`.

## Waiver capture Playwright (#105)

New spec: `playwright/tests/us-f005-waiver-capture.spec.ts`.
Named member: `Chicken Tights QA Member (E2E)` at `Chicken Tights — QA Gym (E2E)`.
Signature path: Playwright draws on `canvas[data-id="signature-pad"]`. No LWC change.
Save without a stroke asserts `Ask the visitor to sign on the pad.` and no new Signed `Waiver_Record__c`.
Happy path asserts `Status__c = Signed` and `Member__c.Waiver_Needed__c = false`.

Official result is the PR CI Playwright run for this story. Local Windows command remains `$env:SF_TARGET_ORG = "chickentightslabs"; npm run test:e2e`.

## Tighter smoke for Promo Code and record types (#104)

Local: `$env:SF_TARGET_ORG = "chickentightslabs"; npm run test:e2e` on 2026-12-27, branch `test/qa-104-tighten-smoke`.

First local run, before record types existed:

- 8 passed
- 2 failed
- 2 skipped

`Promo_Code__c` list view opened. Live title: `Recently Viewed | Promo Codes | Salesforce`. Header: `Promo Codes` / `Recently Viewed`.

The two record-type smoke tests failed instead of passing when the UI was missing:

- `Waiver_Record__c has Primary_Waiver record type` — New opened `New Waiver Record`. `Primary Waiver` was not shown.
- `Member__c has Active_Member record type` — New opened `New Member`. `Active Member` was not shown.

After #119 deployed the record types, PR #120 CI rerun passed Playwright and `validate-and-test`.

## Member and Waiver Record record types (#119)

Deployed to `chickentightslabs` on 2026-12-27 from branch `feat/qa-119-member-waiver-record-types`.

Record types now in source and in the org:

- `Member__c`: Prospect, Active Member, Former Member
- `Waiver_Record__c`: Primary Waiver, Guardian Consent

`Boxing_Gym_CRM_Access` grants those five types. Lightning **New** now shows a record-type picker. Local tightened checks: Waiver **New** shows `Primary Waiver`; Member **New** shows `Active Member`.

API inserts without `RecordTypeId` still succeed. Existing records can keep a blank record type.

## Coverage gaps already known

- US-F001 Playwright now drives Gym Manager Home `epic04LeadRegistrationForm` (#102).
- Waiver capture Playwright is added in #105. Official pass/fail is that PR's CI run.
- #104 adds Promo Code smoke and makes the record-type checks fail when New is present but `Primary Waiver` / `Active Member` is not.
- #119 added Member and Waiver Record record types in source and on `chickentightslabs`.
- No Playwright for merchandise sale, check-in, or refund.
- PR Playwright does not deploy branch UI first.

## Waiver-block and franchise-isolation smoke (#103)

Named seed only. Do not use Lexington demo records.

Waiver block:

- Member: `Chicken Tights QA NoWaiver Member (E2E)` at `Chicken Tights — QA Gym (E2E)`, Active, no Signed unexpired waiver.
- Session: `Chicken Tights QA Waiver-Block Session (E2E)` with remaining capacity.
- REST `Booking__c` insert is rejected with `Cannot book class — member does not have a valid signed waiver`.
- No `Booking__c` remains for that attempt.
- Enforcement is `EPIC01_BookingWaiverGuard`, not a validation rule.

Franchise isolation:

- Locations: `Chicken Tights — QA Gym (E2E)` and `Chicken Tights — QA Gym B (E2E)`.
- Members: `Chicken Tights QA Isolation A (E2E)` and `Chicken Tights QA Isolation B (E2E)`.
- A `Home_Location__c` query for Gym A does not return the Gym B member, and the reverse.
- This is a lookup convention. `chickentightslabs` keeps Public Read/Write, has no sharing rules in source, and Playwright uses the CLI admin session, so the suite does not prove that location B records are hidden.

Local on 2026-12-27, branch `test/qa-103-waiver-isolation-smoke`, alias `chickentightslabs`:

```powershell
$env:SF_TARGET_ORG = "chickentightslabs"; npm run test:e2e
```

- 12 passed
- 0 skipped
- 0 failed

Official result is the PR CI Playwright run for this story.
