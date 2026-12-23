---
name: tdd
description: The required way to build or fix behaviour in this repo - one agent writes failing tests, then a separate agent implements. Use for every feature, behaviour change and bug fix, before writing any code.
---

# Tests by one agent, code by another

You write the brief and judge the results. `test-writer` writes the tests and `implementer` writes the code. Neither sees the other's reasoning, so the tests check the behaviour rather than one agent's idea of the code.

Skip this and make the change yourself when no behaviour changes: copy, styling, config, docs, or a refactor that existing tests already cover.

## 1. Write the brief

Agree the plan first where `AGENTS.md` asks for it. For a new or redesigned screen, settle the design too. Then write one brief for both agents:

- **Behaviour**: what a user or caller sees, with each edge case and error. For a bug, the symptom and the correct result, not your suspected fix.
- **Interface**: file paths, exported names, procedure input and output, and the roles and accessible names of any UI.
- **Skills**: which of `api-changes`, `db-changes` and `env-vars` to read.
- **Out of scope**: what to leave alone.

Keep your implementation ideas out of it. Use one brief for a whole slice of behaviour, because each new agent has to read the code again.

## 2. Start `test-writer`

Give it the brief and wait. Then check that the tests cover every point and fail for the right reason. Send corrections to the same agent with `SendMessage`.

## 3. Start `implementer`

Give it the same brief and the paths of the test files. Leave out the test-writer's report.

If it says a test is wrong, judge that against the brief:

- The test is wrong: send it back to `test-writer`, then resume `implementer`.
- The code is wrong: tell `implementer` why.

Never settle it by editing the tests or the code yourself.

## 4. Finish

Run the finishing commands and give the hand-off in `AGENTS.md`.

Don't change files while an agent is running. The guard (`.claude/hooks/tdd-guard.sh`) compares files from when the agent starts to when it stops, so your edit would be blamed on it.
