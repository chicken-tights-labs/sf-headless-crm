/**
 * US-F001 — Register a walk-in visitor as a lead on Gym Manager Home.
 *
 * Maps to: GitHub issue #102 and the Home form `epic04LeadRegistrationForm`
 * on Boxing Gym CRM Home.
 *
 * Phone must be 10 digits. `555-0100` fails `Valid_Phone_Format`.
 * Success copy is the LWC message: "Lead registered successfully! Lead ID: ..."
 *
 * Authentication: frontdoor session from ../global-setup.ts.
 * Field-value assertions use the REST API against the record the UI created.
 */
import { test, expect, type Page } from '@playwright/test';
import { resolveSalesforceSession, type SalesforceSession } from '../support/salesforceSession';
import { sfDelete, sfGetRecord, sfQuery } from '../support/restClient';
import { QA_FRANCHISE_LOCATION_NAME } from '../support/seedData';

const HOME_PATH = '/lightning/page/home';
const SUCCESS_PREFIX = 'Lead registered successfully';
const SUCCESS_LEAD_ID = /Lead ID:\s*([a-zA-Z0-9]{15,18})/;
const MISSING_LAST_NAME = 'Required fields are missing: [Last Name]';

const HAPPY_PATH = {
  firstName: 'John',
  lastName: 'Smith',
  phone: '5550100100',
  email: 'john.smith.e2e@example.com',
};

interface LeadFields {
  First_Name__c: string;
  Last_Name__c: string;
  Phone__c: string;
  Email__c: string;
  Lead_Status__c: string;
  Franchise_Location__c: string;
}

function walkInForm(page: Page) {
  // Home also hosts epic03TrainerNewMember, which has its own First Name field.
  return page.locator('c-epic04-lead-registration-form');
}

async function gotoGymManagerHome(page: Page): Promise<void> {
  await page.goto(HOME_PATH);
  await expect(walkInForm(page).getByText('Walk-In Lead Registration', { exact: true })).toBeVisible({
    timeout: 45000,
  });
}

async function selectFranchiseLocation(page: Page): Promise<void> {
  const form = walkInForm(page);
  await form.getByRole('combobox', { name: 'Franchise Location' }).click();
  await page.getByRole('option', { name: QA_FRANCHISE_LOCATION_NAME, exact: true }).click();
}

async function deleteLeadsByEmail(session: SalesforceSession, email: string): Promise<void> {
  const escaped = email.replace(/'/g, "\\'");
  const leftovers = await sfQuery<{ Id: string }>(
    session,
    `SELECT Id FROM Lead__c WHERE Email__c = '${escaped}'`
  );
  for (const lead of leftovers) {
    await sfDelete(session, 'Lead__c', lead.Id);
  }
}

test.describe('US-F001 — Register Walk-In Lead on Home', () => {
  test.describe.configure({ timeout: 90000 });

  // Windows `sf` lookups via cmd.exe can take tens of seconds. Reuse one
  // session so REST checks after a successful save are not racing the timeout.
  let session: SalesforceSession;
  test.beforeAll(() => {
    session = resolveSalesforceSession();
  });

  test('Successful walk-in registration creates a Lead__c from the Home form', async ({ page }) => {
    await deleteLeadsByEmail(session, HAPPY_PATH.email);
    await gotoGymManagerHome(page);

    const form = walkInForm(page);
    await form.getByLabel('First Name').fill(HAPPY_PATH.firstName);
    await form.getByLabel('Last Name').fill(HAPPY_PATH.lastName);
    await form.getByLabel('Phone').fill(HAPPY_PATH.phone);
    await form.getByLabel('Email').fill(HAPPY_PATH.email);
    await selectFranchiseLocation(page);
    await form.getByRole('button', { name: 'Register Walk-In', exact: true }).click();

    const success = form.getByText(SUCCESS_PREFIX);
    await expect(success).toBeVisible({ timeout: 20000 });
    const message = await success.innerText();
    const leadId = message.match(SUCCESS_LEAD_ID)?.[1];
    expect(leadId).toBeTruthy();

    const lead = await sfGetRecord<LeadFields>(session, 'Lead__c', leadId!, [
      'First_Name__c',
      'Last_Name__c',
      'Phone__c',
      'Email__c',
      'Lead_Status__c',
      'Franchise_Location__c',
    ]);

    expect(lead.First_Name__c).toBe(HAPPY_PATH.firstName);
    expect(lead.Last_Name__c).toBe(HAPPY_PATH.lastName);
    expect(lead.Phone__c).toBe(HAPPY_PATH.phone);
    expect(lead.Email__c).toBe(HAPPY_PATH.email);
    expect(lead.Lead_Status__c).toBe('Walk-In');
    expect(lead.Franchise_Location__c).toBeTruthy();

    await sfDelete(session, 'Lead__c', leadId!);
  });

  test('Missing last name is blocked and shows the Salesforce error', async ({ page }) => {
    const marker = `MissingLast102-${Date.now()}`;
    await gotoGymManagerHome(page);

    const form = walkInForm(page);
    await form.getByLabel('First Name').fill(marker);
    await form.getByLabel('Phone').fill(HAPPY_PATH.phone);
    await form.getByLabel('Email').fill(`missing.last.${Date.now()}@example.com`);
    await selectFranchiseLocation(page);
    await form.getByRole('button', { name: 'Register Walk-In', exact: true }).click();

    await expect(form.getByText(MISSING_LAST_NAME)).toBeVisible({ timeout: 20000 });
    await expect(form.getByText(SUCCESS_PREFIX)).toHaveCount(0);

    const created = await sfQuery<{ Id: string }>(
      session,
      `SELECT Id FROM Lead__c WHERE First_Name__c = '${marker}'`
    );
    expect(created).toHaveLength(0);
  });
});
