import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isFireLow, stoveIn } from "@/src/sim/fire"
import type { Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { beginSmoke } from "@/src/sim/smoke"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { withAsked } from "@/src/sim/troubles"
import { frontDoorOf } from "@/src/sim/visitor"
import { roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"
import { HOLD, PRESS } from "./states"

const { smoke: rules } = CONFIG
const LOBBY = roomAt(world, world.desk)
const DOOR = frontDoorOf(world)!.id
const stove = stoveIn(world.rooms[LOBBY])!
/** In front of the stove, where one sees to its fire. */
const BY_STOVE = {
  x: stove.x + stove.width / 2,
  y: stove.y + stove.height + CONFIG.playerHalfSize + 1,
}

/** A morning of an inn without guests, whose chimney has just been blocked. */
const smoky = (change: Partial<GameState> = {}): GameState => {
  const night = fridayNight(world)
  const morning = {
    ...{ ...at(night, 2 * DAY + 8 * HOUR), guests: [] },
    troubles: { random: 0, day: 2, due: [], seen: [] },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack" as const]),
    ),
  }
  return { ...beginSmoke(world, morning, CONFIG), ...change }
}
const play = (start: GameState, steps: number, inputs: Inputs = {}) => {
  let state = start
  for (let i = 0; i < steps; i += 1) state = tick(world, state, inputs)
  return state
}
const thickOf = ({ smoke }: GameState) => smoke?.thick ?? 0
const withPlayersAt = (state: GameState, ids: readonly string[]) => ({
  ...state,
  players: ids.map((id) => ({ id, place: BY_STOVE })),
})
/** How many steps it takes them, holding E at the stove, until something is so. */
const holdUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
): readonly [GameState, number] => {
  const all = (input: typeof PRESS): Inputs =>
    Object.fromEntries(start.players.map(({ id }) => [id, input]))
  let state = tick(world, start, all(PRESS))
  for (let i = 1; i < 2000; i += 1) {
    if (isSo(state)) return [state, i]
    state = tick(world, state, all(HOLD))
  }
  throw new Error("It never came to that")
}

describe("the smoke of a blocked chimney", () => {
  it("has a fire to come from, and gets thicker up to some point", () => {
    const start = smoky()
    expect(isFireLow(start, CONFIG)).toBe(false)
    expect(thickOf(start)).toBe(0)
    const later = play(start, 100)
    expect(thickOf(later)).toBeGreaterThan(0)
    const full = play(
      { ...later, smoke: { ...later.smoke!, thick: rules.most } },
      5,
    )
    expect(thickOf(full)).toBe(rules.most)
  })

  it("goes out by the front door while that is open, and comes back once it is shut", () => {
    const start = smoky()
    const thick = { ...start.smoke!, thick: rules.most / 2 }
    const doors = { ...start.doors, [DOOR]: true }
    const airy = play({ ...start, smoke: thick, doors }, 50)
    expect(thickOf(airy)).toBeLessThan(thick.thick)
    const shut = play({ ...airy, doors: start.doors }, 50)
    expect(thickOf(shut)).toBeGreaterThan(thickOf(airy))
  })

  it("stops as the fire is put out, and is over once the flue is clear", () => {
    const start = withPlayersAt(
      smoky({ smoke: { ...smoky().smoke!, thick: rules.most / 2 } }),
      ["ann"],
    )
    const hold = () =>
      interactionsOf(world, start, start.players[0], CONFIG).hold
    expect(hold()?.type).toBe("douse")
    const [out] = holdUntil(start, (state) => isFireLow(state, CONFIG))
    const [player] = out.players
    expect(interactionsOf(world, out, player, CONFIG).hold?.type).toBe("flue")
    expect(thickOf(play(out, 40))).toBeLessThan(thickOf(out))
    const [clear] = holdUntil(out, ({ smoke }) => smoke?.work === undefined)
    // And then there can be a fire again.
    expect(interactionsOf(world, clear, player, CONFIG).hold?.type).toBe("fire")
    expect(play(clear, rules.most).smoke).toBeNull()
  })

  it("is over sooner with two at the stove", () => {
    const isClear = ({ smoke }: GameState) => smoke?.work === undefined
    const [one, both] = [["ann"], ["ann", "ben"]].map(
      (ids) => holdUntil(withPlayersAt(smoky(), ids), isClear)[1],
    )
    expect(both).toBeLessThan(0.7 * one)
  })

  it("is over by itself in the end, before the fire has burned down", () => {
    const start = smoky()
    const long = stepsIn(rules.lasts, CONFIG)
    const late = play(
      { ...start, step: start.step + long, fire: start.fire },
      2,
    )
    expect(late.smoke?.work).toBeUndefined()
    expect(play(late, rules.most).smoke).toBeNull()
  })

  it("begins once on a day that brings it", () => {
    const { smoke: _, ...night } = smoky()
    void _
    const day = withAsked({ ...night, smoke: null }, "smoke", 2, CONFIG)
    const [{ at: comes }] = day.troubles.due
    const before = at(day, comes - 1)
    expect(before.smoke).toBeNull()
    const begun = play(before, stepsIn(3, CONFIG))
    expect(begun.smoke).not.toBeNull()
    expect(stateOf(begun, world)).toBe(begun)
    expect(play({ ...begun, smoke: null }, stepsIn(3, CONFIG)).smoke).toBeNull()
  })

  it("is kept by a save, and is no thicker than it can be", () => {
    const state = play(smoky(), 20)
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toMatchObject({
      ...{ ok: true, state: { smoke: state.smoke } },
    })
    const smoke = state.smoke!
    for (const wrong of [
      { ...smoke, thick: rules.most + 1 },
      { ...smoke, since: state.step + 1 },
      { ...smoke, work: rules.clears },
    ])
      expect(stateOf({ ...state, smoke: wrong }, world)).toBeNull()
  })
})
