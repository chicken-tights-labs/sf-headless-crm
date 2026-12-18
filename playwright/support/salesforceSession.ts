/**
 * Resolves a usable Salesforce session (access token + instance URL) from the
 * Salesforce CLI's already-authenticated org — never from a username/password.
 *
 * - Locally, the board user runs `sf org login web --alias partner-dev --set-default`
 *   once in Cursor; this just reads that session back out.
 * - In CI, the workflow runs `sf org login sfdx-url -f auth.txt -a ci-org -s` using the
 *   `SFDX_AUTH_URL` secret, then sets SF_TARGET_ORG=ci-org before `npm run test:e2e`.
 *
 * Access tokens are read with `sf org auth show-access-token`. As of CLI 2.156.8,
 * `sf org display` always redacts secrets, even if SF_TEMP_SHOW_SECRETS is set.
 * A redacted placeholder used as a Bearer token fails with INVALID_AUTH_HEADER.
 *
 * Either way, no Salesforce password or security token ever reaches this suite.
 */
import { execFileSync } from 'node:child_process';

export interface SalesforceSession {
  accessToken: string;
  instanceUrl: string;
  username: string;
}

interface CliJson {
  status?: number;
  result?: Record<string, unknown>;
}

function targetOrgArgs(): string[] {
  const targetOrg = process.env.SF_TARGET_ORG;
  return targetOrg ? ['--target-org', targetOrg] : [];
}

function parseCliJson(raw: string, commandLabel: string): CliJson {
  // The `sf` CLI writes ANSI colour codes when it thinks it is talking to a TTY,
  // and inside Playwright workers it does. Those escapes are interleaved BETWEEN
  // JSON tokens, so the output is not valid JSON. Strip the escapes first, then
  // slice from the first '{'. Do not include raw stdout in errors: token
  // commands can print secrets.
  const stripped = raw.replace(/\u001b\[[0-9;]*m/g, '');
  const jsonStart = stripped.indexOf('{');
  if (jsonStart === -1) {
    throw new Error(`${commandLabel} produced no JSON output.`);
  }
  return JSON.parse(stripped.slice(jsonStart)) as CliJson;
}

function runSfCli(args: string[]): string {
  // Node cannot execFile the Windows npm shims (`sf`, `sf.cmd`). `sf.cmd`
  // fails with EINVAL. Start the CLI through cmd.exe on win32 only.
  // Ubuntu CI still execs the real `sf` binary.
  if (process.platform === 'win32') {
    return execFileSync('cmd.exe', ['/d', '/s', '/c', 'sf', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }
  return execFileSync('sf', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function runSfJson(args: string[], commandLabel: string): CliJson {
  const targetOrg = process.env.SF_TARGET_ORG ?? 'default org';
  let raw: string;
  try {
    raw = runSfCli(args);
  } catch (err) {
    const detail = (err as Error).message;
    const cliMissing = /ENOENT|EINVAL|not recognized|not found/i.test(detail);
    if (cliMissing) {
      throw new Error(
        `Could not start the Salesforce CLI for ${targetOrg}. ` +
          'Install the Salesforce CLI and make sure `sf` is on PATH. ' +
          'On Windows, Playwright starts the CLI with `cmd.exe /c sf`.\n' +
          detail
      );
    }
    throw new Error(
      `Could not resolve a Salesforce session via the "sf" CLI (${targetOrg}). ` +
        'Authenticate the target org with the Salesforce CLI first. ' +
        'In CI: authenticate with SFDX_AUTH_URL and set SF_TARGET_ORG before running tests.\n' +
        detail
    );
  }
  return parseCliJson(raw, commandLabel);
}

function looksRedacted(value: string): boolean {
  return /redacted|show-access-token|show-sfdx-auth-url/i.test(value);
}

export function resolveSalesforceSession(): SalesforceSession {
  const targetOrg = process.env.SF_TARGET_ORG ?? 'the default org';
  const orgArgs = targetOrgArgs();

  const display = runSfJson(['org', 'display', '--json', ...orgArgs], '"sf org display"');
  const displayResult = display.result;
  const instanceUrl = typeof displayResult?.instanceUrl === 'string' ? displayResult.instanceUrl : '';
  const username = typeof displayResult?.username === 'string' ? displayResult.username : '';

  if (display.status !== 0 || !instanceUrl || !username) {
    throw new Error(
      `"sf org display" did not return an instance URL and username for ${targetOrg}. ` +
        'Is the org authenticated and not expired?'
    );
  }

  const tokenPayload = runSfJson(
    ['org', 'auth', 'show-access-token', '--json', ...orgArgs],
    '"sf org auth show-access-token"'
  );
  const accessToken =
    typeof tokenPayload.result?.accessToken === 'string' ? tokenPayload.result.accessToken : '';

  if (tokenPayload.status !== 0 || !accessToken || looksRedacted(accessToken)) {
    throw new Error(
      `"sf org auth show-access-token" did not return a usable access token for ${targetOrg}. ` +
        'Is the org authenticated and not expired?'
    );
  }

  return {
    accessToken,
    instanceUrl,
    username,
  };
}
