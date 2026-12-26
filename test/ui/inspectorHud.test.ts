import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NEW_INSPECTOR } from "@/src/sim/inspector"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { hudOf } from "@/src/ui/hud"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"

/** Both in the lobby, clear of all there is to tap. */
const start = (changes: Partial<GameState> = {}): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
  const place = world.rooms.hallway.markers["lobby-door"]
  const x = place.x - 20 * CONFIG.unitsPerTile
  const players = game.players.map((player) => ({
    ...player,
    place: { ...place, x },
  }))
  const inspector = { ...NEW_INSPECTOR, place: { ...place, x } }
  return { ...game, guests: [], step: 500, players, inspector, ...changes }
}
const hudIn = (state: GameState) =>
  hudOf(world, { previous: state, current: state, alpha: 1 }, "ann", CONFIG)!

describe("the health inspector on screen", () => {
  const by = { kind: "inspector", id: "inspector" }

  it("is marked and hinted at, to be held up", () => {
    const hud = hudIn(start())
    expect(hud.tap).toEqual({ kind: "stallInspector" })
    expect(hud.marks).toContainEqual(by)
    const cups = { "cup-1": { kind: "carried", by: "ann" } } as const
    expect(hudIn(start({ cups })).tap).toEqual({ kind: "offerCoffee" })
  })

  it("has what they say over their head", () => {
    const { inspector } = start()
    const says = { line: "notesMud", since: 500 } as const
    const hud = hudIn(start({ inspector: { ...inspector!, says } }))
    expect(hud.saying).toMatchObject([{ by, line: "notesMud" }])
  })

  it("has a list for all to see, of what is found and where they go next", () => {
    const { inspector } = start()
    const lobby = hudIn(start()).inspecting
    expect(lobby).toEqual({ next: { place: "lobby" }, found: {} })
    const [room] = Object.keys(world.guestRooms)
    const [first] = Object.keys(world.rooms).filter((r) => world.rooms[r].can)
    const seen = ["lobby", first]
    const noted = ["mud:a", "mud:b", `web:${room}`]
    const further = { ...inspector!, seen, noted }
    const { next, found } = hudIn(start({ inspector: further })).inspecting!
    expect(found).toEqual({ mud: 2, web: 1 })
    expect(next).toHaveProperty("room")
    expect(hudIn(start({ inspector: null })).inspecting).toBeNull()
  })

  it("has the same of who looks at the inn for the bank, by another name", () => {
    const { inspector } = start()
    const bank = { ...inspector!, isFromBank: true } as const
    const theirs = hudIn(start({ inspector: bank })).inspecting!
    expect(theirs).toMatchObject({ found: {}, isFromBank: true })
    for (const locale of LOCALES) {
      const { inspecting } = createWords(locale)
      const [his, usual] = [theirs, { ...theirs, isFromBank: undefined }]
      expect(inspecting(his)).not.toBe(inspecting(usual))
      expect(inspecting(his)).toMatch(/bank|banco/)
    }
  })

  it("is followed by the news of what came of it, for a while", () => {
    const came = { day: 0, at: 500, found: { mud: 2 }, fine: 20 }
    const over = { inspector: null, inspections: [came] }
    expect(hudIn(start(over)).inspected).toEqual({
      found: { mud: 2 },
      fine: 20,
    })
    const later = 500 + 60 * CONFIG.stepsPerSecond
    expect(hudIn(start({ ...over, step: later })).inspected).toBeNull()
  })
})

describe.each(LOCALES)("the words for it in %s", (locale) => {
  const words = createWords(locale)
  it("tell what was found, how many, and the fine", () => {
    const list = words.inspected({ found: { mud: 2, web: 1 }, fine: 25 })
    expect(list).toMatch(/2/)
    expect(list).toMatch(/\$25/)
    const passed = words.inspected({ found: {}, fine: 0 })
    expect(passed).not.toMatch(/\$/)
    const next = words.inspecting({ next: { room: "3" }, found: { mud: 2 } })
    expect(next).toMatch(/3.*2/s)
    expect(words.inspecting({ next: null, found: {} })).not.toMatch(/undefined/)
  })
})
