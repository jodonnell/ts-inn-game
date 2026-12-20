import { afterEach, describe, expect, it, vi } from "vitest"

const loadMain = async (search: string, startGame: () => unknown) => {
  vi.resetModules()
  vi.doMock("@/src/newGame", () => ({ startGame }))
  vi.stubGlobal("window", { location: { search } })
  await import("@/main")
}

describe("main", () => {
  afterEach(() => {
    vi.doUnmock("@/src/newGame")
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  // Older links had ?new for this game, and ?old for one that is gone.
  it.each(["", "?new", "?old", "?old&e2e=1"])(
    "starts the game with %j",
    async (search) => {
      const consoleError = vi.spyOn(console, "error").mockReturnValue()
      const startGame = vi.fn()
      await loadMain(search, startGame)
      await vi.waitFor(() => expect(startGame).toHaveBeenCalledOnce())
      expect(consoleError).not.toHaveBeenCalled()
    },
  )

  it("reports a game that fails to start", async () => {
    const error = new Error("no graphics")
    const consoleError = vi.spyOn(console, "error").mockReturnValue()
    await loadMain("", () => {
      throw error
    })
    await vi.waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith("Failed to start game:", error),
    )
  })
})
