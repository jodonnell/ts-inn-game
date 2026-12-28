import { dayOf } from "@/src/sim/clock"
import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { cartOnFloor, onCart } from "@/src/sim/cart"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { luggageSizeOf, pieceOf } from "@/src/sim/luggage"
import { isClosed, roomsToGiveIn } from "@/src/sim/openRooms"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import {
  findRoom,
  isOn,
  middleOf,
  type Place,
  type Rect,
} from "@/src/sim/world"
import { allDone } from "./allDone"
import { fridayNight, minutesOf, DAY, NO_TROUBLE } from "./saturday"
import { TAP } from "./states"

/*
 * Two players who pick up and put down luggage anywhere, and push the cart, over two days on which guests
 * come and go, two rooms close, and one player's window is gone at times.
 */

const PLAYERS = ["ann", "bob"]

/** Who waits at the desk gets a room at once, if there is one, or is turned away. */
const served = (state: GameState): GameState => {
  const waiting = state.guests.find(({ plan }) => plan === "wait")
  if (!waiting) return state
  const [room] = roomsToGiveIn(world, state).filter(
    (each) => !state.guests.some((guest) => guest.room === each),
  )
  const change: Partial<Guest> = room
    ? { plan: "walk", room, waited: 0 }
    : { plan: "leave", waited: 0 }
  return {
    ...state,
    guests: state.guests.map((guest) =>
      guest === waiting ? { ...guest, ...change } : guest,
    ),
    // As if somebody had made it up
    ...(room && {
      fixtures: allDone(state.fixtures),
      litter: Object.fromEntries(
        Object.keys(state.litter).map((id) => [id, { kind: "putAway" }]),
      ),
      keys: { ...state.keys, [room]: { kind: "guest", id: waiting.id } },
    }),
  }
}

const SEED = 1
it("luggage is never lost, stranded or doubled", () => {
  let random = seedRandom(SEED)
  const draw = (max: number) => {
    const next = randomBelow(random, max)
    random = next.random
    return next.value
  }
  const floors = Object.values(world.rooms).flatMap(({ floors }) => floors)
  /** Anywhere to stand, in rooms that are open. */
  const somewhere = (state: GameState): Place => {
    const floor = floors[draw(floors.length)]
    const place = {
      x: floor.x + draw(floor.width),
      y: floor.y + draw(floor.height),
    }
    const room = findRoom(world, place)!
    return isClosed(world, state, room) ||
      isStuckIn(world, state.doors, place, CONFIG)
      ? somewhere(state)
      : place
  }
  /** Where somebody can stand next to the cart. */
  const spotsBy = (state: GameState, cart: Rect): readonly Place[] => {
    const { x, y } = middleOf(cart)
    const tile = CONFIG.unitsPerTile
    return [-1, 0, 1]
      .flatMap((right) =>
        [-1, 0, 1].map((down) => ({ x: x + right * tile, y: y + down * tile })),
      )
      .filter(
        (spot) =>
          findRoom(world, spot) !== undefined &&
          !isStuckIn(world, state.doors, spot, CONFIG),
      )
  }
  const night = fridayNight(world, { seed: SEED, players: PLAYERS })
  let state: GameState = {
    ...{ ...night, arrivals: { day: 0, came: 1, due: [] }, stormHit: {} },
    ...NO_TROUBLE,
  }
  const from = minutesOf(state)
  /** All pieces that each guest came with. */
  const brought = new Map<string, readonly string[]>()
  const seen = { delivered: 0, left: 0, held: 0, onCart: 0, closed: 0 }
  for (let i = 0; minutesOf(state) < from + 2.5 * DAY; i += 1) {
    const inputs: Record<string, Inputs[string]> = {}
    if (i % 50 === 0) {
      // Somebody is by a piece or anywhere, and taps.
      const id = PLAYERS[draw(2)]
      const lying = Object.entries(state.luggage).flatMap(([piece, at]) =>
        at.kind === "floor"
          ? [middleOf({ ...at, ...luggageSizeOf(piece, CONFIG) })]
          : [],
      )
      const cart = cartOnFloor(state, CONFIG)
      if (cart) lying.push(middleOf(cart))
      const isHolding = [...Object.values(state.luggage), state.cart!].some(
        (at) => at.kind === "carried" && at.by === id,
      )
      // Who pushes the cart goes by more luggage now and then.
      const isToPiece = lying.length > 0 && (!isHolding || draw(3) === 0)
      const hasLuggage = Object.values(state.luggage).some(
        (at) => at.kind === "carried" && at.by === id,
      )
      // Who has some in hand goes to where the cart stands now and then.
      const [byCart] = cart && hasLuggage ? spotsBy(state, cart) : []
      const place =
        byCart && draw(3) === 0
          ? byCart
          : isToPiece
            ? lying[draw(lying.length)]
            : somewhere(state)
      if (!isStuckIn(world, state.doors, place, CONFIG))
        state = {
          ...state,
          players: state.players.map((player) =>
            player.id === id ? { ...player, place } : player,
          ),
        }
      inputs[id] = draw(30) === 0 ? { ...NO_INPUT, away: "forGood" } : TAP
    }
    const before = state
    state = tick(world, served(state), inputs)

    const ids = Object.keys(state.luggage)
    for (const guest of state.guests) {
      const own = ids.filter((id) => pieceOf(id)!.owner === guest.id)
      const all = brought.get(guest.id) ?? own
      brought.set(guest.id, all)
      expect(own).toEqual(all)
    }
    for (const id of ids) {
      expect(
        state.guests.some((guest) => guest.id === pieceOf(id)!.owner),
      ).toBe(true)
      const at = state.luggage[id]
      if (at.kind === "carried" && PLAYERS.includes(at.by)) seen.held += 1
    }
    seen.onCart += onCart(state).length
    const stands = cartOnFloor(state, CONFIG)
    if (stands) {
      // Somebody can always get at it, and so at what is on it.
      expect(spotsBy(state, stands)).not.toEqual([])
      expect(isOn(middleOf(stands), world.counter!.behind)).toBe(false)
    }
    seen.left += before.guests.filter(
      ({ id }) =>
        brought.get(id)?.length &&
        !state.guests.some((guest) => guest.id === id),
    ).length
    // As if only that day had been drawn, as in a game
    const day = dayOf(minutesOf(state), CONFIG)
    const each = { ...state, troubles: { ...state.troubles, day } }
    if (i % 40 === 0) {
      expect(stateOf(each, world)).toBe(each)
      seen.closed = Math.max(seen.closed, state.closedRooms.length)
      for (const { luggageCame } of state.guests) {
        if (luggageCame === "soon" || luggageCame === "inTime")
          seen.delivered += 1
      }
    }
    if (i % 2000 === 0) {
      const read = readSave(writeSave(each))
      expect(read.ok && read.state.luggage).toEqual(state.luggage)
    }
  }
  for (const [what, count] of Object.entries(seen))
    expect(count, what).toBeGreaterThan(0)
}, 120_000)
