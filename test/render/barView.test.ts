import { Vector3, type Object3D, type Scene, type SkinnedMesh } from "three"
import { describe, expect, it } from "vitest"
import { barStationsIn, glassAt, type Station } from "@/src/sim/barStations"
import { stepsIn } from "@/src/sim/clock"
import { STOOL } from "@/src/render/barRoom"
import { JOINTS } from "@/src/shared/render/figures"
import { CONFIG } from "@/src/sim/config"
import type { Bar, Drink, GameState } from "@/src/sim/state"
import { middleOf } from "@/src/sim/world"
import { toSpace } from "@/src/shared/render/space"
import { quietInn as world } from "../quietInn"
import { BEHIND, evening, waiting } from "../sim/barNight"
import { shownIn } from "../shared/render/looking"
import { builtOnce, find } from "./shownInn"
import { still } from "./still"

/*
 * What is seen of an evening in the bar: what everybody has ordered, where the glasses are,
 * and how far a drink is that somebody makes.
 */

const inn = builtOnce()
const show = (state: GameState) => {
  const { scene, show } = inn()
  show(still(state), "ann")
  return { scene: scene as Scene, names: shownIn(scene as Scene) }
}
const withBar = (state: GameState, bar: Partial<Bar>): GameState => ({
  ...state,
  bar: { ...state.bar!, ...bar },
})
const [seat] = world.barSeats!
const start = evening({ minutes: 19 * 60 })
const placeOf = (thing: Object3D) => {
  thing.updateWorldMatrix(true, false)
  return thing.getWorldPosition(thing.position.clone())
}

describe("the bar in the evening", () => {
  it.each(["whiskey", "beer", "cocktail"] as const)(
    "has a card with what they wait for over each guest: %s",
    (wants: Drink) => {
      const isOrder = (name: string) => name.startsWith("order: ")
      const { names } = show(waiting(start, 0, { wants }))
      expect(names.filter(isOrder)).toEqual([`order: ${wants}`])
      const until = { wants: undefined, since: undefined, until: 24 * 60 }
      const drinking = show(waiting(start, 0, until))
      expect(drinking.names.filter(isOrder)).toEqual([])
    },
  )

  it("shows each glass where it is, and the clean ones in the rack", () => {
    const { glasses } = CONFIG.bar
    const clean = (names: readonly string[]) =>
      names.filter((name) => name.startsWith("clean glass")).length
    expect(clean(show(start).names)).toBe(glasses)
    const used = withBar(start, {
      glasses: {
        "glass-1": { drink: "beer", at: { kind: "seat", seat: seat.id } },
        "glass-2": { at: { kind: "sink" } },
        "glass-3": { drink: "whiskey", at: { kind: "carried", by: "ann" } },
      },
    })
    const { names, scene } = show(used)
    expect(clean(names)).toBe(glasses - 3)
    for (const id of ["glass-1", "glass-2", "glass-3"])
      expect(names).toContain(id)
    expect(names).toContain("tray of ann")
    const before = toSpace(glassAt(world, seat))
    const { x, z } = placeOf(find(scene, "glass-1"))
    expect(Math.hypot(x - before.x, z - before.z)).toBeLessThan(0.3)
  })

  it("has who sits on a stool up on it, and who has waited for too long drum with a hand", () => {
    const { scene } = inn()
    const { id } = start.guests[0]
    const joint = (name: (typeof JOINTS)[number]) =>
      (find(scene as Scene, id) as SkinnedMesh).skeleton.bones[
        JOINTS.indexOf(name)
      ].getWorldPosition(new Vector3())
    /** How far their right arm goes up and down within a second. */
    const drumsAfter = (minutes: number) => {
      const since = start.step - stepsIn(minutes, CONFIG)
      const state = waiting(start, 0, { since })
      const ups = Array.from({ length: CONFIG.stepsPerSecond }, (_, i) => {
        show({ ...state, step: state.step + i })
        return joint("rightForearm").y
      })
      return Math.max(...ups) - Math.min(...ups)
    }
    const { patience } = CONFIG.bar
    const calm = drumsAfter(1)
    expect(joint("body").y).toBeGreaterThan(STOOL - 0.01)
    expect(drumsAfter(patience.tended - 5)).toBeGreaterThan(2 * calm)
  })

  it("has who has fallen asleep lie with their head on what is before them", () => {
    const { id } = start.guests[0]
    const head = (visit: object) => {
      const { scene } = show(waiting(start, 0, visit))
      const { bones } = (find(scene as Scene, id) as SkinnedMesh).skeleton
      return bones[JOINTS.indexOf("head")].getWorldPosition(new Vector3())
    }
    const awake = head({})
    const asleep = head({ wants: undefined, since: undefined, asleep: true })
    expect(asleep.y).toBeLessThan(awake.y - 0.05)
  })

  it("fills the glass under the tap for as long as that is open, and then it runs over", () => {
    const area = barStationsIn(world).find(({ id }) => id === "beer")!
    const at = {
      ...start.players[0],
      place: { ...BEHIND, x: middleOf(area).x },
    }
    const poured = (steps: number) => {
      const state = withBar(
        { ...start, players: [{ ...at, workIn: 0 }] },
        { pours: { beer: { by: "ann", steps } } },
      )
      const { scene, names } = show(state)
      return { names, high: find(scene, "beer in the glass").scale.y }
    }
    const { workSteps } = CONFIG.bar.drinks.beer
    expect(poured(workSteps / 2).high).toBeLessThan(poured(workSteps).high)
    expect(poured(workSteps).names).not.toContain("beer running over")
    expect(poured(CONFIG.bar.tap.over).names).toContain("beer running over")
  })

  it.each(["whiskey", "cocktail"] as const satisfies readonly Station[])(
    "shows what somebody makes it with: %s",
    (station) => {
      const tools = { whiskey: "bottle being poured", cocktail: "shaker" }
      const area = barStationsIn(world).find(({ id }) => id === station)!
      const place = { ...BEHIND, x: middleOf(area).x }
      const pours = { [station]: { by: "ann", steps: 5 } }
      const players = [{ ...start.players[0], place, workIn: 0 }]
      const { names } = show(withBar({ ...start, players }, { pours }))
      expect(names).toContain(tools[station])
      expect(show(start).names).not.toContain(tools[station])
    },
  )
})
