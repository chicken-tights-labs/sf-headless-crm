import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyFiles } from './classify-lane.mjs';

test('docs-only paths use the docs lane', () => {
  assert.equal(
    classifyFiles([
      'docs/qa-story-review.md',
      'docs/WORKFLOW.md',
      '.github/pull_request_template.md',
      '.github/ISSUE_TEMPLATE/story.md',
      '.cursor/rules/pr-manual-test-handoff.mdc',
      'README.md',
    ]),
    'docs',
  );
});

test('playwright-only paths use the automation lane', () => {
  assert.equal(classifyFiles(['playwright/tests/salesforce-smoke.spec.ts']), 'automation');
});

test('playwright plus docs still use the automation lane', () => {
  assert.equal(
    classifyFiles(['playwright/support/lightning.ts', 'docs/qa-practice/PLAYBOOK.md']),
    'automation',
  );
});

test('force-app changes use the salesforce lane', () => {
  assert.equal(
    classifyFiles(['force-app/main/default/lwc/epic04LeadRegistrationForm/epic04LeadRegistrationForm.js']),
    'salesforce',
  );
});

test('mixed docs and force-app changes use the salesforce lane', () => {
  assert.equal(
    classifyFiles(['docs/qa-story-review.md', 'force-app/main/default/classes/EPIC04_LeadRegistration_Controller.cls']),
    'salesforce',
  );
});

test('workflow, package, and classifier changes use the salesforce lane', () => {
  assert.equal(classifyFiles(['.github/workflows/ci.yml']), 'salesforce');
  assert.equal(classifyFiles(['package.json']), 'salesforce');
  assert.equal(classifyFiles(['scripts/ci/classify-lane.mjs']), 'salesforce');
  assert.equal(classifyFiles(['sfdx-project.json']), 'salesforce');
});

test('empty or unknown diffs fail closed to salesforce', () => {
  assert.equal(classifyFiles([]), 'salesforce');
  assert.equal(classifyFiles(['']), 'salesforce');
});

test('windows separators still classify docs paths', () => {
  assert.equal(classifyFiles(['docs\\WORKFLOW.md']), 'docs');
});
