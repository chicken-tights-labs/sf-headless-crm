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
export const QA_FRANCHISE_LOCATION_B_NAME = 'Chicken Tights — QA Gym B (E2E)';
export const QA_MEMBER_NAME = 'Chicken Tights QA Member (E2E)';
export const QA_MEMBER_FIRST_NAME = 'Quinn';
export const QA_MEMBER_LAST_NAME = 'WaiverE2E';
export const QA_MEMBER_EMAIL = 'qa-member-e2e@chickentightslabs.invalid';
export const QA_NO_WAIVER_MEMBER_NAME = 'Chicken Tights QA NoWaiver Member (E2E)';
export const QA_NO_WAIVER_MEMBER_FIRST_NAME = 'Noel';
export const QA_NO_WAIVER_MEMBER_LAST_NAME = 'NoWaiverE2E';
export const QA_NO_WAIVER_MEMBER_EMAIL = 'qa-nowaiver-e2e@chickentightslabs.invalid';
export const QA_WAIVER_BLOCK_SESSION_NAME = 'Chicken Tights QA Waiver-Block Session (E2E)';
export const QA_ISOLATION_MEMBER_A_NAME = 'Chicken Tights QA Isolation A (E2E)';
export const QA_ISOLATION_MEMBER_B_NAME = 'Chicken Tights QA Isolation B (E2E)';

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

export interface WaiverBlockSeed {
  franchiseLocationId: string;
  memberId: string;
  sessionId: string;
}

/**
 * Named Active member with no waiver, plus a Scheduled session with capacity.
 * Kept separate from the waiver-capture member so that spec can sign a waiver
 * without changing this booking-block fixture.
 */
export async function ensureWaiverBlockSeedData(
  session: SalesforceSession
): Promise<WaiverBlockSeed> {
  const { franchiseLocationId } = await ensureLeadRegistrationSeedData(session);

  const memberFields = {
    Name: QA_NO_WAIVER_MEMBER_NAME,
    First_Name__c: QA_NO_WAIVER_MEMBER_FIRST_NAME,
    Last_Name__c: QA_NO_WAIVER_MEMBER_LAST_NAME,
    Email__c: QA_NO_WAIVER_MEMBER_EMAIL,
    Home_Location__c: franchiseLocationId,
    Status__c: 'Active',
    Waiver_Needed__c: true,
    Waiver_Signed__c: null,
  };

  const existingMember = await sfQueryOne<{ Id: string }>(
    session,
    `SELECT Id FROM Member__c WHERE Name = '${QA_NO_WAIVER_MEMBER_NAME}' LIMIT 1`
  );
  const memberId = existingMember
    ? existingMember.Id
    : await sfCreate(session, 'Member__c', memberFields);
  if (existingMember) {
    await sfUpdate(session, 'Member__c', memberId, memberFields);
  }
  await resetMemberWaivers(session, memberId);

  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const sessionFields = {
    Name: QA_WAIVER_BLOCK_SESSION_NAME,
    Franchise_Location__c: franchiseLocationId,
    Max_Capacity__c: 12,
    Program_Type__c: 'Boxing Fundamentals',
    Session_Status__c: 'Scheduled',
    Start_Time__c: start.toISOString(),
    End_Time__c: end.toISOString(),
  };

  const existingSession = await sfQueryOne<{ Id: string; Max_Capacity__c: number }>(
    session,
    `SELECT Id, Max_Capacity__c FROM Scheduled_Session__c WHERE Name = '${QA_WAIVER_BLOCK_SESSION_NAME}' LIMIT 1`
  );
  const sessionId = existingSession
    ? existingSession.Id
    : await sfCreate(session, 'Scheduled_Session__c', sessionFields);
  if (existingSession) {
    await sfUpdate(session, 'Scheduled_Session__c', sessionId, sessionFields);
  }

  const leftoverBookings = await sfQuery<{ Id: string }>(
    session,
    `SELECT Id FROM Booking__c WHERE Member__c = '${memberId}' AND Scheduled_Session__c = '${sessionId}'`
  );
  for (const booking of leftoverBookings) {
    await sfDelete(session, 'Booking__c', booking.Id);
  }

  return { franchiseLocationId, memberId, sessionId };
}

export interface IsolationSeed {
  locationAId: string;
  locationBId: string;
  memberAId: string;
  memberBId: string;
}

/**
 * Two named QA locations and one member at each. Isolation in this org is a
 * Home Location lookup, not a sharing rule.
 */
export async function ensureIsolationSeedData(
  session: SalesforceSession
): Promise<IsolationSeed> {
  const { franchiseOwnerId, franchiseLocationId: locationAId } =
    await ensureLeadRegistrationSeedData(session);

  const locationBId = await findOrCreate(
    session,
    'Franchise_Location__c',
    `Name = '${QA_FRANCHISE_LOCATION_B_NAME}'`,
    {
      Name: QA_FRANCHISE_LOCATION_B_NAME,
      Status__c: 'Active',
      Franchise_Owner__c: franchiseOwnerId,
    }
  );

  const memberAId = await ensureNamedMember(session, {
    name: QA_ISOLATION_MEMBER_A_NAME,
    firstName: 'Ira',
    lastName: 'IsolationA',
    email: 'qa-isolation-a-e2e@chickentightslabs.invalid',
    locationId: locationAId,
  });
  const memberBId = await ensureNamedMember(session, {
    name: QA_ISOLATION_MEMBER_B_NAME,
    firstName: 'Ivy',
    lastName: 'IsolationB',
    email: 'qa-isolation-b-e2e@chickentightslabs.invalid',
    locationId: locationBId,
  });

  return { locationAId, locationBId, memberAId, memberBId };
}

async function ensureNamedMember(
  session: SalesforceSession,
  fields: {
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    locationId: string;
  }
): Promise<string> {
  const memberFields = {
    Name: fields.name,
    First_Name__c: fields.firstName,
    Last_Name__c: fields.lastName,
    Email__c: fields.email,
    Home_Location__c: fields.locationId,
    Status__c: 'Active',
  };
  const existing = await sfQueryOne<{ Id: string }>(
    session,
    `SELECT Id FROM Member__c WHERE Name = '${fields.name}' LIMIT 1`
  );
  if (!existing) {
    return sfCreate(session, 'Member__c', memberFields);
  }
  await sfUpdate(session, 'Member__c', existing.Id, memberFields);
  return existing.Id;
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
