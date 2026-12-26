import { describe, expect, it } from "vitest"
import type { Scene } from "three"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { PAN, trayIdsOf } from "@/src/sim/cooking"
import type { GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { shownIn } from "./looking"
import { builtOnce, find, game } from "./shownInn"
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
    const LONG = takes + (burnsAfter ?? 60) + 1
    const seenAfter = (minutes: number) => {
      const since = 5000 - stepsIn(minutes, CONFIG)
      return seen({ kitchen: { opensOn: 0, [course]: since } }).filter((name) =>
        name.startsWith(`${course}: `),
      )
    }
    expect(seenAfter(1)).toEqual([`${course}: raw`])
    expect(seenAfter(takes + 1)).toEqual([`${course}: good`])
    const is = burnsAfter === null ? "good" : "burnt"
    expect(seenAfter(LONG)).toEqual([`${course}: ${is}`])
    expect(seen().some((name) => name.startsWith(course))).toBe(false)
  })

  it("has the trays on their shelf that are nowhere else", () => {
    const onShelf = (trays: GameState["trays"]) =>
      seen({ trays }).filter((name) => name.endsWith("on its shelf")).length
    expect(onShelf({})).toBe(others.length + 2)
    const held = { kind: "carried", by: "ann" } as const
    expect(onShelf({ [first]: held })).toBe(others.length + 1)
  })

  it("has those in the sink that are to be washed up", () => {
    const inSink = (sink?: number) =>
      seen({ kitchen: { opensOn: 0, ...(sink && { sink }) } }).filter((name) =>
        name.endsWith("in the sink"),
      ).length
    expect([inSink(), inSink(1), inSink(2)]).toEqual([0, 1, 2])
  })

  it("has those on the rack that were", () => {
    const onRack = (rack?: number) =>
      seen({ kitchen: { opensOn: 0, ...(rack && { rack }) } }).filter((name) =>
        name.endsWith("on the rack"),
      ).length
    expect([onRack(), onRack(1), onRack(2)]).toEqual([0, 1, 2])
  })

  it("shows a tray in hand or on the floor with all that is on it", () => {
    const partsOf = (trays: GameState["trays"], id: string) =>
      seen({ trays }).filter((name) => name === id).length
    const held = { kind: "carried", by: "ann" } as const
    const { x, y } = entrance
    const lying = { kind: "floor", x, y } as const
    for (const at of [held, lying]) {
      expect(partsOf({ [first]: at }, first)).toBe(1)
      expect(
        partsOf({ [first]: { ...at, toast: "good", since: 0 } }, first),
      ).toBe(2)
      const both = { ...at, toast: "burnt", eggs: "good", since: 0 } as const
      expect(partsOf({ [second]: both }, second)).toBe(3)
      expect(partsOf({ [first]: { ...at, used: true } }, first)).toBe(2)
      // It steams while it is hot.
      expect(partsOf({ [second]: { ...both, since: 4990 } }, second)).toBe(4)
    }
  })

  it("has the pan on the cooker, unless somebody has taken it from there", () => {
    const { x, y } = entrance
    const lying = { kind: "floor", x, y } as const
    const pansIn = (trays: GameState["trays"]) => {
      const names = seen({ trays })
      return ["pan on the cooker", PAN].map(
        (name) => names.filter((each) => each === name).length,
      )
    }
    expect(pansIn({})).toEqual([1, 0])
    expect(pansIn({ [PAN]: lying })).toEqual([0, 1])
    const full = { ...lying, eggs: "burnt", since: 1 } as const
    expect(pansIn({ [PAN]: full })).toEqual([0, 2])
    // It is no tray, nor is there one less on the shelf.
    expect(
      seen({ trays: { [PAN]: full } }).filter((name) =>
        name.endsWith("on its shelf"),
      ),
    ).toHaveLength(trayIdsOf(CONFIG).length)
  })

  it("has them hold it before them with both hands, wherever they look", () => {
    const { scene, show } = inn()
    const held = { [first]: { kind: "carried", by: "ann" } } as const
    const start = game({ ann: entrance }, { kitchen: { opensOn: 0 } })
    const tile = CONFIG.unitsPerTile
    let [step, place] = [
      5000,
      { x: entrance.x - tile, y: entrance.y - tile } as Place,
    ]
    const now = (): GameState => ({
      ...{ ...start, step, trays: held, players: [{ id: "ann", place }] },
    })
    // Round in a square
    const ways = [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 0, y: -1 },
    ]
    for (const { x, y } of ways) {
      for (let i = 0; i < 10; i += 1) {
        const previous = now()
        const by = CONFIG.playerSpeed
        ;[step, place] = [
          step + 1,
          { x: place.x + x * by, y: place.y + y * by },
        ]
        show({ previous, current: now(), alpha: 1 }, "ann")
      }
      const tray = find(scene, first).position
      const ann = find(scene, "ann").position
      expect(Math.sign(Math.round(4 * (tray.x - ann.x))) + 0).toBe(x)
      expect(Math.sign(Math.round(4 * (tray.z - ann.z))) + 0).toBe(y)
      expect(tray.y).toBeGreaterThan(0.4)
      expect(tray.y).toBeLessThan(0.9)
    }
  })
})
