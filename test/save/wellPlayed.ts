import { goToBed, isBedtime } from "@/src/sim/bedtime"
import { brokenIn } from "@/src/sim/boards"
import { isCellarOpen } from "@/src/sim/cellar"
import { payBill } from "@/src/sim/checkingOut"
import { minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { mortgageOf, payEvening } from "@/src/sim/money"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { repairIdOf, nextRepair } from "@/src/sim/repairs"
import { innWorld as world } from "@/src/sim/rooms"
import { buy } from "@/src/sim/shop"
import { createGame, firstLaundry, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { allDone } from "../sim/allDone"
import { DUG } from "../sim/dug"
import { withRoomsLet } from "./neglected"

/*
 * A game in which players see to everything every few seconds, day after day, so that the inn is
 * full of guests who all pay. They do so by magic, as it takes long to play that.
 */

const WEBS = Object.values(world.rooms).flatMap(({ webs = [] }) => webs)

/** With nothing left to clean or to put away, and the cobwebs and boards seen to. */
const withAllDone = (state: GameState): GameState => ({
  ...state,
  mud: [],
  litter: Object.fromEntries(
    Object.keys(state.litter).map((id) => [id, { kind: "putAway" }]),
  ),
  fixtures: allDone(state.fixtures),
  bins: Object.fromEntries(Object.keys(state.bins).map((room) => [room, 0])),
  ...{ bags: {}, towels: {}, cups: {}, linen: {} },
  laundry: firstLaundry(CONFIG),
  // Nor anything that the night porter has promised them besides
  guests: state.guests.map(({ wants: _, promised: __, ...guest }) => {
    void [_, __]
    return guest
  }),
  webs: Object.fromEntries(
    WEBS.map(({ id }, i) => [
      id,
      state.webs[id] ?? {
        backAt:
          Math.floor(timeOf(state, CONFIG)) +
          CONFIG.cobweb.comesBack.from +
          ((i * 577) % CONFIG.cobweb.comesBack.from),
      },
    ]),
  ),
  boards: Object.fromEntries([...brokenIn(world)].map((id) => [id, "mended"])),
  // Their way down is stuck on the first day.
  ...(isCellarOpen(state, CONFIG) && { junk: DUG }),
})

const withOpenRoomsLet = (state: GameState): GameState =>
  withRoomsLet(state, roomsToGiveIn(world, state))

/** With whoever checks out served at once. */
const withBillsPaid = (state: GameState): GameState =>
  state.guests
    .filter(({ plan }) => plan === "checkOut")
    .reduce((now, { id }) => payBill(now, id, null, now.step, CONFIG), state)

/** An hour before midnight, all pay what is due, have a room repaired and sleep. */
const withEveningOver = (state: GameState): GameState => {
  const isLate = minutesIntoDay(timeOf(state, CONFIG), CONFIG) >= 23 * 60
  if (!isLate || !isBedtime(state, CONFIG)) return state
  if (state.players.some(({ inBed }) => inBed !== undefined)) return state
  const day = todayOf(state, CONFIG)
  const paid =
    mortgageOf(state, day, CONFIG).due > 0
      ? payEvening(state, day, CONFIG)
      : state
  const repair = nextRepair(world, paid, CONFIG)
  const bought = repair
    ? buy(
        world,
        paid,
        paid.players[0].id,
        { ware: repairIdOf(repair.room), day },
        CONFIG,
      )
    : paid
  return {
    ...bought,
    players: bought.players.map((player) => {
      const { reads: _, ...inBed } = goToBed(bought, player, CONFIG)
      void _
      return inBed
    }),
  }
}

/** How often they see to it all, in steps. */
const EVERY = 5 * CONFIG.stepsPerSecond

/** What is due seen to, all at once. */
export const seenTo = (state: GameState): GameState =>
  withEveningOver(withAllDone(withBillsPaid(withOpenRoomsLet(state))))

/** Every state of it, one after another. A night is over in a few. */
export function* wellPlayedGame(seed: number): Generator<GameState> {
  let state = createGame(world, { seed, players: ["p1", "p2"] })
  let next = 0
  for (;;) {
    yield state
    state = tick(world, state, {})
    if (state.step < next) continue
    next = state.step + EVERY
    state = seenTo(state)
  }
}
