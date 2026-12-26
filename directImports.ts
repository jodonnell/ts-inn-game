import type { Plugin } from "vite"

/** Imports of names alone, as they are once their types are gone, each on a line. */
const NAMED = /^import \{([^}\n]*)\} from ("[^"\n]*");$/gm

/** A file that takes what it imports out of its modules once, and not each time it is used. */
export const withDirectImports = (code: string): string => {
  let count = 0
  return code.replace(NAMED, (_, names: string, from: string) => {
    const module = `__direct_${count}__`
    count += 1
    const taken = names.replaceAll(" as ", ": ")
    return `import * as ${module} from ${from}; const {${taken}} = ${module};`
  })
}

/**
 * Makes the game run as fast in tests as it does for players. Vitest has each use of
 * something imported look it up in its module again, which takes a third of the time of a
 * step. All of it is there as a file begins, as no file of src/ imports itself by way of
 * others: see test/importCycles.test.ts.
 */
export const directImports = (): Plugin => ({
  name: "direct-imports",
  enforce: "post",
  apply: () => process.env.VITEST !== undefined,
  transform: (code, id) =>
    /\/src\/[^?]*\.tsx?$/.test(id) && !id.includes("/node_modules/")
      ? { code: withDirectImports(code), map: null }
      : null,
})
