import { appendFileSync, globSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { MOST_SECONDS } from "./budget.ts"

/*
 * Reads the JSON reports of Vitest and Playwright in a folder, one from each machine, and
 * says which tests failed, which test files take longest and which take too long. It goes on the page of the run
 * at GitHub, and in the log, for who reads that with `gh`.
 *
 *   node scripts/github/summary.ts <folder>
 */

const MOST_FILES = 25

type VitestReport = Readonly<{
  testResults: readonly Readonly<{
    name: string
    status: string
    startTime: number
    endTime: number
    /** What went wrong with the file itself. */
    message: string
    assertionResults: readonly Readonly<{
      fullName: string
      status: string
      failureMessages: readonly string[]
    }>[]
  }>[]
}>

type Suite = Readonly<{
  title: string
  suites?: readonly Suite[]
  specs?: readonly Readonly<{
    title: string
    file: string
    line: number
    ok: boolean
    tests: readonly Readonly<{
      results: readonly Readonly<{
        duration: number
        error?: { message?: string }
      }>[]
    }>[]
  }>[]
}>
type PlaywrightReport = Readonly<{
  suites: readonly Suite[]
  /** What went wrong outside of any test. */
  errors: readonly { message?: string }[]
}>

type Kind = "unit" | "browser"
/** How long the tests of a file took, on one machine or on all of them. */
type Taken = Readonly<{ kind: Kind; file: string; tests: number; ms: number }>
type Failure = Readonly<{
  file: string
  line?: number
  title: string
  /** The first line of what went wrong. */
  why: string
}>
type Read = Readonly<{ taken: Taken[]; failures: Failure[] }>

const firstLineOf = (text = "") => text.split("\n")[0]

const readVitest = ({ testResults }: VitestReport): Read => {
  const named = testResults.map((each) => ({
    ...each,
    file: relative(process.cwd(), each.name),
  }))
  return {
    taken: named.map(({ file, startTime, endTime, assertionResults }) => ({
      ...{ kind: "unit", file, tests: assertionResults.length },
      ms: endTime - startTime,
    })),
    failures: named.flatMap(({ file, status, message, assertionResults }) => {
      const failed = assertionResults.filter((test) => test.status === "failed")
      if (failed.length === 0 && status === "failed")
        return [
          { file, title: firstLineOf(message), why: firstLineOf(message) },
        ]
      return failed.map(({ fullName, failureMessages }) => ({
        ...{ file, title: fullName, why: firstLineOf(failureMessages[0]) },
      }))
    }),
  }
}

/** All in a suite and those within it, each titled by the groups that it is in. */
const readSuite = (
  { suites = [], specs = [] }: Suite,
  groups: readonly string[] = [],
): Read => {
  const own = specs.map(({ title, file: name, line, ok, tests }) => {
    const results = tests.flatMap((each) => each.results)
    const file = `e2e/${name}`
    const ms = results.reduce((sum, { duration }) => sum + duration, 0)
    const error = results.find((each) => each.error)?.error
    const why = firstLineOf(error?.message)
    return {
      taken: { kind: "browser", file, tests: 1, ms } as const,
      failure: !ok && {
        file,
        line,
        title: [...groups, title].join(" › "),
        why,
      },
    }
  })
  const within = suites.map((each) => readSuite(each, [...groups, each.title]))
  return {
    taken: [
      ...own.map(({ taken }) => taken),
      ...within.flatMap(({ taken }) => taken),
    ],
    failures: [
      ...own.flatMap(({ failure }) => failure || []),
      ...within.flatMap(({ failures }) => failures),
    ],
  }
}

const readPlaywright = ({ suites, errors }: PlaywrightReport): Read => {
  const read = suites.map((each) => readSuite(each))
  return {
    taken: read.flatMap(({ taken }) => taken),
    failures: [
      ...read.flatMap(({ failures }) => failures),
      ...errors.map(({ message }) => ({
        ...{ file: "e2e", title: firstLineOf(message) },
        why: firstLineOf(message),
      })),
    ],
  }
}

const readReport = (path: string): Read => {
  const report = JSON.parse(readFileSync(path, "utf8")) as
    VitestReport | PlaywrightReport
  return "testResults" in report ? readVitest(report) : readPlaywright(report)
}

/** The tests of a file can be split over machines. */
const addUp = (taken: readonly Taken[]): Taken[] => {
  const files = new Map<string, Taken>()
  for (const each of taken) {
    const { tests, ms } = files.get(each.file) ?? { tests: 0, ms: 0 }
    files.set(each.file, {
      ...each,
      ...{ tests: tests + each.tests, ms: ms + each.ms },
    })
  }
  return [...files.values()].toSorted((one, other) => other.ms - one.ms)
}

const totalOf = (files: readonly Taken[], kind: Kind) => {
  const own = files.filter((each) => each.kind === kind)
  const seconds = own.reduce((sum, { ms }) => sum + ms, 0) / 1000
  return `${own.length} ${kind} test files: ${seconds.toFixed(0)} s`
}

type Warning = Readonly<{ file?: string; text: string }>

/** What of the unit tests takes longer than it may. */
const overBudget = (files: readonly Taken[]): Warning[] => {
  const units = files.filter(({ kind }) => kind === "unit")
  const all = units.reduce((sum, { ms }) => sum + ms, 0) / 1000
  return [
    ...(all > MOST_SECONDS.all
      ? [
          {
            text: `All unit tests together take ${all.toFixed(0)} s, and may take ${MOST_SECONDS.all}`,
          },
        ]
      : []),
    ...units
      .filter(({ ms }) => ms / 1000 > MOST_SECONDS.file)
      .map(({ file, ms }) => ({
        file,
        text: `${file} takes ${(ms / 1000).toFixed(0)} s, and may take ${MOST_SECONDS.file}`,
      })),
  ]
}

const pageOf = (
  files: readonly Taken[],
  failures: readonly Failure[],
  warnings: readonly Warning[],
) =>
  [
    ...(failures.length > 0
      ? [
          `## Failed tests: ${failures.length}`,
          "",
          ...failures.map(({ file, title }) => `- ${file}: ${title}`),
          "",
        ]
      : []),
    ...(warnings.length > 0
      ? [
          "## Over the time budget",
          "",
          ...warnings.map(({ text }) => `- ${text}`),
          "",
        ]
      : []),
    ...(files.length > 0
      ? [
          "## The slowest test files",
          "",
          "| s | tests | file |",
          "| ---: | ---: | --- |",
          ...files
            .slice(0, MOST_FILES)
            .map(
              ({ ms, tests, file }) =>
                `| ${(ms / 1000).toFixed(1)} | ${tests} | ${file} |`,
            ),
          "",
          `All of them, one after another: ${totalOf(files, "unit")}, ${totalOf(files, "browser")}.`,
        ]
      : ["No test got to run."]),
    "",
  ].join("\n")

/** What GitHub shows at the top of the run. These signs have a meaning in it. */
const annotationOf = ({ file, line, title, why }: Failure) => {
  const escape = (text: string) =>
    text.replaceAll("%", "%25").replaceAll("\r", "%0D")
  const inTitle = escape(title).replaceAll(":", "%3A").replaceAll(",", "%2C")
  const at = line === undefined ? "" : `,line=${line}`
  return `::error file=${file}${at},title=${inTitle}::${escape(why)}`
}

const read = globSync(join(process.argv[2], "**/*.json")).map(readReport)
const failures = read.flatMap((each) => each.failures)
const files = addUp(read.flatMap(({ taken }) => taken))
const warnings = overBudget(files)
const page = pageOf(files, failures, warnings)
console.log(page)
for (const each of failures) console.log(annotationOf(each))
for (const { file, text } of warnings)
  console.log(
    `::warning ${file ? `file=${file},` : ""}title=Over the time budget::${text}`,
  )
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, page)
