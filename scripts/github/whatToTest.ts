import { execFileSync } from "node:child_process"
import { partOf, type Part } from "./parts.ts"

/*
 * Says which tests a push needs, for .github/workflows/tests.yml, and on how many machines:
 * by the files that are changed since what it builds on. The browser tests, which take most of
 * the time, only run when somebody asks for a run, as before a deploy: a push has none.
 *
 * A branch is compared with main, and not with its last push: that one's run may have
 * failed, or have been cancelled by this one. Or it is compared with combat, if it was made
 * from that: combat is so far from main that all would run each time. Both of them run
 * all unit tests themselves, so what a branch builds on has had those.
 */

/** Where finished work comes together, the main one first. */
const BASES = ["main", "combat"]

const git = (...args: string[]) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim()

const isSo = (...args: string[]) => {
  try {
    git(...args)
    return true
  } catch {
    return false
  }
}
/** Whether all of one commit is in another. */
const isIn = (one: string, other: string) =>
  isSo("merge-base", "--is-ancestor", one, other)

const changedSince = (range: readonly string[]) =>
  git("diff", "--name-only", "--no-renames", ...range)
    .split("\n")
    .filter(Boolean)

/** Whether a branch was made from this one, and not from main, and has something of its own. */
const isMadeFrom = (base: string) =>
  isSo("rev-parse", "--verify", `origin/${base}`) &&
  !isIn("HEAD", `origin/${base}`) &&
  !isIn(git("merge-base", "HEAD", `origin/${base}`), "origin/main")

const choose = (): Readonly<{ part: Part; since: string }> => {
  const { EVENT, GITHUB_REF = "", BEFORE = "" } = process.env
  const branch = GITHUB_REF.replace("refs/heads/", "")
  if (EVENT === "workflow_dispatch") return { part: "all", since: "ever" }
  if (BASES.includes(branch)) {
    const isKnown = isSo("cat-file", "-e", `${BEFORE}^{commit}`)
    const isDocs = isKnown && partOf(changedSince([BEFORE, "HEAD"])) === "none"
    return { part: isDocs ? "none" : "all", since: BEFORE }
  }
  const [main, ...others] = BASES
  const base = others.find(isMadeFrom) ?? main
  return {
    part: partOf(changedSince([`origin/${base}...HEAD`])),
    since: `origin/${base}`,
  }
}

/** On so many machines, each named as Vitest and Playwright name a part of all tests. */
const shards = (count: number) =>
  JSON.stringify(Array.from({ length: count }, (_, i) => `${i + 1}/${count}`))

const { part, since } = choose()
const isSmall = part === "outside"
const isAskedFor = process.env.EVENT === "workflow_dispatch"
console.log(`part=${part}
since=${since}
units=${shards(isSmall ? 2 : 5)}
browsers=${shards(isAskedFor ? 4 : 0)}`)
