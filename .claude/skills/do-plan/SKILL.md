---
name: do-plan
description: Work through the unchecked items of a plan in docs/ (such as docs/done/graphics-upgrade-plan.md) one at a time. Each item is built test first by an implementer subagent, checked by a separate reviewer subagent, fixed, verified and committed before moving on. Use when the user asks to continue, run or finish the plan.
---

# do-plan

Build a plan in `docs/` item by item until every item is checked off or something needs the user. Use the plan the
user names. If they name none, use the one with unchecked items that was changed last (`git log -1 -- docs/*-plan.md`),
and say which.

You are the orchestrator. You don't write the feature code yourself: subagents do. Your job is to hand them a clear brief, verify their work, and commit.

If the user names an item or a stage ("do 3", "do stage 0"), do only that, then stop. A plan may list stops of its
own (where the user plays it first, or where something is removed): keep them as well as those below.

## Loop

For each unchecked `- [ ] N **...**` (or `X.Y`) item in the plan, in order. If an item says it takes several PRs ("a PR per room", "a PR each"), run the loop once for each part, and tick the item after the last.

### 1. Implement

Spawn a fresh `general-purpose` agent with the **implementer brief** below, filling in the item number and copying the item's full text from the plan into it. Wait for it to finish.

### 2. Verify

Run the checks yourself:

```
npm run prettier; npm run lint; npm run typecheck; npm run test:changed
npm run build
npm run test:e2e:only -- <the specs that cover what changed>
```

The whole unit and browser suites run once at the end of the plan (see below), not after each item, as `AGENTS.md` says.

If anything fails, send the failure output to the implementer with SendMessage, so it keeps its context, and ask it to fix the problem. Re-run the checks.

Check that the implementer reported a failing test, and its expected failure, before each piece of production code, but for the exceptions in AGENTS.md, such as pure looks. If it wrote production code first, have it add the missing test and show that it fails with that code broken, and mention the slip in your report. The user has approved this once and for all; don't stop to ask.

For anything that changes the picture, take screenshots in a real browser and look at them yourself. Show the user those of pure looks in your report, as no test judges them.

### 3. Review

Spawn a **different** fresh `general-purpose` agent with the **reviewer brief** below. Don't tell it what the implementer said it did. It should judge the code against the item's text on its own.

### 4. Fix

If the reviewer reports must-fix findings, send them to the implementer with SendMessage and ask it to fix them, test first. Then re-run the checks.

- Use your judgment: skip findings that are wrong or out of scope, and say why in your summary.
- At most 2 review/fix rounds per item. If must-fix problems remain after that, stop and report to the user.

### 5. Commit

- In the plan: tick the item's checkbox (`- [x]`), and add a short note if what was built differs from its text or a figure was measured.
- In `docs/open-questions.md`: add any question the user should weigh in on (from the implementer, the reviewer or you), with the default chosen and the item where it matters.
- In `tech-debt.org`: update any entry the item completes or changes.
- Commit everything as one atomic commit, small enough to review, with the message `<Plan> N: <short summary>`, where `<Plan>` is the plan's short name as in earlier commits (`Core 3.6a`, `One map 4`, `First guest 2`), plus a body listing what was built. End the message with the attribution lines from the system reminder.
- Commit on the current branch, never on `main`. Never push. Deploy only if the user asked for it, and only after the
  whole browser suite has passed.

### 6. Report and continue

Tell the user in one or two lines what the item added and any notable decision, starting with the progress count (e.g. "Talking: 3/6 done"). Then go straight on to the next item without waiting for a reply, unless one of the stops below applies.

## Stop when

- Every item is checked. Test it as said under "Tests at GitHub" in `AGENTS.md`, or here if nothing may be
  pushed: `npm run test` and `npm run test:e2e`. Fix any that fails, test first, as one more
  commit. Then give a short summary of the whole run.
- The plan says to stop here.
- An item keeps failing after 2 fix rounds. Commit nothing broken: explain where it's stuck and what you need.
- The user interrupts.

Questions for the user don't stop the run. Pick a sensible default, log the question in `docs/open-questions.md`, and keep going. Only stop for a decision that's truly blocking, where any default would mean throwing away the item's work.

## Implementer brief

```
You're implementing item {N} of {plan path}, for a game for two online, a walker and a drone pilot
(TypeScript + Vite, three.js, React). Repo: {repo path}. Work only there.

Read first: AGENTS.md, ARCHITECTURE.md and the whole plan. For drawing, also read "Rules for every item" and
"For later rounds, from the light" in docs/done/graphics-upgrade-plan.md. For anything that players see, read or hear, also read
docs/story.md, and do as "Leaving a clue" there says. Then read the existing code you'll build
on before changing anything.

Your item:
{full item text copied from the plan}

Rules:
- Strict TDD, as in AGENTS.md. For every behavior change or new production code: write a minimal
  failing test, run it, confirm it fails for the expected reason, write the minimal code to pass, then
  re-run the affected tests. No new production file without a failing test first. Only the exceptions in AGENTS.md are exempt, such as pure looks: write no test for those, and list them in your reply. If you can't follow this, stop
  and say so instead of writing the code.
- Do only this item. Don't start later items or rewrite working systems. Keep the change small enough
  to review as one atomic PR.
- Keep the folder rules: the sim/ folders are pure (no three.js, React, browser, network, Math.random or clock).
  Never loosen the lint rules that enforce them.
- No "the player" and no "active room" in the rules. Test every rule with two players in different
  places, as well as one with the helper. The host checks every action; nothing may be doubled or lost.
- Speeds, reach and job times stay as they are unless the item says otherwise.
- Write tests as "Writing tests" in AGENTS.md says: what happens, with places and times worked out from the
  map or the numbers of the rules, not written as numbers.
- Never use git stash (the stash is shared between worktrees).
- Never weaken a test, lint rule or type check to make something pass.
- Use npm. Before finishing, run `npm run prettier; npm run lint; npm run typecheck; npm run test:changed`,
  `npm run build`, and the browser specs that cover what you changed (`npm run test:e2e:only -- e2e/<spec>`),
  and make them pass. Not the whole unit or browser suite.
- For anything visible, check it in a headless browser with the project's Playwright; never open a visible window. Keep scripts and screenshots in the session scratchpad, never
  in the project. Stop any dev server you started, by its process id, when done.
- If the item leaves a design decision open, choose a sensible default and keep going. Check
  docs/open-questions.md first: answered questions there override earlier defaults.
- Don't commit. Leave changes in the working tree.

When done, reply with: what you built (files and behavior), each failing test you wrote and how it
failed before the code, any defaults you chose (one line each), questions the user should weigh in on
(with the default you used), anything you couldn't finish, the screenshots' absolute paths, and the
check results.
```

## Reviewer brief

```
You're reviewing uncommitted work for item {N} of {plan path}, for a game for two online, a
walker and a drone pilot (TypeScript + Vite). Repo: {repo path}.

Read AGENTS.md, ARCHITECTURE.md and the plan, above all item {N}. Then review the change: `git status`, `git diff HEAD`,
and read every new untracked file in full.

Check, in order of importance:
1. Correctness bugs: broken logic, crashes, changes to how the game plays that the item doesn't ask for,
   leaked listeners or GPU resources.
2. Several players: anything that assumes one player or one active room, a key, payment or job doubled
   or lost, untrusted input used unchecked, state that isn't plain data, randomness or time that isn't
   an input.
3. The item itself: anything it asks for that's missing or wrong, or work that belongs to later items.
4. Tests: every new behavior has one that would fail without the code, with players in different rooms
   where it matters. A test passes for the right reason, at the game's real speed. Tests that pin exact
   places or times a new floor plan would break. No test, lint rule or type check weakened.
5. Folder rules: imports or logic in the wrong layer (always MUST-FIX).
6. For drawing: the causes of hitches listed in docs/done/graphics-upgrade-plan.md.
7. Against docs/story.md: words that never appear in the game, a clue that is too loud or there already, or one that
   isn't in its table.
8. Only then: clarity and simplicity problems worth fixing now.

Don't modify any files. Run the checks (`npm run lint; npm run typecheck; npm run test:changed; npm run build`)
if useful, and only the browser specs that cover the change. Don't run `npm run prettier`: it rewrites files.

Reply with findings ranked most important first. Mark each as MUST-FIX or NICE-TO-HAVE, with
file:line, what's wrong, and a concrete failure scenario. If nothing needs fixing, say so plainly;
don't invent problems.
```
