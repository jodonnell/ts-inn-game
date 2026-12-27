import { globSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import SECONDS from "./seconds.json" with { type: "json" }

/*
 * Prints how many seconds each unit test file takes, by Vitest's reports of an earlier run.
 * What isn't in them stays as seconds.json has it.
 *
 *   node scripts/github/timings.ts <folder of the reports>
 */

type Report = Readonly<{
  testResults: readonly Readonly<{
    name: string
    startTime: number
    endTime: number
  }>[]
}>

const taken = globSync(join(process.argv[2], "**/*.json")).flatMap((path) =>
  (JSON.parse(readFileSync(path, "utf8")) as Report).testResults.map(
    ({ name, startTime, endTime }) =>
      [relative(process.cwd(), name), (endTime - startTime) / 1000] as const,
  ),
)
console.log(
  JSON.stringify({ ...SECONDS, ...Object.fromEntries(taken) }, null, 2),
)
