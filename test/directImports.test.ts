import { expect, it } from "vitest"
import { withDirectImports } from "@/directImports"

it("takes what a file imports out of its module once, on the same line", () => {
  const code = [
    'import { a, b as c } from "./one";',
    'import { d } from "@/src/two";',
    "export const f = () => a(c, d);",
  ]
  expect(withDirectImports(code.join("\n")).split("\n")).toEqual([
    'import * as __direct_0__ from "./one"; const { a, b: c } = __direct_0__;',
    'import * as __direct_1__ from "@/src/two"; const { d } = __direct_1__;',
    code[2],
  ])
})

it("leaves all other imports as they are", () => {
  const code = [
    'import "./effects";',
    'import React from "react";',
    'import * as THREE from "three";',
    'export { a } from "./one";',
    'const text = "import { a } from it";',
  ].join("\n")
  expect(withDirectImports(code)).toBe(code)
})
