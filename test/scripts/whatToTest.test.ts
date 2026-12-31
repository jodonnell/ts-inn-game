import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { partOf } from "@/scripts/github/parts"

describe("which tests changed files need", () => {
  it("is none for docs, or for nothing", () => {
    expect(partOf(["docs/a plan.md", "docs/done/old.png"])).toBe("none")
    expect(partOf(["AGENTS.md", "tech-debt.org"])).toBe("none")
    expect(partOf([".claude/settings.json"])).toBe("none")
    expect(partOf([])).toBe("none")
  })

  it("is the outside's for the town and the fight, whatever docs come with it", () => {
    for (const file of [
      "src/outside/town/sim/numbers.ts",
      "src/outside/combat/ui/yard/yard.css",
      "test/outside/town/sim/field.ts",
    ])
      expect(partOf(["README.md", file]), file).toBe("outside")
  })

  it("is all for the game on top, for what all share, and in any doubt", () => {
    for (const file of [
      "src/shared/sim/input.ts",
      "src/game/sim/tick.ts",
      "src/spotterGame.ts",
      "src/render/lodgers.ts",
      "test/shared/ui/fakeHowler.ts",
      "test/game/sim/days.ts",
      "test/main.test.ts",
      "test/render/figures.test.ts",
      "test/scripts/shards.test.ts",
      "e2e/helpers/drawing.ts",
      "e2e/game/spotter.spec.ts",
      "src/somewhere/new.ts",
      "src/outside/somewhere.ts",
      "test/outside/somewhere.ts",
      "e2e/somewhere/new.spec.ts",
      "package-lock.json",
      ".github/workflows/tests.yml",
      "areas.ts",
      "assets/sfx/step.wav",
      "assets/notes.mdx",
    ])
      expect(partOf(["src/outside/town/sim/bags.ts", file]), file).toBe("all")
  })
})

describe("what a push is compared with", () => {
  let folder: string
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: folder, encoding: "utf8" }).trim()
  /** Changes a file, and says which commit that is. */
  const change = (file: string) => {
    const path = join(folder, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `${Math.random()}`)
    git("add", ".")
    git("commit", "-qm", file)
    return git("rev-parse", "HEAD")
  }
  /** What GitHub has of a branch from now on. */
  const push = (branch: string) =>
    void git("update-ref", `refs/remotes/origin/${branch}`, "HEAD")
  const said = (branch: string, more: Record<string, string> = {}) => {
    const all = execFileSync(
      process.execPath,
      [resolve("scripts/github/whatToTest.ts")],
      {
        cwd: folder,
        encoding: "utf8",
        env: {
          ...process.env,
          EVENT: "push",
          GITHUB_REF: `refs/heads/${branch}`,
          ...more,
        },
      },
    )
    return Object.fromEntries(
      all
        .trim()
        .split("\n")
        .map((line) => line.split("=")),
    )
  }

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "what-"))
    git("init", "-q", "-b", "main")
    git("config", "user.email", "nobody@example.com")
    git("config", "user.name", "Nobody")
    change("src/outside/town/sim/first.ts")
    push("main")
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it("is main for a branch made from that, with all since then", () => {
    git("switch", "-qc", "claude/mice")
    change("src/outside/town/sim/mice.ts")
    change("docs/mice.md")
    expect(said("claude/mice")).toMatchObject({ part: "outside" })
    change("src/shared/net/link.ts")
    expect(said("claude/mice")).toMatchObject({ part: "all" })
  })

  it("is combat for a branch made from that, which is far from main", () => {
    git("switch", "-qc", "combat")
    change("src/outside/combat/sim/yard/foes.ts")
    change("src/shared/sim/pace.ts")
    push("combat")
    git("switch", "-qc", "claude/foes")
    change("src/outside/combat/sim/yard/foes.ts")
    expect(said("claude/foes")).toMatchObject({ part: "outside" })
  })

  it("is main for a branch made from main, also once combat has it", () => {
    git("switch", "-qc", "claude/mice")
    change("src/outside/town/sim/mice.ts")
    git("switch", "-qc", "combat")
    push("combat")
    expect(said("claude/mice")).toMatchObject({ part: "outside" })
  })

  it("is nothing for combat and main themselves: they run all", () => {
    git("switch", "-qc", "combat")
    change("src/outside/town/sim/mice.ts")
    push("combat")
    expect(said("combat")).toMatchObject({ part: "all" })
    const before = git("rev-parse", "HEAD^")
    expect(said("main", { BEFORE: before })).toMatchObject({ part: "all" })
  })

  it("lets docs alone go by on main, if what was there before is known", () => {
    const before = git("rev-parse", "HEAD")
    change("docs/mice.md")
    expect(said("main", { BEFORE: before })).toMatchObject({ part: "none" })
    const unknown = "0".repeat(40)
    expect(said("main", { BEFORE: unknown })).toMatchObject({ part: "all" })
  })

  it("is nothing where somebody asks for a run: that has all", () => {
    git("switch", "-qc", "claude/mice")
    change("src/outside/town/sim/mice.ts")
    expect(said("claude/mice", { EVENT: "workflow_dispatch" }).part).toBe("all")
  })

  it("leaves the browser tests to a run that somebody asks for", () => {
    git("switch", "-qc", "claude/mice")
    change("src/outside/town/sim/mice.ts")
    for (const branch of ["claude/mice", "main", "combat"])
      expect(JSON.parse(said(branch).browsers), branch).toEqual([])
    const asked = said("claude/mice", { EVENT: "workflow_dispatch" })
    expect(JSON.parse(asked.browsers)).not.toEqual([])
  })

  it("takes more machines for more tests", () => {
    git("switch", "-qc", "claude/mice")
    change("src/outside/town/sim/bags.ts")
    const few = said("claude/mice")
    const { units, browsers } = said("claude/mice", {
      EVENT: "workflow_dispatch",
    })
    expect(JSON.parse(units).length).toBeGreaterThan(
      JSON.parse(few.units).length,
    )
    expect(JSON.parse(browsers)[0]).toBe(`1/${JSON.parse(browsers).length}`)
  })
})
