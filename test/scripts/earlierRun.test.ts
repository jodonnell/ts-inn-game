import { execFileSync } from "node:child_process"
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, join, resolve } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  ALL_RAN,
  earlierRunOf,
  LAST_JOB,
  type Job,
  type Run,
} from "@/scripts/github/earlierRun"

const COMMIT = "a".repeat(40)

const run = (id: number, changes: Partial<Run> = {}): Run => ({
  ...{ id, html_url: `https://github.com/runs/${id}` },
  ...{ head_sha: COMMIT, status: "completed", conclusion: "success" },
  ...changes,
})
/** The jobs of a run whose last one ended so, and in it the step that says that all ran. */
const jobs = (allRan: string, conclusion = "success"): Job[] => [
  { name: "What changed", conclusion: "success", steps: [] },
  {
    ...{ name: LAST_JOB, conclusion },
    steps: [
      { name: "Did all pass?", conclusion },
      { name: ALL_RAN, conclusion: allRan },
    ],
  },
]

describe("an earlier run that tested all of a commit", () => {
  it("is one that passed and ran everything", () => {
    const found = earlierRunOf(COMMIT, [run(1)], () => jobs("success"))
    expect(found?.id).toBe(1)
  })

  it("isn't one that ran only a part, or was itself skipped", () => {
    expect(earlierRunOf(COMMIT, [run(1)], () => jobs("skipped"))).toBe(null)
  })

  it("is found behind one that ran only a part", () => {
    const found = earlierRunOf(COMMIT, [run(2), run(1)], ({ id }) =>
      jobs(id === 1 ? "success" : "skipped"),
    )
    expect(found?.id).toBe(1)
  })

  it("isn't one of another commit", () => {
    const other = run(1, { head_sha: "b".repeat(40) })
    expect(earlierRunOf(COMMIT, [other], () => jobs("success"))).toBe(null)
  })

  it("isn't one that failed, was cancelled or still runs", () => {
    for (const changes of [
      { conclusion: "failure" },
      { conclusion: "cancelled" },
      { status: "in_progress", conclusion: null },
    ])
      expect(
        earlierRunOf(COMMIT, [run(1, changes)], () => jobs("success")),
      ).toBe(null)
  })

  it("isn't one that doesn't say whether all ran", () => {
    const old = [{ name: LAST_JOB, conclusion: "success", steps: [] }]
    for (const those of [[], old, jobs("success", "failure")])
      expect(earlierRunOf(COMMIT, [run(1)], () => those)).toBe(null)
  })

  it("goes by names that the workflow has", () => {
    const workflow = readFileSync(".github/workflows/tests.yml", "utf8")
    expect(workflow).toContain(`name: ${LAST_JOB}\n`)
    expect(workflow).toContain(`name: ${ALL_RAN}\n`)
  })
})

describe("the scripts that ask GitHub for it", () => {
  let folder: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "earlier-"))
    mkdirSync(join(folder, "bin"))
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  /** Runs a script with this in place of GitHub's own `gh`. */
  const withGh = (gh: string, command: string, ...args: string[]) => {
    writeFileSync(join(folder, "bin", "gh"), `#!/bin/sh\n${gh}\n`, {
      mode: 0o755,
    })
    return execFileSync(command, args, {
      cwd: folder,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: [join(folder, "bin"), process.env.PATH].join(delimiter),
      },
      stdio: "pipe",
    })
  }
  const answers = (allRan: string) => `case "$*" in
  *head_sha=${COMMIT}*) echo '${JSON.stringify({ workflow_runs: [run(1)] })}' ;;
  *runs/1/jobs*) echo '${JSON.stringify({ jobs: jobs(allRan) })}' ;;
  *) exit 1 ;;
esac`
  const linkBy = (gh: string) =>
    withGh(
      gh,
      process.execPath,
      resolve("scripts/github/earlierRun.ts"),
      COMMIT,
    ).trim()

  it("print its link, or nothing", () => {
    expect(linkBy(answers("success"))).toBe(run(1).html_url)
    expect(linkBy(answers("skipped"))).toBe("")
  })

  it("fail if GitHub doesn't answer, or not with runs", () => {
    expect(() => linkBy("exit 1")).toThrow()
    expect(() => linkBy("echo '{}'")).toThrow()
  })

  /** Which run's reports the timings are brought up to date by, of those that have any. */
  const timingsBy = (reports: readonly number[], allRan = "success") => {
    mkdirSync(join(folder, "scripts"))
    cpSync("scripts/github", join(folder, "scripts/github"), {
      recursive: true,
    })
    // Run 2 is the last one of main, for the commit of run 1.
    const gh = `case "$*" in
  "run list"*"--branch main"*) echo "2 ${COMMIT}" ;;
  "run list"*) ;;
  "run download "*) case " ${reports.join(" ")} " in *" $3 "*) ;; *) exit 1 ;; esac
    for folder; do :; done; mkdir -p "$folder/one"
    echo '{"testResults":[{"name":"'"$PWD"'/test/a.test.ts","startTime":0,"endTime":'$3'000}]}' >"$folder/one/unit.json" ;;
  *) ${answers(allRan)} ;;
esac`
    withGh(gh, join(folder, "scripts/github/latestTimings.sh"))
    const seconds = readFileSync(
      join(folder, "scripts/github/seconds.json"),
      "utf8",
    )
    return (JSON.parse(seconds) as Record<string, number>)["test/a.test.ts"]
  }

  it("take the timings of the run itself, if it ran any tests", () => {
    expect(timingsBy([1, 2])).toBe(2)
  })

  it("take the timings of the earlier run of a commit that wasn't tested again", () => {
    expect(timingsBy([1])).toBe(1)
  })

  it("leave the timings as they are if neither has any", () => {
    expect(timingsBy([], "skipped")).toBeUndefined()
  })
})
