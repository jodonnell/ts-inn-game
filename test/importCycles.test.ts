import { existsSync, globSync, readFileSync, statSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { expect, it } from "vitest"
import ts from "typescript"

/*
 * No file of src/ may import itself by way of others, or none of them can be
 * understood, or moved, without all the rest. Types don't count, as they are gone
 * once the game runs.
 */

const ROOT = join(import.meta.dirname, "..")

const fileOf = (path: string) =>
  ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
    .map((end) => path + end)
    .find((file) => existsSync(file) && statSync(file).isFile())

const isOnlyTypes = (
  node: ts.ImportDeclaration | ts.ExportDeclaration,
): boolean => {
  if (ts.isExportDeclaration(node)) return node.isTypeOnly
  const { importClause } = node
  if (!importClause) return false
  if (importClause.isTypeOnly) return true
  const { name, namedBindings } = importClause
  return (
    !name &&
    namedBindings !== undefined &&
    ts.isNamedImports(namedBindings) &&
    namedBindings.elements.every((element) => element.isTypeOnly)
  )
}

/** The files of the game that a file can't run without. */
const importsOf = (file: string): string[] => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  )
  return source.statements.flatMap((node) => {
    if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node))
      return []
    const from = node.moduleSpecifier
    if (!from || !ts.isStringLiteral(from) || isOnlyTypes(node)) return []
    const { text } = from
    if (!text.startsWith(".") && !text.startsWith("@/")) return []
    const path = text.startsWith("@/")
      ? join(ROOT, text.slice(2))
      : join(dirname(file), text)
    return fileOf(path) ?? []
  })
}

/** The first way found from a file back to itself, or null if there is none. */
const findCycle = (files: readonly string[]): string[] | null => {
  const done = new Set<string>()
  const follow = (file: string, way: readonly string[]): string[] | null => {
    const at = way.indexOf(file)
    if (at !== -1) return [...way.slice(at), file]
    if (done.has(file)) return null
    for (const next of importsOf(file)) {
      const cycle = follow(next, [...way, file])
      if (cycle) return cycle
    }
    done.add(file)
    return null
  }
  for (const file of files) {
    const cycle = follow(file, [])
    if (cycle) return cycle
  }
  return null
}

it("has no files that import each other in a circle", () => {
  const files = globSync("src/**/*.{ts,tsx}", { cwd: ROOT })
  expect(files.length).toBeGreaterThan(0)
  const cycle = findCycle(files.map((file) => join(ROOT, file)))
  expect(cycle?.map((file) => relative(ROOT, file)) ?? null).toBeNull()
})
