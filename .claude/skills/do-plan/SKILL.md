---
name: do-plan
description: Work through the unchecked items in docs/multiplayer-core-plan.md one at a time. Each item is built test first by an implementer subagent, checked by a separate reviewer subagent, fixed, verified and committed before moving on. Use when the user asks to continue, run or finish the plan.
---

# do-plan

Build `docs/multiplayer-core-plan.md` item by item until every item is checked off or something needs the user.

You are the orchestrator. You don't write the feature code yourself: subagents do. Your job is to hand them a clear brief, verify their work, and commit.

If the user names an item or a stage ("do 0.1", "do stage 0"), do only that, then stop.

## Loop

For each unchecked `- [ ] X.Y **...**` item in `docs/multiplayer-core-plan.md`, in order. If an item says it takes several PRs ("a PR per room", "a PR each"), run the loop once for each part, and tick the item after the last.

### 1. Implement

Spawn a fresh `general-purpose` agent with the **implementer brief** below, filling in the item number and copying the item's full text from the plan into it. Wait for it to finish.

### 2. Verify

Run the checks yourself:

```
npm run prettier; npm run lint; npm run test
npm run build
npm run test:e2e
```

Once item 0.2 is done, also run `npm run typecheck`.

If anything fails, send the failure output to the implementer with SendMessage, so it keeps its context, and ask it to fix the problem. Re-run the checks.

Check that the implementer reported a failing test, and its expected failure, before each piece of production code. If it wrote production code first, stop and ask the user, as `AGENTS.md` requires.

For anything that changes the picture, take screenshots in a real browser and look at them yourself.

### 3. Review

Spawn a **different** fresh `general-purpose` agent with the **reviewer brief** below. Don't tell it what the implementer said it did. It should judge the code against the item's text on its own.

### 4. Fix

If the reviewer reports must-fix findings, send them to the implementer with SendMessage and ask it to fix them, test first. Then re-run the checks.

- Use your judgment: skip findings that are wrong or out of scope, and say why in your summary.
- At most 2 review/fix rounds per item. If must-fix problems remain after that, stop and report to the user.

### 5. Commit

- In `docs/multiplayer-core-plan.md`: tick the item's checkbox (`- [x]`), and add a short note if what was built differs from its text or a figure was measured.
- In `docs/open-questions.md`: add any question the user should weigh in on (from the implementer, the reviewer or you), with the default chosen and the item where it matters.
- In `tech-debt.org`: update any entry the item completes or changes.
- Commit everything as one atomic commit, small enough to review, with the message `Core X.Y: <short summary>`, plus a body listing what was built. End the message with the attribution lines from the system reminder.
- Commit on the current branch, never on `main`. Never push or deploy.

### 6. Report and continue

Tell the user in one or two lines what the item added and any notable decision, starting with the progress count (e.g. "Stage 1: 3/11 done"). Then go straight on to the next item without waiting for a reply, unless one of the stops below applies.

## Stop when

- Every item is checked. Give a short summary of the whole run.
- Item 2.5 is committed. The user plays with two tabs before anything goes online.
- Item 3.7 is committed. The user plays with a friend on another network.
- Item 5.1 is next: it deletes the old game, so ask first.
- An item keeps failing after 2 fix rounds. Commit nothing broken: explain where it's stuck and what you need.
- The user interrupts.

Questions for the user don't stop the run. Pick a sensible default, log the question in `docs/open-questions.md`, and keep going. Only stop for a decision that's truly blocking, where any default would mean throwing away the item's work.

## Implementer brief

```
You're implementing item {X.Y} of the multiplayer core plan for an inn management game (TypeScript +
Vite, packaged with Electron). Its rules are being rebuilt for online co-op, on the structure of a
sister game, Hue And Me, with three.js and React replacing bitECS and PixiJS.
Repo: {repo path}. Work only there.

Read first: AGENTS.md and docs/multiplayer-core-plan.md (especially "Choices made", "How it works" and
"Rules for every item"). For drawing, also read docs/graphics-upgrade-plan.md. Then read the existing
code you'll build on, and how the old game behaves, before changing anything.

Your item:
{full item text copied from docs/multiplayer-core-plan.md}

Rules:
- Strict TDD, as in AGENTS.md. For every behavior change or new production code: write a minimal
  failing test, run it, confirm it fails for the expected reason, write the minimal code to pass, then
  re-run the full suite. No new production file without a failing test first. This includes code copied
  from Hue And Me. Only
  config or script changes that don't alter the running app are exempt. If you can't follow this, stop
  and say so instead of writing the code.
- Do only this item. Don't start later items or rewrite working systems. Keep the change small enough
  to review as one atomic PR.
- Keep the folder rules: src/sim is pure (no three.js, React, browser, network, Math.random or clock).
  Never loosen the lint rules that enforce them.
- No "the player" and no "active room" in the rules. Test every rule with two players in different
  rooms, as well as one alone. The host checks every action; nothing may be doubled or lost.
- Speeds, reach and job times match the old game unless the item says otherwise.
- The old game stays playable until item 5.1. Never use git stash (this is a shared worktree).
- Where Hue And Me already solves it, copy and adapt its code from
  /Users/jacobodonnell/programming/hue-and-me/main, without its paint-store parts. That repo is read-only for you: never
  change anything in it.
- Never weaken a test, lint rule or type check to make something pass.
- Use npm. Before finishing, run `npm run prettier; npm run lint; npm run test`, `npm run build` and
  `npm run test:e2e` (and `npm run typecheck` if it exists), and make them pass.
- For anything visible, check it in a real browser with the project's Playwright. Keep scripts and screenshots in the session scratchpad, never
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
You're reviewing uncommitted work for item {X.Y} of the multiplayer core plan for an inn management
game (TypeScript + Vite), whose rules are being rebuilt for online co-op. Repo: {repo path}.

Read AGENTS.md and docs/multiplayer-core-plan.md ("Choices made", "How it works", "Rules for every
item" and item {X.Y}). Then review the change: `git status`, `git diff HEAD`,
and read every new untracked file in full.

Check, in order of importance:
1. Correctness bugs: broken logic, crashes, differences from the old game that the item doesn't ask for,
   leaked listeners or GPU resources.
2. Several players: anything that assumes one player or one active room, a key, payment or job doubled
   or lost, untrusted input used unchecked, state that isn't plain data, randomness or time that isn't
   an input.
3. The item itself: anything it asks for that's missing or wrong, or work that belongs to later items.
4. Tests: every new behavior has one that would fail without the code, with players in different rooms
   where it matters. A test passes for the right reason, at the game's real speed. No test, lint rule
   or type check weakened.
5. Folder rules: imports or logic in the wrong layer (always MUST-FIX).
6. For drawing: the causes of hitches listed in docs/graphics-upgrade-plan.md.
7. Only then: clarity and simplicity problems worth fixing now.

Don't modify any files. Run the checks (`npm run lint; npm run test; npm run build; npm run test:e2e`)
if useful. Don't run `npm run prettier`: it rewrites files.

Reply with findings ranked most important first. Mark each as MUST-FIX or NICE-TO-HAVE, with
file:line, what's wrong, and a concrete failure scenario. If nothing needs fixing, say so plainly;
don't invent problems.
```
