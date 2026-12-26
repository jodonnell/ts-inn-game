import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

const FINE = {
  ...{ CHANGES: "success", LINT: "success" },
  ...{ UNIT: "success", BROWSER: "success" },
}
const SKIPPED = { LINT: "skipped", UNIT: "skipped", BROWSER: "skipped" }

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "passed-"))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

/** Has reports of these test files there, one for each machine. */
const report = (units: readonly string[], specs: readonly string[]) => {
  const write = (name: string, all: object) => {
    mkdirSync(join(folder, name), { recursive: true })
    writeFileSync(join(folder, name, "report.json"), JSON.stringify(all))
  }
  for (const [i, file] of units.entries())
    write(`report-unit-${i}`, {
      testResults: [
        {
          ...{ name: join(process.cwd(), file), status: "passed" },
          ...{ assertionResults: [{ status: "passed" }], message: "" },
          ...{ startTime: 0, endTime: 1 },
        },
      ],
    })
  for (const [i, file] of specs.entries())
    write(`report-browser-${i}`, {
      suites: [{ title: file, specs: [{ file, tests: [], ok: true }] }],
      errors: [],
    })
}
const didPass = (env: Record<string, string>) => {
  try {
    execFileSync(process.execPath, ["scripts/github/allPassed.ts", folder], {
      env: { ...process.env, ...env },
      stdio: "pipe",
    })
    return true
  } catch {
    return false
  }
}
const GAME = "test/game/sim/bag.test.ts"
const INN = "test/sim/goose.test.ts"
const OUTSIDE = "test/outside/town/sim/bags.test.ts"
const SHARED = "test/shared/sim/random.test.ts"

describe("whether all passed", () => {
  it("is so if all that was chosen ran and passed", () => {
    report([INN, GAME], ["lobby.spec.ts", "game/town.spec.ts"])
    expect(didPass({ ...FINE, PART: "inn" })).toBe(true)
    expect(didPass({ ...FINE, PART: "all" })).toBe(false)
    expect(didPass({ ...FINE, PART: "outside" })).toBe(false)
    report(
      [INN, GAME, OUTSIDE, SHARED],
      ["lobby.spec.ts", "game/town.spec.ts", "outside/yard.spec.ts"],
    )
    expect(didPass({ ...FINE, PART: "all" })).toBe(true)
  })

  it("isn't so if a job failed, was skipped or stopped, though it was needed", () => {
    report([INN, GAME], ["lobby.spec.ts", "game/town.spec.ts"])
    for (const job of Object.keys(FINE))
      for (const how of ["failure", "skipped", "cancelled", ""])
        expect(didPass({ ...FINE, PART: "inn", [job]: how }), job).toBe(false)
  })

  it("is so with nothing but docs, where nothing else ran", () => {
    expect(didPass({ ...FINE, ...SKIPPED, PART: "none" })).toBe(true)
    expect(didPass({ ...SKIPPED, CHANGES: "failure", PART: "none" })).toBe(
      false,
    )
  })

  it("isn't so if nobody knows what was chosen", () => {
    report([INN, GAME], ["lobby.spec.ts", "game/town.spec.ts"])
    for (const PART of ["", "some"])
      expect(didPass({ ...FINE, PART })).toBe(false)
  })

  it("isn't so without a report of what was chosen", () => {
    report([GAME], ["lobby.spec.ts", "game/town.spec.ts"])
    expect(didPass({ ...FINE, PART: "inn" })).toBe(false)
    report([INN, GAME], [])
    rmSync(join(folder, "report-browser-0"), { recursive: true })
    expect(didPass({ ...FINE, PART: "inn" })).toBe(false)
  })
})
