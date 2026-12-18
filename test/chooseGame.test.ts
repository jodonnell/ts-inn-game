import { describe, expect, it } from "vitest"
import { chooseGame } from "@/src/chooseGame"

describe("chooseGame", () => {
  it.each(["", "?e2e=1", "?e2e=1&fixture=new", "?renewed"])(
    "starts the old game for %j",
    (search) => {
      expect(chooseGame(search)).toBe("old")
    },
  )

  it.each(["?new", "?new=1", "?new&e2e", "?e2e=1&new"])(
    "starts the new game for %j",
    (search) => {
      expect(chooseGame(search)).toBe("new")
    },
  )
})
