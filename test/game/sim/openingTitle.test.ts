import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { OPENING } from "@/src/game/sim/config"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { atNight, isDarkIn, openingInTown } from "@/src/game/sim/opening"
import { openingActOf, THINGS } from "@/src/game/sim/openingActs"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import type { Inputs } from "@/src/shared/sim/input"
import { middleOf } from "@/src/shared/sim/places"
import { generatorIn, isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { roomAt } from "@/src/sim/world"
import { after, withAt, withTown } from "./days"
import { goAndPress, pressing } from "./openingBot"

/* From the fuel in the generator to the name of the game, and the first morning after it. */

const SEED = 5
const atHome = (players: readonly string[]) => {
  const state = openingInTown(innWorld, { seed: SEED, players })
  const { stock, opening } = state.town!
  return withTown(state, {
    stock: { ...stock, littleFuel: 1 },
    opening: { ...opening!, at: "pours", took: THINGS },
  })
}
const { area, room: leanTo } = generatorIn(innWorld)!
const { switch: button } = innWorld.vacancy!
const own = roomAt(innWorld, middleOf(button))
const partOf = ({ town }: WholeState) => town?.opening?.at

/** Plays on with one who knows the way, until the part after this one begins. */
const played = (from: WholeState, onStep?: (state: WholeState) => void) => {
  const part = partOf(from)
  const to = middleOf(part === "pours" ? area : button)
  let state = from
  for (let i = 0; i < 1500; i += 1) {
    if (partOf(state) !== part) return state
    onStep?.(state)
    state = tick(innWorld, state, { ann: goAndPress(state, "ann", to) })
  }
  throw new Error("They never get there")
}

describe.each([[["ann"]], [["ann", "bob"]]])("the light for %j", (all) => {
  const poured = played(atHome(all))
  const title = played(poured)
  const last = after(title, OPENING.title.lasts - 1)

  it("comes once the fuel is in the generator", () => {
    expect(partOf(poured)).toBe("lights")
    expect(isPowerOut(poured)).toBe(false)
    expect(poured.town!.stock.littleFuel).toBe(0)
    expect(poured.town!.tank).toBeGreaterThan(0)
    expect(stateOf(poured, innWorld)).not.toBeNull()
    // Nothing of it is used up, however long they walk about in it.
    expect(after(poured, 400).town!.tank).toBe(poured.town!.tank)
  })

  it("comes on room by room, as they come in", () => {
    const isDark = (state: WholeState, room: string) =>
      isDarkIn(innWorld, atNight(innWorld, state), room, true)
    expect(isDark(poured, leanTo)).toBe(false)
    expect(isDark(poured, "lobby")).toBe(true)
    played(poured, (state) => {
      for (const { place } of state.players.slice(0, 1))
        expect(isDark(state, roomAt(innWorld, place))).toBe(false)
    })
    expect(isDark(title, "lobby")).toBe(false)
    expect(isDark(title, own)).toBe(false)
    for (const room of Object.keys(innWorld.rooms))
      expect(isDark(last, room)).toBe(false)
  })

  it("is on the sign once somebody has switched it on", () => {
    expect(poured.noVacancy).toBe(true)
    expect(partOf(title)).toBe("title")
    expect(title.noVacancy).toBeUndefined()
    expect(stateOf(title, innWorld)).not.toBeNull()
  })

  it("leads to the first morning by itself", () => {
    expect(partOf(last)).toBe("title")
    const morning = after(last, 2)
    const players = [...all]
    expect({ ...after(last, 1), ahead: undefined }).toEqual(
      firstMorning(innWorld, { seed: SEED, players }),
    )
    expect(stateOf(morning, innWorld)).not.toBeNull()
  })

  it("is over sooner once all have pressed, but not by the press that began it", () => {
    const press: Inputs = { ann: pressing }
    expect(partOf(after(title, 3, press))).toBe("title")
    const later = after(title, OPENING.title.holds + 1)
    expect(partOf(tick(innWorld, later, press))).toBe(
      all.length > 1 ? "title" : undefined,
    )
    const both = Object.fromEntries(all.map((id) => [id, pressing]))
    expect(partOf(tick(innWorld, later, both))).toBeUndefined()
  })

  it("has nobody walk away from it", () => {
    const walks = after(title, 20, {
      ann: { ...pressing, moveY: 1, interactPressed: false },
    })
    expect(walks.players[0].place).toEqual(title.players[0].place)
  })
})

it("can't be switched on before there is power", () => {
  const dark = withAt(atHome(["ann"]), {
    ...middleOf(button),
    y: middleOf(button).y + 3200,
  })
  expect(openingActOf(innWorld, dark, dark.players[0])).toBeNull()
  expect(after(dark, 5, { ann: pressing }).noVacancy).toBe(true)
})
