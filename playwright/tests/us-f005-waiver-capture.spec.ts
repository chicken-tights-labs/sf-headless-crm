/**
 * QA Practice #105 — Capture a digital waiver on a named member.
 *
 * Maps to GitHub issue #105. Staff path: Member record → Capture Waiver →
 * epic04CaptureDigitalWaiver. Signature is drawn on the existing canvas pad.
 * No LWC test hook.
 *
 * Save without a stroke shows: "Ask the visitor to sign on the pad."
 * Successful save message: "Waiver captured. Status is Signed."
 *
 * Authentication: frontdoor session from ../global-setup.ts.
 * Field-value assertions use the REST API against records the UI created.
 */
import { test, expect, type Page } from '@playwright/test';
import { resolveSalesforceSession, type SalesforceSession } from '../support/salesforceSession';
import { sfGetRecord, sfQuery } from '../support/restClient';
import {
  ensureWaiverCaptureSeedData,
  QA_MEMBER_EMAIL,
  QA_MEMBER_FIRST_NAME,
  QA_MEMBER_LAST_NAME,
  QA_MEMBER_NAME,
  resetMemberWaivers,
} from '../support/seedData';

const DRAW_REQUIRED = 'Ask the visitor to sign on the pad.';
const SAVE_OK = 'Waiver captured. Status is Signed.';
const SIGNER_NAME = `${QA_MEMBER_FIRST_NAME} ${QA_MEMBER_LAST_NAME}`;

interface MemberFields {
  Waiver_Needed__c: boolean;
  Waiver_Signed__c: string | null;
}

interface WaiverFields {
  Id: string;
  Status__c: string;
  Member__c: string;
  Signer_Email__c: string;
}

async function gotoMemberRecord(page: Page, memberId: string): Promise<void> {
  await page.goto(`/lightning/r/Member__c/${memberId}/view`);
  await expect(page.getByText(QA_MEMBER_NAME).first()).toBeVisible({ timeout: 45000 });
}

async function openCaptureWaiver(page: Page, memberId: string): Promise<void> {
  const button = page.getByRole('button', { name: 'Capture Waiver', exact: true });
  const menuItem = page.getByRole('menuitem', { name: 'Capture Waiver', exact: true });

  if (await button.isVisible().catch(() => false)) {
    await button.click();
  } else {
    const more = page.getByRole('button', { name: 'Show more actions', exact: true });
    if (await more.isVisible().catch(() => false)) {
      await more.click();
    }
    if (await menuItem.isVisible().catch(() => false)) {
      await menuItem.click();
    } else {
      // Same LWC screen action, used when the highlights panel has not exposed the button yet.
      await page.goto(
        `/lightning/action/quick/Member__c.Capture_Waiver?objectApiName=Member__c&context=RECORD_DETAIL&recordId=${memberId}`
      );
    }
  }

  await expect(page.getByRole('button', { name: 'Save signed waiver', exact: true })).toBeVisible({
    timeout: 30000,
  });
}

async function fillSignerFields(page: Page): Promise<void> {
  await page.getByLabel('Signer name').fill(SIGNER_NAME);
  await page.getByLabel('Signer email').fill(QA_MEMBER_EMAIL);
}

async function drawSignature(page: Page): Promise<void> {
  const pad = page.locator('canvas[data-id="signature-pad"]');
  await expect(pad).toBeVisible({ timeout: 15000 });
  const box = await pad.boundingBox();
  if (!box) {
    throw new Error('Signature pad has no bounding box.');
  }

  const startX = box.x + box.width * 0.2;
  const startY = box.y + box.height * 0.4;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + box.width * 0.35, startY + box.height * 0.2, { steps: 12 });
  await page.mouse.move(startX + box.width * 0.55, startY - box.height * 0.1, { steps: 12 });
  await page.mouse.up();
}

async function signedWaiversForMember(
  session: SalesforceSession,
  memberId: string
): Promise<WaiverFields[]> {
  return sfQuery<WaiverFields>(
    session,
    `SELECT Id, Status__c, Member__c, Signer_Email__c FROM Waiver_Record__c WHERE Member__c = '${memberId}' AND Status__c = 'Signed'`
  );
}

test.describe('QA #105 — Capture digital waiver', () => {
  test.describe.configure({ timeout: 120000 });

  let session: SalesforceSession;
  let memberId: string;

  test.beforeAll(async () => {
    session = resolveSalesforceSession();
    const seeded = await ensureWaiverCaptureSeedData(session);
    memberId = seeded.memberId;
  });

  test.afterAll(async () => {
    if (session && memberId) {
      await resetMemberWaivers(session, memberId);
    }
  });

  test('Save without a signature is blocked and creates no Signed waiver', async ({ page }) => {
    await resetMemberWaivers(session, memberId);
    await gotoMemberRecord(page, memberId);
    await openCaptureWaiver(page, memberId);
    await fillSignerFields(page);

    await page.getByRole('button', { name: 'Save signed waiver', exact: true }).click();

    await expect(page.getByText(DRAW_REQUIRED, { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(SAVE_OK, { exact: true })).toHaveCount(0);

    const signed = await signedWaiversForMember(session, memberId);
    expect(signed).toHaveLength(0);
  });

  test('Signed waiver is stored and member Waiver Needed is cleared', async ({ page }) => {
    await resetMemberWaivers(session, memberId);
    await gotoMemberRecord(page, memberId);
    await openCaptureWaiver(page, memberId);
    await fillSignerFields(page);
    await drawSignature(page);

    await page.getByRole('button', { name: 'Save signed waiver', exact: true }).click();
    await expect(page.getByText(SAVE_OK).first()).toBeVisible({ timeout: 20000 });

    const signed = await signedWaiversForMember(session, memberId);
    expect(signed).toHaveLength(1);
    expect(signed[0].Status__c).toBe('Signed');
    expect(signed[0].Member__c).toBe(memberId);
    expect(signed[0].Signer_Email__c).toBe(QA_MEMBER_EMAIL);

    const member = await sfGetRecord<MemberFields>(session, 'Member__c', memberId, [
      'Waiver_Needed__c',
      'Waiver_Signed__c',
    ]);
    expect(member.Waiver_Needed__c).toBe(false);
    expect(member.Waiver_Signed__c).toBe(signed[0].Id);
  });
});
