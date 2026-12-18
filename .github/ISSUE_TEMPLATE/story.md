---
name: Story
about: A user story with Gherkin acceptance criteria
title: "EPICxx-USxx: "
labels: ["platform:cursor"]
assignees: []
---

## Story

<!-- What story does this implement? e.g. "As a trainer, I want to track waiver expiration so that members can be flagged at check-in." -->

## Gherkin Acceptance Criteria

```gherkin
Feature: <feature name>
  As a <role>
  I want <goal>
  So that <benefit>

  @cursor
  Scenario: <scenario name>
    Given <context>
    When <action>
    Then <expected outcome>
```

## Out of Scope

<!-- What is explicitly NOT included in this story? -->

## How to Verify

<!-- Manual or automated check. For a human click-through, name the org alias, exact Lightning URL, and the buttons to press. See docs/qa-story-review.md. -->

## Docs to Update

<!-- Which doc(s) need updating: Obsidian CRM-Documentation, force-app README, etc. -->

## Open Questions

<!-- Anything blocking implementation -->

---

> **Note on auto-ticketing**: The auto-ticket creator scans `tasks/requirements.md` for `@cursor` scenarios — it does **not** read GitHub issues. To auto-generate a kanban ticket, write the Gherkin in `tasks/requirements.md` (the script now supports `@cursor` tags before `Scenario:`, matching this template's format). GitHub issues created from this template track work manually.
