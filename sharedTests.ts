import { globSync, readFileSync } from "node:fs"

/** Folders with tests of rules and of drawing, which need no page and no save. */
const FOLDERS = "test/{sim,render,outside,shared}/**/*.test.ts"
/** Tests of the screen, of links and of sessions change too much around them. */
const NOT_IN = /\/(ui|session|net|save)\//

/** What changes something for all files that come after it. */
const CHANGES = /\bvi\.|\bglobalThis\b|\bprocess\.env\b|@vitest-environment/

/** Whether a test file leaves the game as it found it, by its code. */
export const canShare = (code: string): boolean => !CHANGES.test(code)

const filesOf = (glob: string) =>
  globSync(glob).map((file) => file.replaceAll("\\", "/"))

/**
 * The test files that can run one after another in the same copy of the game. All others get
 * one of their own, and loading it takes longer than most of the tests do.
 */
export const sharedTests = (): string[] =>
  filesOf(FOLDERS)
    .filter((file) => !NOT_IN.test(file))
    .filter((file) => canShare(readFileSync(file, "utf8")))

export const ownTests = (): string[] => {
  const shared = new Set(sharedTests())
  return filesOf("test/**/*.test.{ts,tsx}").filter((file) => !shared.has(file))
}
