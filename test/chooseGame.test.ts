import { describe, expect, it } from "vitest"
import { chooseGame } from "@/src/chooseGame"

describe("chooseGame", () => {
  it.each(["", "?e2e=1", "?e2e=1&fixture=old", "?older", "?new", "?new&e2e"])(
    "starts the new game for %j",
    (search) => {
      expect(chooseGame(search)).toBe("new")
    },
  )

  it.each(["?old", "?old=1", "?old&e2e", "?e2e=1&old"])(
    "starts the old game for %j",
    (search) => {
      expect(chooseGame(search)).toBe("old")
    },
  )
})
