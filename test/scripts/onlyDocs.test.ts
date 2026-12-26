import { execFileSync } from "node:child_process"
import { describe, expect, it } from "vitest"

/** What the script says of these changed files. */
const saidOf = (...files: string[]) =>
  execFileSync(process.execPath, ["scripts/github/onlyDocs.ts"], {
    input: files.map((each) => `${each}\n`).join(""),
    encoding: "utf8",
  }).trim()

describe("onlyDocs.ts", () => {
  it("needs no tests for docs, or for nothing", () => {
    expect(saidOf("docs/a plan.md", "docs/done/old.png")).toBe(
      "needsTests=false",
    )
    expect(saidOf("AGENTS.md", "tech-debt.org")).toBe("needsTests=false")
    expect(saidOf(".claude/settings.json")).toBe("needsTests=false")
    expect(saidOf()).toBe("needsTests=false")
  })

  it("needs them for anything else, whatever comes with it", () => {
    for (const file of [
      "src/sim/jobs.ts",
      "package-lock.json",
      ".github/workflows/tests.yml",
      "src/docs/list.ts",
      "assets/notes.mdx",
    ])
      expect(saidOf("README.md", file), file).toBe("needsTests=true")
  })
})
