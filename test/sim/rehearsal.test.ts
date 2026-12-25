import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { hasCup } from "@/src/sim/cups"
import { envyOf } from "@/src/sim/envy"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { toldTo } from "@/src/sim/talking"
import { middleOf, type Place } from "@/src/sim/world"
import { HOLD, PRESS } from "./states"

const until = (start: GameState, isSo: (state: GameState) => boolean) => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 60 * CONFIG.stepsPerSecond) throw new Error("It never came to that")
    state = tick(world, state, {})
  }
  return state
}

it("begins a game just before a guest rings for a coffee that others envy", () => {
  const start = rehearsalOf(world, "coffee-envy", ["p1"])!
  expect(stateOf(start, world)).toBe(start)
  expect(dayOf(timeOf(start, CONFIG), CONFIG)).toBe(CONFIG.troubles.fromDay)
  const rung = until(start, ({ phone }) => phone.rings !== undefined)
  expect(rung.phone.calls).toMatchObject([{ what: "coffee" }])
  const { by } = rung.phone.rings!
  const caller = rung.guests.find(({ id }) => id === by)!
  // As if somebody had taken the call, and brought it
  const wants = { what: "coffee", since: rung.step } as const
  const { rings: _, ...phone } = rung.phone
  void _
  const asked: GameState = {
    ...rung,
    phone: { ...phone, calls: [] },
    guests: rung.guests.map((guest) =>
      guest === caller ? { ...guest, wants } : guest,
    ),
    cups: { "cup-1": { kind: "carried", by: "p1" } },
    players: [{ id: "p1", place: caller.place }],
  }
  const served = tick(world, asked, { p1: PRESS })
  const envious = served.guests.filter(
    ({ room }) => envyOf(served, room) === caller.room,
  )
  expect(envious.length).toBeGreaterThan(1)
})

/** What somebody does who sees to all that is asked for, and is wherever that takes them. */
const serves = (
  state: GameState,
): Readonly<{ at: Place; does: PlayerInput }> => {
  const [player] = state.players
  const { front } = world.counter!
  const phone = middleOf(world.phone!)
  const atPhone = { x: phone.x, y: front.y + CONFIG.playerHalfSize + 1 }
  const told = toldTo(world, state, player.id, CONFIG)
  if (player.talk)
    return {
      at: atPhone,
      does: { ...NO_INPUT, choice: told?.choices[0] ?? null },
    }
  if (state.phone.rings) return { at: atPhone, does: PRESS }
  const { machine, beside } = world.coffee!
  const wants = state.guests.find((guest) => guest.wants?.what === "coffee")
  if (wants && hasCup(state, player.id)) return { at: wants.place, does: PRESS }
  const isMade = state.fixtures[machine].done
  // Work begins with a press.
  if (!isMade)
    return { at: beside, does: player.workIn === undefined ? PRESS : HOLD }
  return { at: beside, does: wants ? PRESS : NO_INPUT }
}

it("can be played through alone, with a coffee for everybody", () => {
  let state = rehearsalOf(world, "coffee-envy", ["p1"])!
  const [{ id }] = state.players
  const start = timeOf(state, CONFIG)
  let made = 0
  let given = 0
  while (timeOf(state, CONFIG) < start + 6 * 60) {
    const { at, does } = serves(state)
    const players = state.players.map((player) => ({ ...player, place: at }))
    const next = tick(world, { ...state, players }, { [id]: does })
    const { machine } = world.coffee!
    if (next.fixtures[machine].done && !state.fixtures[machine].done) made += 1
    given += next.guests.filter(
      (guest) =>
        !guest.wants &&
        state.guests.some(
          (each) => each.id === guest.id && each.wants?.what === "coffee",
        ),
    ).length
    if (next.step % 100 === 0) expect(stateOf(next, world)).toBe(next)
    state = next
  }
  // Everybody there has had one, and nothing is left to be done about it.
  expect(given).toBe(state.guests.length)
  expect(made).toBeGreaterThan(0)
  expect(state.phone.calls).toEqual([])
  expect(state.guests.some(({ leftOut }) => leftOut)).toBe(false)
  expect(state.guests.some(({ lateWish }) => lateWish)).toBe(false)
})

it("is over by itself if nobody does anything, at the cost of what was asked", () => {
  let state = rehearsalOf(world, "coffee-envy", ["p1", "p2"])!
  const { day } = state.troubles
  while (dayOf(timeOf(state, CONFIG), CONFIG) === day)
    state = tick(world, state, {})
  expect(state.troubles.envy).toBeUndefined()
  expect(state.phone.calls.some(({ envies }) => envies)).toBe(false)
  expect(stateOf(state, world)).toBe(state)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "goose", ["p1"])).toBeUndefined()
})
