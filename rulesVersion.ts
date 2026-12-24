import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

/*
 * Two windows only play together if both have the same rules, and send each other the
 * same. So they compare a version that follows from the files with those: nobody has to
 * raise it, and it never clashes in a merge. vite.config.ts builds it in.
 */

/** Where the rules are, what is sent, and what each window makes of it. */
const FOLDERS = ["src/sim", "src/net", "src/session"] as const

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
    FOLDERS.flatMap((folder) =>
      readdirSync(join(root, folder), { recursive: true, encoding: "utf8" })
        .filter((name) => /\.tsx?$/.test(name))
        .map((name) => ({
          path: `${folder}/${name}`,
          text: readFileSync(join(root, folder, name), "utf8"),
        })),
    ),
  )
}
