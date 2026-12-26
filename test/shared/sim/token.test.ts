import { expect, it } from "vitest"
import { isToken } from "@/src/shared/sim/token"

it("knows an id that was made up from any other text", () => {
  expect(isToken("ABCDEFGHJKMNPQRSTUVWXYZ2")).toBe(true)
  for (const other of [
    ...["", "G1", "A".repeat(23), "A".repeat(25), "a".repeat(24)],
    ...["0".repeat(24), 5, null, undefined, ["A".repeat(24)]],
  ])
    expect(isToken(other)).toBe(false)
})
