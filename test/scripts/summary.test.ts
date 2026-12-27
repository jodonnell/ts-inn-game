import { execFileSync } from "node:child_process"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { MOST_SECONDS } from "@/scripts/github/budget"

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "summary-"))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

/** What the script makes of these reports, each from another machine. */
const summaryOf = (...reports: object[]) => {
  reports.forEach((report, i) => {
    mkdirSync(join(folder, `report-${i}`), { recursive: true })
    writeFileSync(
      join(folder, `report-${i}`, "tests.json"),
      JSON.stringify(report),
    )
  })
  const page = join(folder, "page.md")
  const log = execFileSync(
    process.execPath,
    ["scripts/github/summary.ts", folder],
    { env: { ...process.env, GITHUB_STEP_SUMMARY: page }, encoding: "utf8" },
  )
  return { log, page: readFileSync(page, "utf8") }
}

/** As Vitest reports a file whose tests took so many seconds. */
const unitFile = (name: string, seconds: number, ...failed: string[]) => ({
  ...{ name: join(process.cwd(), name), message: "" },
  ...{ startTime: 1000, endTime: 1000 + 1000 * seconds },
  status: failed.length > 0 ? "failed" : "passed",
  assertionResults: [
    { fullName: "is fine", status: "passed", failureMessages: [] },
    ...failed.map((fullName) => ({
      ...{ fullName, status: "failed" },
      failureMessages: ["Error: 1 isn't 2\n    at some.ts:3"],
    })),
  ],
})
const unit = (...testResults: object[]) => ({ testResults })

/** As Playwright reports tests of a file that took so many seconds each. */
const browserFile = (
  file: string,
  ...tests: { title: string; seconds: number; isFailed?: boolean }[]
) => ({
  ...{ title: file, file, specs: [] },
  suites: [
    {
      title: "in a group",
      specs: tests.map(({ title, seconds, isFailed = false }) => ({
        ...{ title, file, line: 7, ok: !isFailed },
        tests: [
          {
            results: [
              {
                duration: 1000 * seconds,
                ...(isFailed && { error: { message: "Too late\nat all" } }),
              },
            ],
          },
        ],
      })),
    },
  ],
})
const browser = (...suites: object[]) => ({ suites, errors: [] as object[] })

describe("summary.ts", () => {
  it("lists test files by how long they take, over all machines", () => {
    const { page, log } = summaryOf(
      unit(unitFile("test/quick.test.ts", 1), unitFile("test/slow.test.ts", 9)),
      browser(browserFile("two.spec.ts", { title: "one", seconds: 20 })),
      browser(browserFile("two.spec.ts", { title: "other", seconds: 5.5 })),
    )
    const rows = page.split("\n").filter((line) => /^\| +\d/.test(line))
    expect(rows).toEqual([
      "| 25.5 | 2 | e2e/two.spec.ts |",
      "| 9.0 | 1 | test/slow.test.ts |",
      "| 1.0 | 1 | test/quick.test.ts |",
    ])
    expect(page).toContain("2 unit test files: 10 s")
    expect(page).toContain("1 browser test files: 26 s")
    expect(page).not.toContain("Failed")
    // For who reads it with gh, which doesn't show the page
    expect(log).toContain(page)
    expect(log).not.toContain("::error")
  })

  it("names each test that failed, on the page and at its file", () => {
    const { page, log } = summaryOf(
      unit(unitFile("test/bad.test.ts", 1, "adds up")),
      browser(
        browserFile("late.spec.ts", { title: "x", seconds: 1, isFailed: true }),
      ),
    )
    expect(page).toContain("- test/bad.test.ts: adds up")
    expect(page).toContain("- e2e/late.spec.ts: in a group › x")
    expect(log).toContain(
      "::error file=test/bad.test.ts,title=adds up::Error: 1 isn't 2",
    )
    expect(log).toContain(
      "::error file=e2e/late.spec.ts,line=7,title=in a group › x::Too late",
    )
  })

  it("names a file that broke before its first test, too", () => {
    const { page } = summaryOf(
      unit({
        ...unitFile("test/broken.test.ts", 0),
        ...{ status: "failed", message: "No such file", assertionResults: [] },
      }),
      { suites: [], errors: [{ message: "No server" }] },
    )
    expect(page).toContain("- test/broken.test.ts: No such file")
    expect(page).toContain("- e2e: No server")
  })

  it("warns of a file that takes too long, at that file", () => {
    const { page, log } = summaryOf(
      unit(
        unitFile("test/fine.test.ts", MOST_SECONDS.file),
        unitFile("test/slow.test.ts", MOST_SECONDS.file + 1),
      ),
    )
    expect(page).toContain("## Over the time budget")
    expect(page).toMatch(/^- test\/slow\.test\.ts takes/m)
    expect(page).not.toMatch(/^- test\/fine/m)
    expect(log).toContain("::warning file=test/slow.test.ts,")
  })

  it("warns once all unit tests together take too long, over all machines", () => {
    const each = MOST_SECONDS.file
    const most = Math.floor(MOST_SECONDS.all / each)
    const files = Array.from({ length: most + 1 }, (_, i) =>
      unit(unitFile(`test/${i}.test.ts`, each)),
    )
    expect(summaryOf(...files.slice(1)).page).not.toContain("budget")
    const { page, log } = summaryOf(...files)
    expect(page).toMatch(/^- All unit tests together take/m)
    expect(log).toContain("::warning title=")
  })

  it("says so if no machine got to a report", () => {
    expect(summaryOf().page).toContain("No test got to run")
  })
})
