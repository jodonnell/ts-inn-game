import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

/*
 * Says how it goes with running all tests only before a deploy: how often those runs fail, for
 * what, and how long that takes. It goes by GitHub's runs and by docs/full-test-runs.md, where
 * each that failed is explained. That also says who decides what.
 *
 *   npm run test:review
 */

const LOG = "docs/full-test-runs.md"
const DAY = 24 * 60 * 60 * 1000

/** More than this, in the days that it looks back, and the user has to decide. */
export const LIMITS = {
  days: 7,
  /** To find and solve one bug that a full run found, and all of them together. */
  hoursOfOne: 1,
  hoursOfAll: 5,
  /** The part of the full runs that fail for a bug, once there are so many runs. */
  part: 1 / 3,
  fewestRuns: 5,
  /** Then the user decides whether it stays so. */
  trialDays: 14,
} as const

/** Live is a bug that players got. Slow is a test that ran out of time. */
const CAUSES = ["bug", "live", "flaky", "slow"] as const
type Cause = (typeof CAUSES)[number]
export type Entry = Readonly<{
  day: string
  /** The number of GitHub's run, or "here" for the tests that draw. */
  run: string
  cause: Cause
  hours: number
  what: string
}>
type Log = Readonly<{ since: string; entries: readonly Entry[] }>

/** As GitHub's API has it. */
export type FullRun = Readonly<{
  id: number
  html_url: string
  created_at: string
  conclusion: string | null
}>

export const readLog = (text: string): Log => {
  const since = /^Counting since: (\d{4}-\d\d-\d\d)$/m.exec(text)?.[1]
  if (!since) throw new Error(`${LOG} doesn't say since when it counts`)
  const entries = text
    .split("\n")
    .filter((line) => /^\| *\d/.test(line))
    .map((line): Entry => {
      const [day, run, cause, hours, what] = line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim())
      const known = CAUSES.find((each) => each === cause)
      if (!known || !what || !/^\d+(\.\d+)?$/.test(hours))
        throw new Error(`${LOG} has a line that can't be read: ${line}`)
      return { day, run, cause: known, hours: Number(hours), what }
    })
  return { since, entries }
}

/** The day from which it counts: a week ago, or the last decision if that was later. */
const startOf = ({ since }: Log, now: Date) => {
  const first = new Date(now.getTime() - LIMITS.days * DAY)
    .toISOString()
    .slice(0, 10)
  return since > first ? since : first
}

export const review = ({
  log,
  runs,
  now,
}: Readonly<{ log: Log; runs: readonly FullRun[]; now: Date }>) => {
  const start = startOf(log, now)
  const ended = runs.filter(
    ({ conclusion, created_at }) =>
      created_at >= start &&
      (conclusion === "success" || conclusion === "failure"),
  )
  const failed = ended.filter(({ conclusion }) => conclusion === "failure")
  const entries = log.entries.filter(({ day }) => day >= start)
  const explained = new Set(log.entries.map(({ run }) => run))
  const bugs = entries.filter(({ cause }) => cause === "bug")
  const hours = bugs.reduce((sum, each) => sum + each.hours, 0)
  const byBug = new Set(bugs.map(({ run }) => run))
  const forBug = failed.filter(({ id }) => byBug.has(`${id}`)).length
  const trialEnds = new Date(log.since).getTime() + LIMITS.trialDays * DAY
  return {
    start,
    ended,
    failed,
    entries,
    unexplained: failed.filter(({ id }) => !explained.has(`${id}`)),
    ask: [
      ...entries
        .filter(({ cause }) => cause === "live")
        .map(({ what }) => `Players got a bug: ${what}`),
      ...bugs
        .filter((each) => each.hours > LIMITS.hoursOfOne)
        .map((each) => `One bug took ${each.hours} hours: ${each.what}`),
      ...(hours > LIMITS.hoursOfAll
        ? [`Bugs found late took ${hours.toFixed(1)} hours together`]
        : []),
      ...(ended.length >= LIMITS.fewestRuns &&
      forBug > ended.length * LIMITS.part
        ? [`${forBug} of ${ended.length} full runs failed for a bug`]
        : []),
      ...(now.getTime() >= trialEnds
        ? [`The trial of ${LIMITS.trialDays} days is over: does it stay so?`]
        : []),
    ],
  }
}

type Answer = Readonly<{ total_count: number; workflow_runs: FullRun[] }>
const ask = (search: string) =>
  JSON.parse(
    execFileSync(
      "gh",
      [
        "api",
        `repos/{owner}/{repo}/actions/workflows/tests.yml/runs?${search}`,
      ],
      { encoding: "utf8" },
    ),
  ) as Answer

if (import.meta.main) {
  const log = readLog(readFileSync(LOG, "utf8"))
  const now = new Date()
  const created = `created=%3E%3D${startOf(log, now)}`
  const { workflow_runs: runs } = ask(
    `event=workflow_dispatch&${created}&per_page=100`,
  )
  const pushes = (status: string) =>
    ask(`event=push&${created}&status=${status}&per_page=1`).total_count
  const { start, ended, failed, entries, ...found } = review({ log, runs, now })
  const count = (cause: Cause) =>
    entries.filter((each) => each.cause === cause).length
  console.log(`Since ${start}:
- Full runs at GitHub: ${ended.length}, of which failed: ${failed.length}
- Pushes that passed: ${pushes("success")}, that failed: ${pushes("failure")}
- Explained: ${CAUSES.map((cause) => `${cause} ${count(cause)}`).join(", ")}`)
  for (const { html_url } of found.unexplained)
    console.log(`EXPLAIN in ${LOG}: ${html_url}`)
  for (const each of found.ask) console.log(`ASK THE USER: ${each}`)
  if (found.ask.length === 0) console.log("Nothing for the user to decide.")
}
