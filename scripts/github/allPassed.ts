import { appendFileSync, globSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { areaOf, type Part } from "./parts.ts"

/*
 * Fails unless all tests that a push needs ran and passed. What isn't needed is skipped, and
 * GitHub takes that for passed as well: so it is looked at what the machines report, too.
 *
 *   node scripts/github/allPassed.ts <folder of the reports>
 *
 * BROWSERS is the list of machines for the browser tests. With none, those aren't needed.
 *
 * If all of the commit passed in an earlier run, nothing is needed, and it links to that one.
 */

type Whose = "inn" | "outside" | "game" | "shared"

/** Whose tests have to be among those that ran, for each part. */
const NEEDED = {
  inn: ["inn", "game"],
  outside: ["outside", "game"],
  all: ["inn", "outside", "game", "shared"],
} as const satisfies Record<Exclude<Part, "none">, readonly Whose[]>

/** All that both have in common has no browser tests of its own. */
const WITH_BROWSER: readonly Whose[] = ["inn", "outside", "game"]

type Suite = Readonly<{
  suites?: readonly Suite[]
  specs?: readonly Readonly<{ file: string }>[]
}>
type Report = Readonly<{
  testResults?: readonly Readonly<{ name: string }>[]
}> &
  Suite

const specsIn = ({ suites = [], specs = [] }: Suite): string[] => [
  ...specs.map(({ file }) => `e2e/${file}`),
  ...suites.flatMap(specsIn),
]

const whoseOf = (file: string): Whose | null => {
  const area = areaOf(file)
  return area === "combat" || area === "town" ? "outside" : area
}

const problems = (): string[] => {
  const { PART = "", CHANGES, ...jobs } = process.env
  if (CHANGES !== "success") return ["Nobody knows what changed"]
  if (PART === "none") return []
  if (!Object.hasOwn(NEEDED, PART)) return [`There is no part "${PART}"`]
  const needed = NEEDED[PART as keyof typeof NEEDED]
  const needsBrowser = jobs.BROWSERS !== "[]"
  const reports = globSync(join(process.argv[2], "**/*.json")).map(
    (path) => JSON.parse(readFileSync(path, "utf8")) as Report,
  )
  const units = new Set(
    reports.flatMap(({ testResults = [] }) =>
      testResults.map(({ name }) => whoseOf(relative(process.cwd(), name))),
    ),
  )
  const specs = new Set(reports.flatMap(specsIn).map(whoseOf))
  return [
    ...["LINT", "UNIT", ...(needsBrowser ? ["BROWSER"] : [])]
      .filter((job) => jobs[job] !== "success")
      .map((job) => `${job}: ${jobs[job] || "unknown"}`),
    ...needed
      .filter((whose) => !units.has(whose))
      .map((whose) => `No unit test ran of: ${whose}`),
    ...needed
      .filter(
        (whose) =>
          needsBrowser && WITH_BROWSER.includes(whose) && !specs.has(whose),
      )
      .map((whose) => `No browser test ran of: ${whose}`),
  ]
}

const wrong = problems()
const { PART, EARLIER, GITHUB_STEP_SUMMARY } = process.env
if (wrong.length === 0 && PART === "none" && EARLIER) {
  console.log(`Tested before: ${EARLIER}`)
  if (GITHUB_STEP_SUMMARY)
    appendFileSync(
      GITHUB_STEP_SUMMARY,
      `## Tested before\n\nAll tests of this commit passed in [an earlier run](${EARLIER}), so none ran here.\n`,
    )
}
console.log(
  wrong.length > 0 ? wrong.join("\n") : `All that was needed passed: ${PART}`,
)
process.exitCode = wrong.length > 0 ? 1 : 0
