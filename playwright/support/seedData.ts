/**
 * Deterministic, reproducible test data for the E2E suite.
 *
 * Every record here is created (idempotently — query first, insert only if missing)
 * under an obviously-fake name so a reviewer always sees the same starting state,
 * and so nobody mistakes it for a real franchise or customer record.
 */
import type { SalesforceSession } from './salesforceSession';
import { sfCreate, sfQuery, sfQueryOne, sfUpdate, sfDelete } from './restClient';

export const QA_FRANCHISE_OWNER_NAME = 'Chicken Tights QA Owner (E2E)';
export const QA_FRANCHISE_LOCATION_NAME = 'Chicken Tights — QA Gym (E2E)';
export const QA_MEMBER_NAME = 'Chicken Tights QA Member (E2E)';
export const QA_MEMBER_FIRST_NAME = 'Quinn';
export const QA_MEMBER_LAST_NAME = 'WaiverE2E';
export const QA_MEMBER_EMAIL = 'qa-member-e2e@chickentightslabs.invalid';

interface SeededRecords {
  franchiseOwnerId: string;
  franchiseLocationId: string;
}

async function findOrCreate(
  session: SalesforceSession,
  sobject: string,
  whereClause: string,
  createFields: Record<string, unknown>
): Promise<string> {
  const existing = await sfQueryOne<{ Id: string }>(session, `SELECT Id FROM ${sobject} WHERE ${whereClause} LIMIT 1`);
  if (existing) return existing.Id;
  return sfCreate(session, sobject, createFields);
}

/**
 * Ensures the QA Franchise Owner + Franchise Location used by the Lead
 * Registration spec exist, and returns their ids.
 */
export async function ensureLeadRegistrationSeedData(session: SalesforceSession): Promise<SeededRecords> {
  const franchiseOwnerId = await findOrCreate(
    session,
    'Franchise_Owner__c',
    `Name = '${QA_FRANCHISE_OWNER_NAME}'`,
    {
      Name: QA_FRANCHISE_OWNER_NAME,
      Contact_First_Name__c: 'Quinn',
      Contact_Last_Name__c: 'QA',
      Legal_Name__c: `${QA_FRANCHISE_OWNER_NAME} Legal`,
      Email__c: 'qa-owner-e2e@chickentightslabs.invalid',
    }
  );

  const franchiseLocationId = await findOrCreate(
    session,
    'Franchise_Location__c',
    `Name = '${QA_FRANCHISE_LOCATION_NAME}'`,
    {
      Name: QA_FRANCHISE_LOCATION_NAME,
      Status__c: 'Active',
      Franchise_Owner__c: franchiseOwnerId,
    }
  );

  return { franchiseOwnerId, franchiseLocationId };
}

export interface WaiverCaptureSeed {
  franchiseLocationId: string;
  memberId: string;
}

/**
 * Named QA member used by the waiver-capture spec. Resets prior signed
 * waivers so each run starts with no current signed waiver.
 */
export async function ensureWaiverCaptureSeedData(
  session: SalesforceSession
): Promise<WaiverCaptureSeed> {
  const { franchiseLocationId } = await ensureLeadRegistrationSeedData(session);

  const memberFields = {
    Name: QA_MEMBER_NAME,
    First_Name__c: QA_MEMBER_FIRST_NAME,
    Last_Name__c: QA_MEMBER_LAST_NAME,
    Email__c: QA_MEMBER_EMAIL,
    Home_Location__c: franchiseLocationId,
    Status__c: 'Active',
    Waiver_Needed__c: true,
  };

  const existing = await sfQueryOne<{ Id: string }>(
    session,
    `SELECT Id FROM Member__c WHERE Name = '${QA_MEMBER_NAME}' LIMIT 1`
  );
  const memberId = existing
    ? existing.Id
    : await sfCreate(session, 'Member__c', memberFields);

  if (existing) {
    await sfUpdate(session, 'Member__c', memberId, memberFields);
  }

  await resetMemberWaivers(session, memberId);
  return { franchiseLocationId, memberId };
}

/** Clear signed-waiver state so Capture Waiver can run again on the same member. */
export async function resetMemberWaivers(
  session: SalesforceSession,
  memberId: string
): Promise<void> {
  // Waiver_Signed__c uses Restrict, so clear the lookup before deleting waivers.
  await sfUpdate(session, 'Member__c', memberId, {
    Waiver_Needed__c: true,
    Waiver_Signed__c: null,
  });

  const waivers = await sfQuery<{ Id: string }>(
    session,
    `SELECT Id FROM Waiver_Record__c WHERE Member__c = '${memberId}'`
  );
  for (const waiver of waivers) {
    await sfDelete(session, 'Waiver_Record__c', waiver.Id);
  }
}
