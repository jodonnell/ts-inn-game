import { expect, it } from "vitest"
import { rulesVersion, versionOf } from "@/rulesVersion"
import { VERSION } from "@/src/net/hello"

const FILES = [
  { path: "src/sim/tick.ts", text: "walk" },
  { path: "src/net/hello.ts", text: "hello" },
]

it("is another once any file has changed, has another name, or is new", () => {
  const [tick, hello] = FILES
  const others = [
    [{ ...tick, text: "run" }, hello],
    [{ ...tick, path: "src/sim/tock.ts" }, hello],
    [...FILES, { path: "src/sim/goose.ts", text: "" }],
    [tick],
  ]
  const versions = [FILES, ...others].map(versionOf)
  expect(new Set(versions).size).toBe(versions.length)
})

it("is the same on every computer, in whatever order it lists its files", () => {
  const inWindows = FILES.map(({ path, text }) => ({
    path: path.replaceAll("/", "\\"),
    text,
  }))
  expect(versionOf(FILES.toReversed())).toBe(versionOf(FILES))
  expect(versionOf(inWindows)).toBe(versionOf(FILES))
})

it("is what a window says hello with", () => {
  expect(VERSION).toBe(rulesVersion())
  expect(VERSION).toMatch(/^[0-9a-f]{12}$/)
})
