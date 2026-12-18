---
name: do-plan
description: Work through the unchecked items in docs/graphics-upgrade-plan.md one at a time. Each item is built test first by an implementer subagent, checked by a separate reviewer subagent, fixed, verified and committed before moving on. Use when the user asks to continue, run or finish the plan.
---

# do-plan

Build `docs/graphics-upgrade-plan.md` item by item until every item is checked off or something needs the user.

You are the orchestrator. You don't write the feature code yourself: subagents do. Your job is to hand them a clear brief, verify their work, and commit.

If the user names an item or a stage ("do 0.1", "do stage 0"), do only that, then stop.

## Loop

For each unchecked `- [ ] X.Y **...**` item in `docs/graphics-upgrade-plan.md`, in order. If an item says it takes several PRs ("a PR per room", "a PR each"), run the loop once for each part, and tick the item after the last.

### 1. Implement

Spawn a fresh `general-purpose` agent with the **implementer brief** below, filling in the item number and copying the item's full text from the plan into it. Wait for it to finish.

### 2. Verify

Run the checks yourself:

```
npm run prettier; npm run lint; npm run test
npm run build
npm run test:e2e
```

Once item 0.3 is done, also run `npm run typecheck`. Until item 0.1 is done, three tests in `e2e/key-rack.spec.ts` are known to fail; any other failure is new.

If anything fails, send the failure output to the implementer with SendMessage, so it keeps its context, and ask it to fix the problem. Re-run the checks.

Check that the implementer reported a failing test, and its expected failure, before each piece of production code. If it wrote production code first, stop and ask the user, as `AGENTS.md` requires.

For anything that changes the picture, take the screenshots the plan's "Done means" asks for and look at them yourself.

### 3. Review

Spawn a **different** fresh `general-purpose` agent with the **reviewer brief** below. Don't tell it what the implementer said it did. It should judge the code against the item's text on its own.

### 4. Fix

If the reviewer reports must-fix findings, send them to the implementer with SendMessage and ask it to fix them, test first. Then re-run the checks.

- Use your judgment: skip findings that are wrong or out of scope, and say why in your summary.
- At most 2 review/fix rounds per item. If must-fix problems remain after that, stop and report to the user.

### 5. Commit

- In `docs/graphics-upgrade-plan.md`: tick the item's checkbox (`- [x]`), and add a short note if what was built differs from its text or a figure was measured.
- In `docs/open-questions.md`: add any question the user should weigh in on (from the implementer, the reviewer or you), with the default chosen and the item where it matters.
- In `tech-debt.org`: update any entry the item completes or changes.
- Commit everything as one atomic commit, small enough to review, with the message `Graphics X.Y: <short summary>`, plus a body listing what was built. End the message with the attribution lines from the system reminder.
- Commit on the current branch, never on `main`. Never push or deploy.

### 6. Report and continue

Tell the user in one or two lines what the item added and any notable decision, starting with the progress count (e.g. "Stage 1: 3/12 done"). Then go straight on to the next item without waiting for a reply, unless one of the stops below applies.

## Stop when

- Every item is checked. Give a short summary of the whole run.
- Item 1.2 (the blockout) is committed. The user judges the zoom, scale and controls before any art is made.
- Item 1.11 is committed, before 1.12 removes the flat game. The user plays the 3D view first.
- A stage is finished, so the user can review it. Summarise the stage and list its commits.
- An item keeps failing after 2 fix rounds. Commit nothing broken: explain where it's stuck and what you need.
- The user interrupts.

Questions for the user don't stop the run. Pick a sensible default, log the question in `docs/open-questions.md`, and keep going. Only stop for a decision that's truly blocking, where any default would mean throwing away the item's work.

## Implementer brief

```
You're implementing item {X.Y} of the graphics plan for an inn management game (TypeScript + Vite +
bitECS + Howler, packaged with Electron), which is moving from PixiJS to three.js.
Repo: {repo path}. Work only there.

Read first: AGENTS.md and docs/graphics-upgrade-plan.md (especially "Choices made", "How it lines up",
"Rules for every item" and "Already learned there"). Then read the existing code you'll build on
before changing anything.

Your item:
{full item text copied from docs/graphics-upgrade-plan.md}

Rules:
- Strict TDD, as in AGENTS.md. For every behavior change or new production code: write a minimal
  failing test, run it, confirm it fails for the expected reason, write the minimal code to pass, then
  re-run the full suite. No new production file without a failing test first. This includes code copied
  from Hue And Me. Shaders start with a failing Playwright test of what should appear on screen. Only
  config or script changes that don't alter the running app are exempt. If you can't follow this, stop
  and say so instead of writing the code.
- Do only this item. Don't start later items or rewrite working systems. Keep the change small enough
  to review as one atomic PR.
- Looks only, unless the item says otherwise: no change to game rules, timing, collisions or
  interaction ranges. Simulation code (src/ecs, and the rules in src/game) never imports three.js.
- The flat PixiJS game stays the default and keeps working until item 1.12.
- Where the plan says to use Hue And Me's code, copy and adapt it from
  /Users/jacobodonnell/programming/hue-and-me/main/src/render/. That repo is read-only for you: never
  change anything in it.
- Never weaken a test, lint rule or type check to make something pass.
- Use npm. Before finishing, run `npm run prettier; npm run lint; npm run test`, `npm run build` and
  `npm run test:e2e` (and `npm run typecheck` if it exists), and make them pass. Until item 0.1 is
  done, three tests in e2e/key-rack.spec.ts are known to fail.
- For anything visible, check it in a real browser with the project's Playwright: the hallway and both
  bedrooms at 5:32 AM, midday and night. Keep scripts and screenshots in the session scratchpad, never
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
You're reviewing uncommitted work for item {X.Y} of the graphics plan for an inn management game
(TypeScript + Vite + bitECS, moving from PixiJS to three.js). Repo: {repo path}.

Read AGENTS.md and docs/graphics-upgrade-plan.md ("Choices made", "How it lines up", "Rules for every
item", "Already learned there" and item {X.Y}). Then review the change: `git status`, `git diff HEAD`,
and read every new untracked file in full.

Check, in order of importance:
1. Correctness bugs: broken logic, crashes, things drawn in the wrong place, state left over when
   changing rooms, leaked listeners or GPU resources.
2. Looks only: any change to game rules, timing, collisions or interaction ranges that the item
   doesn't ask for, or simulation code that imports three.js (always MUST-FIX).
3. Readable rooms: a leak, puddle, mud, unmade bed or missing key that's hard to see at any hour, or
   decoration that looks like a job.
4. The item itself: anything it asks for that's missing or wrong, or work that belongs to later items.
5. Tests: every new behavior has one that would fail without the code. No test, lint rule or type
   check weakened.
6. The known causes of hitches listed in the plan: shapes or shaders made during play, a changing
   number of lights, materials freed and made again.
7. Only then: clarity and simplicity problems worth fixing now.

Don't modify any files. Run the checks (`npm run lint; npm run test; npm run build; npm run test:e2e`)
if useful. Don't run `npm run prettier`: it rewrites files.

Reply with findings ranked most important first. Mark each as MUST-FIX or NICE-TO-HAVE, with
file:line, what's wrong, and a concrete failure scenario. If nothing needs fixing, say so plainly;
don't invent problems.
```
