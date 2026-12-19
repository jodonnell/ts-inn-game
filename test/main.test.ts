import { afterEach, describe, expect, it, vi } from "vitest"

const loadMain = async (search: string) => {
  const startOldGame = vi.fn(() => Promise.resolve())
  const startNewGame = vi.fn()
  const loaded: string[] = []

  vi.resetModules()
  vi.doMock("@/src/old/game/bootstrap", () => {
    loaded.push("old")
    return { startGame: startOldGame }
  })
  vi.doMock("@/src/newGame", () => {
    loaded.push("new")
    return { startGame: startNewGame }
  })
  vi.stubGlobal("window", { location: { search } })

  await import("@/main")

  return { loaded, startOldGame, startNewGame }
}

describe("main", () => {
  afterEach(() => {
    vi.doUnmock("@/src/old/game/bootstrap")
    vi.doUnmock("@/src/newGame")
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("loads and starts only the old game with ?old", async () => {
    const { loaded, startOldGame } = await loadMain("?old&e2e=1")

    await vi.waitFor(() => expect(startOldGame).toHaveBeenCalledOnce())
    expect(loaded).toEqual(["old"])
  })

  it("loads and starts only the new game by default", async () => {
    const { loaded, startNewGame } = await loadMain("?e2e")

    await vi.waitFor(() => expect(startNewGame).toHaveBeenCalledOnce())
    expect(loaded).toEqual(["new"])
  })

  it("reports a game that fails to start", async () => {
    const error = new Error("no graphics")
    const consoleError = vi.spyOn(console, "error").mockReturnValue()
    vi.resetModules()
    vi.doMock("@/src/old/game/bootstrap", () => ({
      startGame: () => Promise.reject(error),
    }))
    vi.stubGlobal("window", { location: { search: "?old" } })

    await import("@/main")

    await vi.waitFor(() =>
      expect(consoleError).toHaveBeenCalledWith("Failed to start game:", error),
    )
  })
})
