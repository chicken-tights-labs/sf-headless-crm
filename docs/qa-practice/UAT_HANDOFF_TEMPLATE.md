# UAT Handoff Package

Copy this onto the story issue when QA status is Ready for UAT.

```markdown
[QA] Ready for UAT

**Story:**
**Org alias:** chickentightslabs
**Lightning URL:**
**QA result:** Pass / Fail
**Playwright / CI evidence:**
**Known limitations:**

## Seed data (do not create your own)

| Record | Key fields |
| ------ | ---------- |
|        |            |

## UAT script

1.
2.
3.

## Expected results

| #   | Acceptance criterion | What you should see | Pass / Fail |
| --- | -------------------- | ------------------- | ----------- |
| AC1 |                      |                     | ☐           |

If something does not match, mark the AC Fail, write what you saw, and stop. Do not work around it.
```

Client response:

```markdown
[PO] UAT Approved
```

or

```markdown
[PO] UAT Rejected
Failed AC:
What I saw:
```

After `[PO] UAT Approved`, Brett merges and replies:

```markdown
[RE] Merged
**PR:**
**Merge commit:**
**Post-merge CD run:**
```

After `[PO] UAT Rejected`, the story returns to In QA. Brett does not merge.
