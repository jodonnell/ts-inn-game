import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import SECONDS from "@/scripts/github/seconds.json"

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "timings-"))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const timingsOf = (): Record<string, number> =>
  JSON.parse(
    execFileSync(process.execPath, ["scripts/github/timings.ts", folder], {
      encoding: "utf8",
    }),
  )

const report = (machine: string, name: string, seconds: number) => {
  mkdirSync(join(folder, machine))
  writeFileSync(
    join(folder, machine, "unit.json"),
    JSON.stringify({
      testResults: [
        {
          name: join(process.cwd(), name),
          ...{ startTime: 5000, endTime: 5000 + 1000 * seconds },
        },
      ],
    }),
  )
}

describe("timings.ts", () => {
  it("has how long files took on every machine, in place of what was known", () => {
    const [known, other] = Object.keys(SECONDS)
    report("one", known, 1.5)
    report("two", "test/unheard-of.test.ts", 40)
    const timings = timingsOf()
    expect(timings[known]).toBe(1.5)
    expect(timings["test/unheard-of.test.ts"]).toBe(40)
    expect(timings[other]).toBe(SECONDS[other as keyof typeof SECONDS])
  })

  it("has what was known if there are no reports", () => {
    expect(timingsOf()).toEqual(SECONDS)
  })
})
