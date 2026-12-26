import { describe, expect, it } from "vitest"
import { Box3, type Mesh, type Scene, type ShaderMaterial } from "three"
import { areaOf } from "@/src/render/areas"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { PAN, trayIdsOf } from "@/src/sim/cooking"
import { freeOnPass } from "@/src/sim/pass"
import type { GameState, Kitchen } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { quietInn as world } from "../quietInn"
import { COUNTER } from "@/src/render/kitchen"
import { shownIn } from "../shared/render/looking"
import { builtOnce, find, game } from "./shownInn"
import { still } from "./still"

/*
 * What is seen of breakfast in the kitchen, and on its trays. What is being made there is in
 * frying.test.ts.
 */

const { entrance } = world.rooms[world.kitchen!].markers
const [first, second, ...others] = trayIdsOf(CONFIG)
const inn = builtOnce()

const seen = (change: Partial<GameState> = {}) => {
  const { scene, show } = inn()
  const start = game({ ann: entrance }, { kitchen: { opensOn: 0 } })
  show(still({ ...start, step: 5000, ...change }), "ann")
  return shownIn(scene as Scene)
}

/** How much of a shape is drawn. */
const drawnOf = ({ geometry }: Mesh) => geometry.drawRange.count

describe("the kitchen", () => {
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

  it("has them lie in the water, with more foam for each", () => {
    const { scene } = inn()
    const { x, z, width } = areaOf(
      world.rooms[world.kitchen!].furniture.find(
        ({ kind }) => kind === "sink",
      )!,
      CONFIG,
    )
    const foam = [1, 2, 3].map((sink) => {
      seen({ kitchen: { opensOn: 0, sink } })
      const tray = new Box3().setFromObject(
        find(scene, `tray ${sink} in the sink`),
      )
      expect(tray.min.x).toBeGreaterThan(x)
      expect(tray.max.x).toBeLessThan(x + width)
      expect(tray.min.z).toBeGreaterThan(z)
      // Flat, or nearly
      expect(tray.max.y - tray.min.y).toBeLessThan(0.15)
      return drawnOf(find(scene, "foam on the water") as Mesh)
    })
    expect(foam[0]).toBeGreaterThan(0)
    expect(foam).toEqual([...new Set(foam)].toSorted((a, b) => a - b))
    expect(seen()).not.toContain("foam on the water")
  })

  it("has as much food on the counter as is left, up to a full basket and carton", () => {
    const { scene } = inn()
    const drawn = (left?: Kitchen["left"]) => {
      const names = seen({ kitchen: { opensOn: 0, ...(left && { left }) } })
      return ["slices of bread", "eggs in their carton"].map((name) =>
        names.includes(name) ? drawnOf(find(scene, name) as Mesh) : 0,
      )
    }
    const [bread, eggs] = drawn({ toast: 1, eggs: 1 })
    expect(bread).toBeGreaterThan(0)
    expect(eggs).toBeGreaterThan(0)
    expect(drawn({ toast: 3, eggs: 0 })).toEqual([3 * bread, 0])
    expect(drawn({ toast: 0, eggs: 4 })).toEqual([0, 4 * eggs])
    const full = drawn()
    expect(drawn({ toast: 100, eggs: 100 })).toEqual(full)
    expect(full[0]).toBeGreaterThan(6 * bread)
    expect(full[1]).toBeGreaterThan(6 * eggs)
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
    }
  })

  it("shows a tray on the pass up on it, and not on the floor", () => {
    const heightOf = (at: GameState["trays"][string]) => {
      const { scene, show } = inn()
      const start = game({ ann: entrance }, { kitchen: { opensOn: 0 } })
      show(still({ ...start, step: 5000, trays: { [first]: at } }), "ann")
      return find(scene as Scene, first).position.y
    }
    const { x, y } = entrance
    const onFloor = heightOf({ kind: "floor", x, y })
    const ready = heightOf(freeOnPass(world, { trays: {} }, CONFIG)!)
    expect(ready - onFloor).toBeCloseTo(COUNTER)
  })

  describe("the steam of a meal", () => {
    const COLD = stepsIn(CONFIG.breakfast.coldAfter, CONFIG)
    const { x, y } = entrance
    const steamOf = (tray: GameState["trays"][string], isCalm = false) => {
      const { scene, show } = inn()
      const start = game({ ann: entrance }, { kitchen: { opensOn: 0 } })
      const trays = { [first]: tray }
      show(still({ ...start, step: 5000, trays }), "ann", isCalm)
      const steam = find(scene, `steam of ${first}`) as Mesh
      const { uThick, uGone } = (steam.material as ShaderMaterial).uniforms
      return {
        thick: steam.visible ? (uThick.value as number) : 0,
        ...{ gone: uGone.value as number, at: steam.position.clone() },
        tray: find(scene, first).position.clone(),
      }
    }
    const held = { kind: "carried", by: "ann" } as const
    const lying = { kind: "floor", x, y } as const
    const hot = { toast: "good", eggs: "good" } as const

    it("gets less and less, and stops as it is cold", () => {
      for (const at of [held, lying]) {
        const after = (steps: number) =>
          steamOf({ ...at, ...hot, since: 5000 - steps })
        const thick = [0, COLD / 3, (2 * COLD) / 3, COLD - 2].map(
          (steps) => after(steps).thick,
        )
        expect(thick).toEqual(thick.toSorted((one, other) => other - one))
        expect(new Set(thick).size).toBe(thick.length)
        expect(thick[3]).toBeGreaterThan(0)
        expect(after(COLD).thick).toBe(0)
        const { at: over, tray } = after(10)
        expect(Math.hypot(over.x - tray.x, over.z - tray.z)).toBeLessThan(0.3)
        expect(over.y).toBeGreaterThan(tray.y)
        expect(over.y).toBeLessThan(tray.y + 0.3)
      }
    })

    it("moves, but not with reduced motion", () => {
      const tray = { ...held, ...hot, since: 4990 }
      expect(steamOf(tray).gone).toBeGreaterThan(0)
      expect(steamOf(tray, true).gone).toBe(0)
      expect(steamOf(tray, true).thick).toBeGreaterThan(0)
    })

    it("isn't there without food, nor over the pan", () => {
      expect(steamOf(held).thick).toBe(0)
      const names = seen({
        trays: { [PAN]: { ...lying, eggs: "burnt", since: 4999 } },
      })
      expect(names.filter((name) => name.startsWith("steam"))).toEqual([])
    })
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
