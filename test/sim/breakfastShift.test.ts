import { expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf, isInBed } from "@/src/sim/beds"
import { ordersIn } from "@/src/sim/breakfast"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import {
  cookedOn,
  isClean,
  trayIdsOf,
  trayOf,
  traysLeft,
} from "@/src/sim/cooking"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf, type TapTarget } from "@/src/sim/interaction"
import { coursesOf } from "@/src/sim/recipes"
import { innWorld as world } from "@/src/sim/rooms"
import { isOrderOn } from "@/src/sim/serving"
import type { Course, Dish, GameState } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { findRoom, middleOf } from "@/src/sim/world"
import { FLOOR, stepTo, waysFrom } from "./bots"
import { by, inn, KITCHEN, MORNING, HUNGRY } from "./breakfastTime"
import { DAY, HOUR, minutesOf, NO_TROUBLE } from "./saturday"
import { HOLD, PRESS } from "./states"

/*
 * A whole morning in the kitchen, as somebody plays it who knows what they are doing.
 */

const ROOMS = ["room-1", "room-2", "room-3"]
/** What each of them wants, and by what hour: far enough apart for one player. */
const ORDERS: readonly (readonly [Dish, number])[] = [
  ["toast", 7.25],
  ["both", 8.25],
  ["eggs", 9.5],
]
const OPEN = Object.fromEntries(
  Object.values(world.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, true] as const),
  ),
)

const { traySize } = CONFIG.breakfast
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG)
type At = Readonly<{ x: number; y: number }>
/** Walks as near to it as one can get, on the floor of its room. */
const goTo = (state: GameState, to: At): PlayerInput => {
  const { place } = state.players[0]
  const ways = waysFrom(OPEN, place)
  const room = findRoom(world, to)
  const farOff = (cell: number) => {
    const { x, y } = FLOOR.cells[cell].at
    return Math.hypot(x - to.x, y - to.y)
  }
  const [nearest] = ways.cells
    .filter((cell) => findRoom(world, FLOOR.cells[cell].at) === room)
    .toSorted((one, other) => farOff(one) - farOff(other))
  // Not caught on the corner of what stands beside their way, such as the lobby's table
  const way = stepTo(place, ways, nearest, CONFIG.unitsPerTile / 8)
  if (way.moveX !== 0 || way.moveY !== 0) return way
  // Up against what it stands behind
  const moveX = Math.sign(to.x - place.x) as -1 | 0 | 1
  const moveY = Math.sign(to.y - place.y) as -1 | 0 | 1
  return { ...way, moveX, moveY }
}
/** Goes there, through doors that they open, and presses once that does this. */
const goAndPress = (
  state: GameState,
  to: At,
  kind: TapTarget["kind"],
): PlayerInput => {
  const { tap } = tapOf(state)
  if (tap?.kind === kind) return PRESS
  if (tap?.kind === "door" && tap.opens) return PRESS
  return goTo(state, to)
}

/** Washes up what is in the sink, gets that from the rack, and then what lies about. */
const washesUp = (state: GameState): PlayerInput => {
  if (state.kitchen?.sink) {
    if (tapOf(state).hold?.type !== "dishes") return goTo(state, by("sink"))
    return state.players[0].workIn === undefined ? PRESS : HOLD
  }
  if (state.kitchen?.rack) return goAndPress(state, by("rack"), "takeWashed")
  const lying = Object.values(state.trays).find(({ kind }) => kind === "floor")
  return lying?.kind === "floor"
    ? goAndPress(state, middleOf({ ...lying, ...traySize }), "pickUp")
    : NO_INPUT
}

/** What they do next. */
const cook = (state: GameState): PlayerInput => {
  const [next] = ordersIn(state)
  const tray = trayOf(state, "ann")?.[1]
  if (!next) {
    if (!tray) return washesUp(state)
    return isClean(tray)
      ? goAndPress(state, by("trays"), "returnTray")
      : goAndPress(state, by("sink"), "toWash")
  }
  if (tray?.used) return goAndPress(state, by("sink"), "toWash")
  if (tray && isOrderOn(next, tray)) {
    const guest = state.guests.find(({ id }) => id === next.guest)!
    const at = isInBed(guest) ? middleOf(bedOf(world, next.room)!) : guest.place
    return goAndPress(state, at, "serveBreakfast")
  }
  const how = (course: Course) => cookedOn(state, course, CONFIG)
  if (tray) {
    const course = coursesOf(next.what).find((each) => !tray[each])!
    return goAndPress(state, by(CONFIG.recipes[course].madeOn), "plate")
  }
  const toCook = coursesOf(next.what).find((each) => how(each) === null)
  const isAnyClean = traysLeft(state, CONFIG) > 0
  if (toCook && isAnyClean)
    return goAndPress(state, by(CONFIG.recipes[toCook].madeOn), "cook")
  return isAnyClean
    ? goAndPress(state, by("trays"), "takeTray")
    : washesUp(state)
}

it("can be done by one player, who loses no tray and serves everybody", () => {
  const morning = MORNING * DAY
  const start = inn(
    morning + 6.25 * HOUR,
    { decided: MORNING },
    { rooms: ROOMS, players: { ann: world.rooms[KITCHEN].markers.entrance } },
  )
  let state: GameState = {
    ...start,
    troubles: { ...NO_TROUBLE.troubles, day: MORNING },
    guests: start.guests.map((guest, i) => {
      const [what, hour] = ORDERS[i]
      return { ...guest, breakfast: { what, by: morning + hour * HOUR } }
    }),
  }
  const allTrays = ({ trays, kitchen }: GameState) =>
    traysLeft({ trays, kitchen }, CONFIG) +
    Object.keys(trays).length +
    Object.keys(kitchen?.eaten ?? {}).length +
    (kitchen?.sink ?? 0) +
    (kitchen?.rack ?? 0)
  const isDone = () =>
    ordersIn(state).length === 0 &&
    traysLeft(state, CONFIG) === CONFIG.breakfast.trays
  for (let i = 0; !isDone(); i += 1) {
    expect(minutesOf(state)).toBeLessThan(morning + 12 * HOUR)
    state = tick(world, state, { ann: cook(state) }, HUNGRY)
    expect(allTrays(state)).toBe(trayIdsOf(CONFIG).length)
    if (i % 20 > 0) continue
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.trays).toEqual(state.trays)
    expect(read.ok && read.state.kitchen).toEqual(state.kitchen)
  }
  for (const guest of state.guests) {
    const reasons = reasonsOf(guest, CONFIG)
    expect(reasons).toContain("goodBreakfast")
    expect(reasons).not.toContain("disturbed")
  }
})
