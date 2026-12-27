/**
 * Minimal Salesforce REST client shared by seed-data setup and specs that need
 * to verify what a UI action actually persisted (rather than scraping Lightning's
 * detail-layout DOM field-by-field, which breaks on every page-layout tweak).
 */
import type { SalesforceSession } from './salesforceSession';

const API_VERSION = 'v58.0';

export async function sfRequest(
  session: SalesforceSession,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown
): Promise<any> {
  const res = await fetch(`${session.instanceUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Salesforce REST call failed (${method} ${path}): ${res.status} ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export async function sfQuery<T = any>(session: SalesforceSession, soql: string): Promise<T[]> {
  const result = await sfRequest(session, 'GET', `/services/data/${API_VERSION}/query?q=${encodeURIComponent(soql)}`);
  return (result.records ?? []) as T[];
}

export async function sfQueryOne<T = any>(
  session: SalesforceSession,
  soql: string
): Promise<T | null> {
  const records = await sfQuery<T>(session, soql);
  return records[0] ?? null;
}

export async function sfCreate(
  session: SalesforceSession,
  sobject: string,
  fields: Record<string, unknown>
): Promise<string> {
  const created = await sfRequest(session, 'POST', `/services/data/${API_VERSION}/sobjects/${sobject}`, fields);
  return created.id as string;
}

export interface SfCreateAttempt {
  ok: boolean;
  status: number;
  id?: string;
  errorText: string;
}

/**
 * POST a record and return the REST result instead of throwing.
 * Use this when the test expects Salesforce to reject the insert.
 */
export async function sfCreateAttempt(
  session: SalesforceSession,
  sobject: string,
  fields: Record<string, unknown>
): Promise<SfCreateAttempt> {
  const res = await fetch(`${session.instanceUrl}/services/data/${API_VERSION}/sobjects/${sobject}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(fields),
  });
  const text = await res.text();
  if (!res.ok) {
    return { ok: false, status: res.status, errorText: text };
  }
  let id: string | undefined;
  try {
    id = text ? (JSON.parse(text).id as string) : undefined;
  } catch {
    id = undefined;
  }
  return { ok: true, status: res.status, id, errorText: '' };
}

export async function sfGetRecord<T = any>(
  session: SalesforceSession,
  sobject: string,
  id: string,
  fields: string[]
): Promise<T> {
  return sfRequest(session, 'GET', `/services/data/${API_VERSION}/sobjects/${sobject}/${id}?fields=${fields.join(',')}`);
}

export async function sfUpdate(
  session: SalesforceSession,
  sobject: string,
  id: string,
  fields: Record<string, unknown>
): Promise<void> {
  await sfRequest(session, 'PATCH', `/services/data/${API_VERSION}/sobjects/${sobject}/${id}`, fields);
}

export async function sfDelete(
  session: SalesforceSession,
  sobject: string,
  id: string
): Promise<void> {
  await sfRequest(session, 'DELETE', `/services/data/${API_VERSION}/sobjects/${sobject}/${id}`);
}
