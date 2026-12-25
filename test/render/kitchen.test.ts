import { describe, expect, it } from "vitest"
import type { Scene } from "three"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { trayIdsOf } from "@/src/sim/cooking"
import type { GameState } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { shownIn } from "./looking"
import { builtOnce, game } from "./shownInn"
import { still } from "./still"

/*
 * What is seen of breakfast in the kitchen, and on its trays.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const { cooks } = CONFIG.breakfast
const [first, second, ...others] = trayIdsOf(CONFIG)
const inn = builtOnce()

const seen = (change: Partial<GameState> = {}) => {
  const { scene, show } = inn()
  const start = game({ ann: entrance }, { kitchen: { opensOn: 0 } })
  show(still({ ...start, step: 5000, ...change }), "ann")
  return shownIn(scene as Scene)
}

describe("the kitchen", () => {
  it.each(["toast", "eggs"] as const)("shows how far the %s is", (course) => {
    const { takes, burnsAfter } = cooks[course]
    const seenAfter = (minutes: number) => {
      const since = 5000 - stepsIn(minutes, CONFIG)
      return seen({ kitchen: { opensOn: 0, [course]: since } }).filter((name) =>
        name.startsWith(`${course}: `),
      )
    }
    expect(seenAfter(1)).toEqual([`${course}: raw`])
    expect(seenAfter(takes + 1)).toEqual([`${course}: good`])
    expect(seenAfter(takes + burnsAfter + 1)).toEqual([`${course}: burnt`])
    expect(seen().some((name) => name.startsWith(course))).toBe(false)
  })

  it("has the trays on their shelf that are nowhere else", () => {
    const onShelf = (trays: GameState["trays"]) =>
      seen({ trays }).filter((name) => name.endsWith("on its shelf")).length
    expect(onShelf({})).toBe(others.length + 2)
    const held = { kind: "carried", by: "ann" } as const
    expect(onShelf({ [first]: held })).toBe(others.length + 1)
  })

  it("shows a tray in hand or on the floor with all that is on it", () => {
    const partsOf = (trays: GameState["trays"], id: string) =>
      seen({ trays }).filter((name) => name === id).length
    const held = { kind: "carried", by: "ann" } as const
    const { x, y } = entrance
    const lying = { kind: "floor", x, y } as const
    for (const at of [held, lying]) {
      expect(partsOf({ [first]: at }, first)).toBe(1)
      expect(partsOf({ [first]: { ...at, toast: "good" } }, first)).toBe(2)
      const both = { ...at, toast: "burnt", eggs: "good" } as const
      expect(partsOf({ [second]: both }, second)).toBe(3)
    }
  })
})
