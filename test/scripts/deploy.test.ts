import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

let folder: string
let inn: string

/** A git that knows nothing of whose computer this is, nor of the repository it is in. */
const env = () => ({
  PATH: `${join(folder, "bin")}:${process.env.PATH}`,
  HOME: folder,
  GIT_CONFIG_NOSYSTEM: "1",
  ...{ GIT_AUTHOR_NAME: "ann", GIT_AUTHOR_EMAIL: "ann@example.com" },
  ...{ GIT_COMMITTER_NAME: "ann", GIT_COMMITTER_EMAIL: "ann@example.com" },
})
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: inn, env: env(), stdio: "pipe" })
    .toString()
    .trim()

/** Has `npm run build` do this instead. */
const buildIs = (script: string) =>
  writeFileSync(join(folder, "bin", "npm"), `#!/bin/sh\n${script}\n`, {
    mode: 0o755,
  })
const BUILDS =
  "mkdir -p dist/assets && echo built > dist/index.html && echo new > dist/assets/new.js"

const deploy = () =>
  spawnSync("sh", ["scripts/deploy.sh"], { cwd: inn, env: env() }).status
const live = (file: string) => git("show", `origin/deploy:${file}`)

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "deploy-"))
  inn = join(folder, "inn")
  for (const each of ["bin", "inn/scripts", "inn/assets", "inn/dist/assets"])
    mkdirSync(join(folder, each), { recursive: true })
  copyFileSync("scripts/deploy.sh", join(inn, "scripts/deploy.sh"))
  writeFileSync(join(inn, ".gitignore"), "dist\n")
  writeFileSync(join(inn, "index.html"), "source")
  writeFileSync(join(inn, "assets/a.wav"), "sound")
  // What an earlier build has left.
  writeFileSync(join(inn, "dist/index.html"), "stale")
  writeFileSync(join(inn, "dist/assets/old.js"), "stale")
  git("init", "-q", "-b", "work")
  execFileSync("git", ["init", "-q", "--bare", join(folder, "origin")], {
    env: env(),
  })
  git("remote", "add", "origin", join(folder, "origin"))
  git("add", ".")
  git("commit", "-qm", "the game")
  git("push", "-q", "origin", "work:deploy")
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

describe("deploy.sh", () => {
  it("puts a build on the deploy branch and goes back to where it was", () => {
    buildIs(BUILDS)
    expect(deploy()).toBe(0)
    expect(live("index.html")).toBe("built")
    expect(live("assets/new.js")).toBe("new")
    expect(live("assets/a.wav")).toBe("sound")
    expect(git("branch", "--show-current")).toBe("work")
    expect(git("status", "--porcelain")).toBe("")
  })

  it("does so again over an earlier one", () => {
    buildIs(BUILDS)
    expect(deploy()).toBe(0)
    buildIs(BUILDS.replace("echo built", "echo later"))
    expect(deploy()).toBe(0)
    expect(live("index.html")).toBe("later")
  })

  it("leaves the live game alone if the build fails", () => {
    buildIs("exit 1")
    expect(deploy()).not.toBe(0)
    expect(live("index.html")).toBe("source")
    expect(git("branch", "--show-current")).toBe("work")
  })

  it("leaves the live game alone if not all tests pass", () => {
    buildIs(`[ "$2" != test:release ] || exit 1\n${BUILDS}`)
    expect(deploy()).not.toBe(0)
    expect(live("index.html")).toBe("source")
    expect(git("branch", "--show-current")).toBe("work")
  })

  it("doesn't start with something not yet committed", () => {
    buildIs(BUILDS)
    writeFileSync(join(inn, "index.html"), "half done")
    expect(deploy()).not.toBe(0)
    expect(live("index.html")).toBe("source")
    expect(git("status", "--porcelain")).toBe("M index.html")
  })

  it("goes back to where it was if it can't be pushed", () => {
    buildIs(BUILDS)
    git("remote", "set-url", "--push", "origin", join(folder, "nowhere"))
    expect(deploy()).not.toBe(0)
    expect(git("branch", "--show-current")).toBe("work")
    expect(git("status", "--porcelain")).toBe("")
  })
})
