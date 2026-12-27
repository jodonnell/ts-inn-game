import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { farApart } from "@/src/sim/stairs"
import type { Bob, GameState, Toddler } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { floor, stairsUpIn, tallInn, tallState, TILE } from "./tallInn"

/* Who or what a player leads or pulls along comes with them over the stairs, both ways. */

const [{ stairs, lower, upper }] = stairsUpIn(tallInn)
const down = tallInn.rooms[upper].stairs!.find(({ leads }) => leads === "down")!
const middle = middleOf(stairs.steps).y
const foot = { x: stairs.steps.x + stairs.steps.width + TILE, y: middle }
const head = { x: down.steps.x - TILE, y: middleOf(down.steps).y }

const WAYS = [
  { goes: "up", from: foot, moveX: -1, to: upper },
  { goes: "down", from: head, moveX: 1, to: lower },
] as const
type Way = (typeof WAYS)[number]

type PlaceIn = (state: GameState) => Place | undefined

/**
 * Every state while the players walk over them, a little ahead of who follows, until both
 * have come to the other room.
 */
const walked = (
  { from, moveX, to }: Way,
  change: Partial<GameState>,
  placeIn: PlaceIn,
) => {
  const states: GameState[] = [
    { ...tallState, players: [{ id: "ann", place: from }], ...change },
  ]
  const most = (10 * stairs.steps.width) / CONFIG.playerSpeed
  for (let i = 0; i < most; i += 1) {
    const state = states.at(-1)!
    const place = placeIn(state)
    if (!place || roomAt(tallInn, place) === to) break
    const far = farApart(tallInn, state.players[0].place, place)
    const walks = { ...NO_INPUT, moveX: far < 2 * TILE ? moveX : 0 } as const
    states.push(tick(tallInn, state, { ann: walks }))
  }
  return states
}
/** Whether it was as near to the player as this in each of them, over the stairs too. */
const isNearIn = (
  states: readonly GameState[],
  placeOf: PlaceIn,
  tiles: number,
) =>
  states.every((state) => {
    const place = placeOf(state)
    const [{ place: hers }] = state.players
    return place && farApart(tallInn, hers, place) <= tiles * TILE
  })

describe.each(WAYS)("over the stairs, $goes", (way) => {
  const { from, to } = way

  it("a toddler goes by the hand", () => {
    const toddler: Toddler = {
      ...{ place: from, home: floor.guestRooms[0], does: "held", by: "ann" },
      ...{ random: 1, since: tallState.step, rests: 0, prints: 0, far: 0 },
    }
    const states = walked(way, { toddler }, (each) => each.toddler?.place)
    const end = states.at(-1)!
    expect(end.toddler).toMatchObject({ does: "held", by: "ann" })
    expect(roomAt(tallInn, end.toddler!.place)).toBe(to)
    const { letsGoTiles } = CONFIG.toddler
    expect(isNearIn(states, (each) => each.toddler?.place, letsGoTiles)).toBe(
      true,
    )
  })

  it("Bob comes along to look for his wife", () => {
    const strayBob: Bob = {
      ...{ look: 1, wife: "jane", place: from, does: "follows", by: "ann" },
      ...{ since: tallState.step, tried: [] },
    }
    const states = walked(way, { strayBob }, (each) => each.strayBob?.place)
    const end = states.at(-1)!
    expect(end.strayBob).toMatchObject({ does: "follows", by: "ann" })
    expect(roomAt(tallInn, end.strayBob!.place)).toBe(to)
    const { letsGoTiles } = CONFIG.bob
    expect(isNearIn(states, (each) => each.strayBob?.place, letsGoTiles)).toBe(
      true,
    )
  })
})
