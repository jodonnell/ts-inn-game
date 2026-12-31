import { execFileSync } from "node:child_process"

/*
 * Prints the link of an earlier run that tested all of this very commit, and passed. Nothing
 * if there is none. So a commit that is pushed again, as to main, isn't tested twice.
 *
 *   node scripts/github/earlierRun.ts <commit>
 *
 * It fails if GitHub can't be asked: then the tests have to run.
 */

/** The last job of .github/workflows/tests.yml, and its step that only runs if all tests did. */
export const LAST_JOB = "All passed"
export const ALL_RAN = "All tests ran"

/** As GitHub's API has them. */
export type Run = Readonly<{
  id: number
  html_url: string
  head_sha: string
  status: string
  conclusion: string | null
}>
export type Job = Readonly<{
  name: string
  conclusion: string | null
  steps?: readonly Readonly<{ name: string; conclusion: string | null }>[]
}>

const passed = ({ conclusion }: Readonly<{ conclusion: string | null }>) =>
  conclusion === "success"

/**
 * By what ran, as that step says. The names of the jobs are the same for the outside's tests alone,
 * and a run that was itself skipped passes too.
 */
const ranAll = (jobs: readonly Job[]) =>
  jobs.some(
    (job) =>
      job.name === LAST_JOB &&
      passed(job) &&
      job.steps?.some((step) => step.name === ALL_RAN && passed(step)),
  )

export const earlierRunOf = (
  commit: string,
  runs: readonly Run[],
  jobsOf: (run: Run) => readonly Job[],
): Run | null =>
  runs.find(
    (run) =>
      run.head_sha === commit &&
      run.status === "completed" &&
      passed(run) &&
      ranAll(jobsOf(run)),
  ) ?? null

const ask = (path: string): unknown =>
  JSON.parse(
    execFileSync("gh", ["api", `repos/{owner}/{repo}/actions/${path}`], {
      encoding: "utf8",
    }),
  )

if (import.meta.main) {
  const commit = process.argv[2]
  const { workflow_runs: runs } = ask(
    `workflows/tests.yml/runs?head_sha=${commit}&status=success&per_page=100`,
  ) as { workflow_runs: Run[] }
  const found = earlierRunOf(
    commit,
    runs,
    ({ id }) => (ask(`runs/${id}/jobs?per_page=100`) as { jobs: Job[] }).jobs,
  )
  if (found) console.log(found.html_url)
}
