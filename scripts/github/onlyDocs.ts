import { readFileSync } from "node:fs"

/*
 * Says whether a push needs its tests run, by the files it changes, one on each line of
 * the input. Docs, and what is there for Claude, change nothing of the game or its tests.
 */

const DOCS = /^(docs|\.claude)\/|\.(md|org)$/

const files = readFileSync(0, "utf8").split("\n").filter(Boolean)
console.log(`needsTests=${files.some((file) => !DOCS.test(file))}`)
