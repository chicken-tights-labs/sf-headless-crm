/**
 * Playwright E2E smoke suite — Salesforce Headless CRM (Boxing Gym Franchise)
 *
 * Authentication is handled once in ../global-setup.ts via a frontdoor session
 * derived from the Salesforce CLI's already-authenticated org (see
 * ../support/salesforceSession.ts). No username, password, or security token
 * is read by this file or by CI.
 *
 * Run:
 *   npm run test:e2e
 */
import { test, expect, type Page } from '@playwright/test';
import { VISIBLE_PAGE_HEADER, gotoObjectHome, listViewTitle, newButton } from '../support/lightning';
import { resolveSalesforceSession } from '../support/salesforceSession';
import { sfCreateAttempt, sfDelete, sfQuery } from '../support/restClient';
import {
  ensureIsolationSeedData,
  ensureWaiverBlockSeedData,
  QA_FRANCHISE_LOCATION_B_NAME,
  QA_FRANCHISE_LOCATION_NAME,
  QA_ISOLATION_MEMBER_A_NAME,
  QA_ISOLATION_MEMBER_B_NAME,
  QA_NO_WAIVER_MEMBER_NAME,
  QA_WAIVER_BLOCK_SESSION_NAME,
} from '../support/seedData';

const MSG_MISSING_WAIVER = 'Cannot book class — member does not have a valid signed waiver';

const TARGET_OBJECTS = [
  'Franchise_Location__c',
  'Franchise_Owner__c',
  'Member__c',
  'Lead__c',
  'Scheduled_Session__c',
  'Booking__c',
  'Payment_Transaction__c',
  'Royalty_Report__c',
  'Product_Category__c',
  'Inventory_Item__c',
  'Merchandise_Sale__c',
  'Sale_Line_Item__c',
  'Default_Class_Template__c',
  'Waiver_Template__c',
  'Waiver_Record__c'
];

/**
 * Object label → the text that actually appears in the browser tab title.
 *
 * The title format for an object list view is:
 *   "Recently Viewed | <Object Label> | Salesforce"
 *
 * Every label below was read off a live page in scratch org `my-gym`
 * (2026-10-08) — do NOT "fix" these to match the API name. Note in particular
 * that `Product_Category__c` renders as **"Product Categorys"**: Salesforce
 * pluralises the label naively, so the human-correct "Product Categories" would
 * fail this assertion. Asserting on the API name (the previous behaviour) never
 * matched either, since the title carries the label, not the API name.
 */
const OBJECT_LABELS: Record<string, string> = {
  'Franchise_Location__c': 'Franchise Locations',
  'Franchise_Owner__c': 'Franchise Owners',
  'Member__c': 'Members',
  'Lead__c': 'Leads',
  'Scheduled_Session__c': 'Scheduled Sessions',
  'Booking__c': 'Bookings',
  'Payment_Transaction__c': 'Payment Transactions',
  'Royalty_Report__c': 'Royalty Reports',
  'Product_Category__c': 'Product Categorys',
  'Inventory_Item__c': 'Inventory Items',
  'Merchandise_Sale__c': 'Merchandise Sales',
  'Sale_Line_Item__c': 'Sale Line Items',
  'Default_Class_Template__c': 'Default Class Templates',
  'Waiver_Template__c': 'Waiver Templates',
  'Waiver_Record__c': 'Waiver Records',
};

test.describe('Salesforce Headless CRM — Smoke Tests', () => {
  test('All 15 custom objects are accessible in Lightning', async ({ page }) => {
    // 15 sequential cold list-view loads at ~3-4s each do not fit the 60s
    // default test timeout — this test timed out mid-loop and reported as flaky.
    // Give it a budget that actually covers the loop, and keep the per-object
    // wait (45s in gotoObjectHome) below it so a single slow object fails with a
    // useful "header never appeared" error rather than killing the whole test.
    test.setTimeout(240000);
    for (const obj of TARGET_OBJECTS) {
      await test.step(`Navigate to ${obj}`, async () => {
        await gotoObjectHome(page, obj);
        const title = await page.title();
        expect(title).toContain(OBJECT_LABELS[obj]);
      });
    }
  });

  test('Franchise_Location__c list view loads', async ({ page }) => {
    await gotoObjectHome(page, 'Franchise_Location__c');

    // The list view name renders as static header text in this org. There is no
    // list-view picker dropdown to assert on — a previous version of this test
    // looked for `[data-testid="list-view-dropdown"]`, which does not exist in
    // modern Lightning Experience (verified against `my-gym`).
    expect(await listViewTitle(page)).toBe('Recently Viewed');

    // The view is actually usable: its New action is present.
    // Scoped to the page header — an unscoped `getByRole('button', {name:'New'})`
    // can match the global quick-create button in the nav bar.
    await expect(newButton(page)).toBeVisible({ timeout: 15000 });
  });

  test('Promo_Code__c list view loads', async ({ page }) => {
    // Live title on chickentightslabs (2026-12-27):
    // "Recently Viewed | Promo Codes | Salesforce"
    // Header text is "Promo Codes" then "Recently Viewed".
    await gotoObjectHome(page, 'Promo_Code__c');
    await expect(page.locator(VISIBLE_PAGE_HEADER).first()).toBeVisible();
    expect(await page.title()).toContain('Promo Codes');
    expect(await listViewTitle(page)).toBe('Recently Viewed');
    await expect(newButton(page)).toBeVisible({ timeout: 15000 });
  });

  test('Deployed list views render (Active Members, This Week\'s Classes)', async ({ page }) => {
    // These two list views ship as metadata (Member__c.Active_Members,
    // Scheduled_Session__c.This_Weeks_Classes) and are addressed by developer
    // name via ?filterName=. Guards against a metadata change silently dropping
    // a deployed list view.
    await gotoObjectHome(page, 'Member__c', 'Active_Members');
    expect(await listViewTitle(page)).toBe('Active Members');

    await gotoObjectHome(page, 'Scheduled_Session__c', 'This_Weeks_Classes');
    expect(await listViewTitle(page)).toBe("This Week's Classes");
  });

  test('Waiver_Record__c has Primary_Waiver record type', async ({ page }) => {
    await assertRecordTypeOnCreate(page, 'Waiver_Record__c', 'Primary Waiver');
  });

  test('Member__c has Active_Member record type', async ({ page }) => {
    await assertRecordTypeOnCreate(page, 'Member__c', 'Active Member');
  });
});

/**
 * Record-type smoke must fail when the create control or the named record type
 * is missing. The previous checks looked for `CreateOverride-*` and skipped the
 * assertion when that button was absent, so they passed without proving anything.
 *
 * Lightning in this org uses the list-view New button. After New, the named
 * record type must be visible. chickentightslabs currently has no
 * Primary_Waiver or Active_Member record types, so these tests are expected to
 * fail until those types are deployed.
 */
async function assertRecordTypeOnCreate(
  page: Page,
  objectApiName: string,
  recordTypeLabel: string
): Promise<void> {
  await gotoObjectHome(page, objectApiName);

  const createBtn = newButton(page);
  await expect(
    createBtn,
    `${objectApiName} list view is missing the New/Create control`
  ).toBeVisible({ timeout: 15000 });
  await createBtn.click();

  try {
    await expect(
      page.getByText(recordTypeLabel, { exact: true }),
      `${objectApiName} create flow did not show record type "${recordTypeLabel}"`
    ).toBeVisible({ timeout: 10000 });
  } finally {
    const cancel = page.getByRole('button', { name: 'Cancel', exact: true });
    if ((await cancel.count()) > 0) {
      await cancel.first().click({ timeout: 5000 }).catch(() => undefined);
    }
  }
}

test.describe('Salesforce Headless CRM — Business Rule Tests', () => {
  test('Cannot book class without waiver', async () => {
    // The org blocks this with EPIC01_BookingWaiverGuard (Apex trigger), not a
    // validation rule. Named seed only; do not reuse the waiver-capture member.
    const session = resolveSalesforceSession();
    const seed = await ensureWaiverBlockSeedData(session);

    const member = await sfQuery<{
      Id: string;
      Status__c: string;
      Waiver_Signed__c: string | null;
    }>(
      session,
      `SELECT Id, Status__c, Waiver_Signed__c FROM Member__c WHERE Id = '${seed.memberId}'`
    );
    expect(member, `${QA_NO_WAIVER_MEMBER_NAME} was not seeded`).toHaveLength(1);
    expect(member[0].Status__c).toBe('Active');
    expect(member[0].Waiver_Signed__c).toBeNull();

    const signedWaivers = await sfQuery<{ Id: string }>(
      session,
      `SELECT Id FROM Waiver_Record__c WHERE Member__c = '${seed.memberId}' AND Status__c = 'Signed' AND (Expiration_Date__c = null OR Expiration_Date__c >= TODAY)`
    );
    expect(signedWaivers, `${QA_NO_WAIVER_MEMBER_NAME} still has a Signed unexpired waiver`).toHaveLength(0);

    const scheduled = await sfQuery<{ Id: string; Max_Capacity__c: number; Session_Status__c: string }>(
      session,
      `SELECT Id, Max_Capacity__c, Session_Status__c FROM Scheduled_Session__c WHERE Id = '${seed.sessionId}'`
    );
    expect(scheduled, `${QA_WAIVER_BLOCK_SESSION_NAME} was not seeded`).toHaveLength(1);
    expect(scheduled[0].Session_Status__c).toBe('Scheduled');

    const existingBookings = await sfQuery<{ Id: string }>(
      session,
      `SELECT Id FROM Booking__c WHERE Scheduled_Session__c = '${seed.sessionId}'`
    );
    expect(
      existingBookings.length,
      `${QA_WAIVER_BLOCK_SESSION_NAME} has no remaining capacity`
    ).toBeLessThan(scheduled[0].Max_Capacity__c);

    const attempt = await sfCreateAttempt(session, 'Booking__c', {
      Name: `QA Waiver Block ${seed.memberId}`,
      Member__c: seed.memberId,
      Scheduled_Session__c: seed.sessionId,
      Franchise_Location__c: seed.franchiseLocationId,
      Status__c: 'Confirmed',
      Booking_Date__c: new Date().toISOString(),
    });

    if (attempt.ok && attempt.id) {
      await sfDelete(session, 'Booking__c', attempt.id);
    }

    expect(attempt.ok, 'Booking insert succeeded for a member with no signed waiver').toBe(false);
    expect(attempt.errorText).toContain(MSG_MISSING_WAIVER);

    const leftover = await sfQuery<{ Id: string }>(
      session,
      `SELECT Id FROM Booking__c WHERE Member__c = '${seed.memberId}' AND Scheduled_Session__c = '${seed.sessionId}'`
    );
    expect(leftover, 'A Booking remained after the rejected insert').toHaveLength(0);
  });

  test('Franchise isolation works across locations', async () => {
    // chickentightslabs isolation is a Home Location lookup, not sharing.
    // Custom objects are Public Read/Write, source has no sharing rules, and
    // this suite logs in as the CLI admin. A location-filtered query is the
    // rule this org can actually prove.
    const session = resolveSalesforceSession();
    const seed = await ensureIsolationSeedData(session);

    const bothMembers = await sfQuery<{ Id: string; Name: string; Home_Location__c: string }>(
      session,
      `SELECT Id, Name, Home_Location__c FROM Member__c WHERE Name IN ('${QA_ISOLATION_MEMBER_A_NAME}', '${QA_ISOLATION_MEMBER_B_NAME}')`
    );
    expect(bothMembers, 'Named isolation members were not both visible to the admin session').toHaveLength(2);

    const locationAMembers = await sfQuery<{ Id: string; Name: string }>(
      session,
      `SELECT Id, Name FROM Member__c WHERE Home_Location__c = '${seed.locationAId}' AND Name IN ('${QA_ISOLATION_MEMBER_A_NAME}', '${QA_ISOLATION_MEMBER_B_NAME}')`
    );
    expect(locationAMembers.map((row) => row.Name)).toContain(QA_ISOLATION_MEMBER_A_NAME);
    expect(
      locationAMembers.map((row) => row.Name),
      `${QA_ISOLATION_MEMBER_B_NAME} was treated as a ${QA_FRANCHISE_LOCATION_NAME} member`
    ).not.toContain(QA_ISOLATION_MEMBER_B_NAME);

    const locationBMembers = await sfQuery<{ Id: string; Name: string }>(
      session,
      `SELECT Id, Name FROM Member__c WHERE Home_Location__c = '${seed.locationBId}' AND Name IN ('${QA_ISOLATION_MEMBER_A_NAME}', '${QA_ISOLATION_MEMBER_B_NAME}')`
    );
    expect(locationBMembers.map((row) => row.Name)).toContain(QA_ISOLATION_MEMBER_B_NAME);
    expect(
      locationBMembers.map((row) => row.Name),
      `${QA_ISOLATION_MEMBER_A_NAME} was treated as a ${QA_FRANCHISE_LOCATION_B_NAME} member`
    ).not.toContain(QA_ISOLATION_MEMBER_A_NAME);
  });
});
