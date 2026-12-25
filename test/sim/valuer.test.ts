import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { GOODS } from "@/src/sim/goods"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { mortgageOf, mortgageOn } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { VALUER_LINES } from "@/src/sim/valuer"
import { distance, roomAt, type Place } from "@/src/sim/world"
import { at, minutesOf } from "./saturday"
import { PRESS } from "./states"
import { COMES, DAY_OF_HIS, valuersDay } from "./valuersDay"

const { valuer: rules } = CONFIG.troubles
const LOBBY = roomAt(world, world.desk)
const HIDDEN = world.guestRooms["room-2"].guestDestination
const TILE = CONFIG.unitsPerTile

type InputsFor = (state: GameState) => Inputs
/** Every state from one until something is so, which it must be in time. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: InputsFor = () => ({}),
) => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (minutesOf(states.at(-1)!) > COMES + rules.goneAfter + 10)
      throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
const hereOf = ({ valuer }: GameState) => valuer?.here
const isGone = ({ valuer }: GameState) => valuer?.left === true
const listOf = ({ valued }: GameState) => valued?.[DAY_OF_HIS] ?? []
const withAnn = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === "ann" ? { ...each, place } : each,
  ),
})
const start = (players?: readonly string[]) => valuersDay(COMES - 1, players)
const hidden = (state = start()): GameState => ({
  ...state,
  bags: Object.fromEntries(
    Object.keys(state.bags).map((id) => [id, { kind: "floor", ...HIDDEN }]),
  ),
})
/** The first state in which he goes round, with nothing for him to find. */
const touring = (players?: readonly string[]) =>
  until(hidden(start(players)), (state) => hereOf(state)?.stop === 1).at(-1)!
/** With Ann where he is, as he has walked there himself. */
const besideHim = (state: GameState) => withAnn(state, hereOf(state)!.place)
const shown = (state: GameState) =>
  tick(world, besideHim(state), { ann: PRESS })

describe("the valuer", () => {
  it("comes in from the street, says what he is there for, and waits a while", () => {
    const states = until(start(), (state) => listOf(state).length > 0)
    const first = states.find(hereOf)!
    expect(minutesOf(first)).toBeGreaterThanOrEqual(COMES)
    expect(minutesOf(first)).toBeLessThan(COMES + 1)
    expect(roomAt(world, hereOf(first)!.place)).toBe(
      roomAt(world, world.wayOut!),
    )
    const speaks = states.find((state) => hereOf(state)?.says)!
    expect(hereOf(speaks)!.says!.line).toBe(VALUER_LINES.announces)
    expect(roomAt(world, hereOf(speaks)!.place)).toBe(LOBBY)
    const waited = states.at(-1)!.step - speaks.step
    expect(waited).toBeGreaterThanOrEqual(rules.waitSteps)
  })

  it("lists all that nobody hides, each once, and goes", () => {
    const states = until(start(), isGone)
    const end = states.at(-1)!
    expect(listOf(end).toSorted()).toEqual(GOODS.map(({ id }) => id).toSorted())
    expect(end.valuer!.here).toBeUndefined()
    const said = new Set(states.map((state) => hereOf(state)?.says?.line))
    for (const line of [...VALUER_LINES.lists, VALUER_LINES.leaves])
      expect(said).toContain(line)
    // He is done before he runs out of time.
    expect(minutesOf(end)).toBeLessThan(COMES + rules.stays)
    expect(tick(world, end, {}).valuer!.here).toBeUndefined()
  })

  it("raises the mortgage of that day alone by what is on his list", () => {
    const end = until(start(), isGone).at(-1)!
    const rich = { ...end, spent: { ...end.spent, mortgage: 0 } }
    const { valued: _, ...without } = rich
    void _
    const on = (state: GameState, day: number) => mortgageOf(state, day, CONFIG)
    const more = GOODS.length * rules.perGood
    expect(on(rich, DAY_OF_HIS).due).toBe(on(without, DAY_OF_HIS).due + more)
    expect(on(rich, DAY_OF_HIS - 1)).toEqual(on(without, DAY_OF_HIS - 1))
    const today = mortgageOn(DAY_OF_HIS, CONFIG) + more
    expect(on(rich, DAY_OF_HIS).today).toBe(today)
    const next = DAY_OF_HIS + 1
    expect(on(rich, next).today).toBe(mortgageOn(next, CONFIG))
    expect(on(rich, next).before).toBe(on(without, next).before + more)
  })

  it("finds nothing if all is out of his way, and it costs nothing", () => {
    const states = until(hidden(), isGone)
    expect(states.at(-1)!.valued).toBeUndefined()
    const said = states.map((state) => hereOf(state)?.says?.line)
    expect(said).toContain(VALUER_LINES.findsNothing)
    expect(said).not.toContain(VALUER_LINES.leaves)
  })

  it("sees what somebody carries past him too", () => {
    const [{ id }] = GOODS
    const state = touring()
    const near = besideHim(state)
    const carrying: GameState = {
      ...near,
      bags: { ...near.bags, [id]: { kind: "carried", by: "ann" } },
    }
    expect(listOf(tick(world, carrying, {}))).toEqual([id])
    const far = withAnn(carrying, HIDDEN)
    expect(listOf(tick(world, far, {}))).toEqual([])
  })

  it("follows who offers to show him round, for a while, and then goes on", () => {
    const before = touring()
    const { players } = besideHim(before)
    const { tap } = interactionsOf(
      ...([world, besideHim(before), players[0], CONFIG] as const),
    )
    expect(tap).toEqual({ kind: "showRound" })
    const begun = shown(before)
    expect(hereOf(begun)!.shown!.by).toBe("ann")
    expect(stateOf(begun, world)).toBe(begun)
    // Ann is by the front door, with him behind her.
    const { hallwayEntrance } = world.guestRooms["room-1"]
    const led = until(
      withAnn(begun, hallwayEntrance),
      (state) => !hereOf(state)!.shown,
    )
    const last = led.at(-1)!
    expect(last.step - begun.step).toBeLessThanOrEqual(rules.shownSteps + 1)
    expect(distance(hereOf(last)!.place, hallwayEntrance)).toBeLessThan(
      2 * TILE,
    )
    expect(last.valuer!.here!.stop).toBe(before.valuer!.here!.stop)
    // Not again until he has looked at something by himself
    const again = shown(last)
    expect(hereOf(again)!.shown).toBeUndefined()
    const { stop } = hereOf(last)!
    const later = until(last, (state) => hereOf(state)!.stop > stop).at(-1)!
    expect(hereOf(shown(later))!.shown).toBeDefined()
  })

  it("goes on by himself if who shows him round leaves or goes away", () => {
    const begun = shown(touring(["ann", "bob"]))
    for (const away of ["forGood", "briefly"] as const) {
      const inputs = { ann: { ...NO_INPUT, away } } as Inputs
      const left = tick(world, tick(world, begun, inputs), inputs)
      expect(hereOf(left)!.shown).toBeUndefined()
    }
  })

  it("goes in the end, however often he is shown round", () => {
    const press: InputsFor = (state) =>
      state.step % 2 ? { ann: PRESS } : { ann: NO_INPUT }
    let state = hidden()
    while (!isGone(state)) {
      expect(minutesOf(state)).toBeLessThan(COMES + rules.goneAfter + 1)
      const near = hereOf(state) && roomAt(world, hereOf(state)!.place)
      state = tick(
        world,
        near === LOBBY ? besideHim(state) : state,
        press(state),
      )
    }
    expect(hereOf(state)).toBeUndefined()
  })

  it("is kept by a save, with who shows him round, who can change places", () => {
    const state = shown(touring(["ann", "bob"]))
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    expect(hereOf(swapPlayers(state))!.shown!.by).toBe("bob")
    const here = { ...hereOf(state)!, shown: { by: "nobody", left: 5 } }
    const wrong = { ...state, valuer: { ...state.valuer!, here } }
    expect(stateOf(wrong, world)).toBeNull()
    const early = { ...state, valued: { [DAY_OF_HIS + 1]: [GOODS[0].id] } }
    expect(stateOf(early, world)).toBeNull()
  })

  it("isn't there on another day, whatever became of him", () => {
    const state = at(touring(), COMES + 24 * 60)
    expect(tick(world, state, {}).valuer).toBeUndefined()
  })
})
