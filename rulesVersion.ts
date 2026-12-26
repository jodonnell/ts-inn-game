import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { areaIn } from "./areas"

/*
 * Two windows only play together if both have the same rules, and send each other the
 * same. So they compare a version that follows from the files with those: nobody has to
 * raise it, and it never clashes in a merge. vite.config.ts builds it in.
 */

/** Where the rules are, what is sent, and what each window makes of it, in each area. */
const FOLDERS = ["sim", "net", "session"]

/** Whether both have to have the same of it, by its path from the root. */
export const isOfRules = (path: string): boolean => {
  const [top, ...rest] = path.replaceAll("\\", "/").split("/")
  const [folder] = areaIn(rest.join("/")).path.split("/")
  return top === "src" && FOLDERS.includes(folder) && /\.tsx?$/.test(path)
}

type File = Readonly<{ path: string; text: string }>

/** The same on every computer, whatever its slashes, its line ends and its order. */
export const versionOf = (files: readonly File[]): string => {
  const all = files
    .map(({ path, text }) => [
      path.replaceAll("\\", "/"),
      text.replaceAll("\r\n", "\n"),
    ])
    .toSorted(([one], [other]) => (one < other ? -1 : 1))
  return createHash("sha256")
    .update(JSON.stringify(all))
    .digest("hex")
    .slice(0, 12)
}

/** That of the game as its files are now. */
export const rulesVersion = (): string => {
  const root = fileURLToPath(new URL(".", import.meta.url))
  return versionOf(
    readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" })
      .map((name) => `src/${name}`)
      .filter(isOfRules)
      .map((path) => ({ path, text: readFileSync(join(root, path), "utf8") })),
  )
}
