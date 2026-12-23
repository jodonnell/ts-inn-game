import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

let folder: string
let log: string
let children: ChildProcess[] = []

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "in-turn-"))
  log = join(folder, "log")
  writeFileSync(log, "")
})
afterEach(() => {
  // One that waits for ever would outlive the test, with all it started.
  for (const { pid, exitCode, signalCode } of children)
    if (pid && exitCode === null && signalCode === null)
      process.kill(-pid, "SIGKILL")
  children = []
  rmSync(folder, { recursive: true, force: true })
})

/** Runs a shell command in turn, with queues of the test's own. */
const run = (options: string[], command: string, ...rest: string[]) => {
  const child = spawn(
    "sh",
    ["scripts/in-turn.sh", ...options, "sh", "-c", command, "sh", ...rest],
    {
      env: { ...process.env, IN_TURN_LOCK: join(folder, "lock"), LOG: log },
      detached: true,
    },
  )
  children.push(child)
  let said = ""
  child.stderr.on("data", (data) => (said += String(data)))
  const done = new Promise<{ code: number | null; said: string }>((resolve) =>
    child.on("close", (code) => resolve({ code, said })),
  )
  return { done, stop: () => child.kill("SIGKILL") }
}

const inTurn = (command: string, ...rest: string[]) => run([], command, ...rest)
const quickInTurn = (command: string, ...rest: string[]) =>
  run(["--quick"], command, ...rest)

const logged = () => readFileSync(log, "utf8").split("\n").filter(Boolean)

const untilLogged = async (line: string) => {
  while (!logged().includes(line))
    await new Promise((resolve) => setTimeout(resolve, 10))
}

describe("in-turn.sh", () => {
  it("starts a command only when the one before it is done", async () => {
    const release = join(folder, "release")
    const first = inTurn(
      'echo "first starts" >> "$LOG"; until [ -e "$1" ]; do sleep 0.02; done; echo "first ends" >> "$LOG"',
      release,
    )
    await untilLogged("first starts")
    const second = inTurn('echo "second starts" >> "$LOG"')
    // Time for the second to start, if nothing held it back.
    await new Promise((resolve) => setTimeout(resolve, 300))
    writeFileSync(release, "")
    await first.done
    const { said } = await second.done
    expect(logged()).toEqual(["first starts", "first ends", "second starts"])
    expect(said).toMatch(/waiting/i)
  })

  it("passes on the arguments and how the command ended", async () => {
    const { code, said } = await inTurn(
      'echo "$1" >> "$LOG"; exit 3',
      "two words",
    ).done
    expect(code).toBe(3)
    expect(logged()).toEqual(["two words"])
    expect(said).not.toMatch(/waiting/i)
  })

  it("lets a quick command go beside a long one, but not beside another quick one", async () => {
    const release = join(folder, "release")
    const untilReleased = 'until [ -e "$1" ]; do sleep 0.02; done'
    const long = inTurn(
      `echo "long starts" >> "$LOG"; ${untilReleased}`,
      release,
    )
    await untilLogged("long starts")
    const quick = quickInTurn(
      `echo "quick starts" >> "$LOG"; ${untilReleased}; echo "quick ends" >> "$LOG"`,
      release,
    )
    await untilLogged("quick starts")
    const nextQuick = quickInTurn('echo "next quick starts" >> "$LOG"')
    // Time for it to start, if nothing held it back.
    await new Promise((resolve) => setTimeout(resolve, 300))
    writeFileSync(release, "")
    await Promise.all([long.done, quick.done])
    const { said } = await nextQuick.done
    expect(logged()).toEqual([
      "long starts",
      "quick starts",
      "quick ends",
      "next quick starts",
    ])
    expect(said).toMatch(/waiting/i)
  })

  it.each([
    { outer: "", inner: "" },
    { outer: "--quick", inner: "--quick" },
    { outer: "", inner: "--quick" },
    { outer: "--quick", inner: "" },
  ])(
    "doesn't wait for itself, when a run in turn ($outer) starts another ($inner)",
    async ({ outer, inner }) => {
      const { code, said } = await run(
        outer ? [outer] : [],
        `sh scripts/in-turn.sh ${inner} sh -c 'echo "inner runs" >> "$LOG"; exit 3'`,
      ).done
      expect(logged()).toEqual(["inner runs"])
      expect(code).toBe(3)
      expect(said).not.toMatch(/waiting/i)
    },
  )

  it("doesn't wait for a quick turn within a long one, which has its turn", async () => {
    const release = join(folder, "release")
    const quick = quickInTurn(
      'echo "quick starts" >> "$LOG"; until [ -e "$1" ]; do sleep 0.02; done',
      release,
    )
    await untilLogged("quick starts")
    await inTurn(
      `sh scripts/in-turn.sh --quick sh -c 'echo "inner runs" >> "$LOG"'`,
    ).done
    expect(logged()).toEqual(["quick starts", "inner runs"])
    writeFileSync(release, "")
    await quick.done
  })

  it("ends a command that is stopped, rather than letting it go on beside the next", async () => {
    const release = join(folder, "release")
    const first = inTurn(
      'echo "first starts" >> "$LOG"; until [ -e "$1" ]; do sleep 0.02; done; echo "first goes on" >> "$LOG"',
      release,
    )
    await untilLogged("first starts")
    first.stop()
    await inTurn('echo "second starts" >> "$LOG"').done
    writeFileSync(release, "")
    // Time for the first to go on, if it still could.
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(logged()).toEqual(["first starts", "second starts"])
  })

  it("waits for what a stopped command left running", async () => {
    const release = join(folder, "release")
    const first = inTurn(
      `sh -c 'echo "part starts" >> "$LOG"; until [ -e "$1" ]; do sleep 0.02; done; echo "part ends" >> "$LOG"' sh "$1"; true`,
      release,
    )
    await untilLogged("part starts")
    first.stop()
    const second = inTurn('echo "second starts" >> "$LOG"')
    // Time for the second to start, if nothing held it back.
    await new Promise((resolve) => setTimeout(resolve, 300))
    writeFileSync(release, "")
    await second.done
    expect(logged()).toEqual(["part starts", "part ends", "second starts"])
  })

  it("takes its turn from any folder, for scripts kept outside the game", () => {
    const game = join(folder, "game")
    mkdirSync(game)
    execFileSync("git", ["init", "-q", game])
    copyFileSync("scripts/in-turn.sh", join(game, "in-turn.sh"))
    const env = { ...process.env }
    delete env.IN_TURN_LOCK
    delete env.IN_TURN_HELD
    const said = execFileSync(
      "sh",
      [join(game, "in-turn.sh"), "sh", "-c", 'echo "$IN_TURN_HELD"'],
      { cwd: folder, env, encoding: "utf8", stdio: "pipe" },
    )
    expect(said).toMatch(/game\/\.git\/in-turn\.lock\n$/)
  })
})
