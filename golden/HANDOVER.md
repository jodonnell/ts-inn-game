# Handover: the refactor, moved to the laptop

Read PLAN.md here (approved by the user: "yes goto town", which also covers new files for moved code, and moving
list*.md and things.md to docs/done/), then audits/*.md: seven detailed reviews with file:line, traps and what to leave alone.

## Where it is
- Part 0 is done: this folder. `sh golden/check.sh` plays 14 recorded games and thousands of single presses again, and
  compares states, saves, HUD, sounds and drawing. About 16 s on the PC. Two planted faults were both caught.
- Part 1 is under way, in the WIP commit: the vanishing bag, cobwebs, the mouse that looks at who it can't see, and
  the visitor who leaps out of bed. Each test was seen to fail first. The fixes are written, but NOT yet tested,
  linted or type checked: that run was stopped.
- Still to do in part 1: bag and used cup shapes in `crowd.spares` and `dispose` (innScene.ts), scripts/deploy.sh,
  electron/main.js.
- Parts 2 to 6: nothing yet.

## Next
1. `npm ci`. Then check that the recordings hold on this computer, on fce45be without the WIP commit: another processor
   may round differently. If they don't there, write them anew on that commit with GOLDEN=write.
2. Test the WIP. Split it into one commit per fix (`git reset HEAD~` on it). The visitor test's limit of 0.15 is a guess:
   compare with how far they move in the pictures around it.
3. These fixes change some of what is drawn and played, so check that only that differs, then write the recordings
   anew once, after the last fix of part 1. From then on never again: a difference is a mistake.
4. Then the rest of the plan. `sim`, `render` and `ui` hardly touch each other, so they can go side by side in worktrees of their own.

golden/ is never merged into main: drop its commit before that. Ignored by .git/info/exclude on the PC only.
