import { afterEach, describe, expect, it, vi } from "vitest"

const loadMain = async (search: string, startSpotter: () => unknown) => {
  vi.resetModules()
  vi.doMock("@/src/spotterGame", () => ({ startSpotter }))
  vi.stubGlobal("window", { location: { search } })
  await import("@/main")
}

describe("main", () => {
  afterEach(() => {
    vi.doUnmock("@/src/spotterGame")
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  // Older links had ?new for the inn and ?event for others, which are gone.
  it.each(["", "?new", "?event=diner", "?event=spotter&e2e=1"])(
    "starts the game with %j",
    async (search) => {
      const consoleError = vi.spyOn(console, "error").mockReturnValue()
      const startSpotter = vi.fn()
      await loadMain(search, startSpotter)
      await vi.waitFor(() => expect(startSpotter).toHaveBeenCalledOnce())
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
