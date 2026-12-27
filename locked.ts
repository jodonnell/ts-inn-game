import { fileURLToPath } from "node:url"
import type { Plugin } from "vite"

const isPlain = (thing: object) => {
  const kind: unknown = Object.getPrototypeOf(thing)
  return kind === Object.prototype || kind === Array.prototype || kind === null
}

/** The same, which can't be written to any more, nor can any list or record within it. */
export const locked = <T>(thing: T): T => {
  if (typeof thing !== "object" || thing === null) return thing
  if (Object.isFrozen(thing) || !isPlain(thing)) return thing
  Object.freeze(thing)
  Object.values(thing).forEach(locked)
  return thing
}

/** A constant that a file exports, as it is once its types are gone. */
const EXPORTED = /^export const (\w+) = /gm

/**
 * Has tests fail that write to what the rules go by, such as the settings or the plan of the
 * inn. Many run one after another in the same copy of the game (see sharedTests.ts), and the
 * next would go by what the last one wrote. Not a setup file: then a change of any rule would
 * run all tests.
 */
export const lockedRules = (): Plugin => ({
  name: "locked-rules",
  enforce: "post",
  apply: () => process.env.VITEST !== undefined,
  transform: (code, id) => {
    if (!/\/src\/([^?]*\/)?sim\/[^?]*\.ts$/.test(id)) return null
    const names = [...code.matchAll(EXPORTED)].map(([, name]) => name)
    if (names.length === 0) return null
    const from = JSON.stringify(fileURLToPath(import.meta.url))
    return {
      code: `${code}\nimport * as __locked__ from ${from}; [${names.join()}].forEach((each) => __locked__.locked(each));`,
      map: null,
    }
  },
})
