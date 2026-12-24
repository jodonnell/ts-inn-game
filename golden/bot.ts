import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { askedOf } from "@/src/sim/report"
import { innWorld as inn } from "@/src/sim/rooms"
import { distance } from "@/src/sim/scurrying"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { FLOOR, stepTo, waysFrom } from "../test/sim/bots"

/* Only for recording: a busybody who goes all over the inn and uses all there is. */
/** Every area in some data, whatever it is for. */
const areasIn = (data: unknown): Place[] => {
  if (typeof data !== "object" || data === null) return []
  const at = data as { x?: number; y?: number; width?: number; height?: number }
  const own = [at.x, at.y, at.width, at.height].every((n) => typeof n === "number")
    ? [middleOf(at as never)] : []
  return [...own, ...Object.values(data).flatMap(areasIn)]
}
const THINGS = Object.fromEntries(
  Object.entries(inn.rooms).map(([name, { floors: _, ...room }]) => [name, areasIn({ ...room, walls: 0, windows: 0, lamps: 0, scenery: 0, litter: 0 })]),
)
const CLOSET = Object.keys(inn.rooms).filter((name) => /closet|supply/.test(name))
const STREET = Object.keys(inn.rooms).filter((name) => /street|outside/.test(name))
const OPEN = Object.fromEntries(
  Object.values(inn.rooms).flatMap(({ doors }) => doors.map(({ id }) => [id, true])),
)
export const createBusybody = (id: string, seed: number, sleeps: boolean) => {
  let random = seedRandom(seed * 77 + id.length + id.charCodeAt(0))
  const draw = (max: number) => {
    const next = randomBelow(random, max)
    random = next.random
    return next.value
  }
  let goal: Place | undefined
  let left = 0
  let stays = 0
  let isAway = 0
  let ways: ReturnType<typeof waysFrom> | undefined
  let end = 0
  const pick = (state: GameState): Place => {
    const me = state.players.find((p) => p.id === id)!
    const here = roomAt(inn, me.place)
    const guests = state.guests.filter((g) => ["wait", "complain", "checkOut"].includes(g.plan)).map((g) => g.place)
    const wanted = state.guests.filter((g) => g.wants && g.room).map((g) => middleOf(inn.guestRooms[g.room!].keySlot))
    const rooms = Object.entries(inn.rooms).filter(([name]) => name === here || draw(4) === 0)
    const things: Place[] = [
      ...rooms.flatMap(([, r]) => [
        ...r.fixtures.filter((f) => !state.fixtures[f.id].done).map(middleOf),
        ...r.doors.map(middleOf),
        ...(r.bin ? [middleOf(r.bin)] : []),
        ...(r.can ? [middleOf(r.can)] : []),
        ...Object.values(r.markers),
      ]),
      ...[state.litter, state.bags, state.towels, state.cups, state.linen].flatMap((all) =>
        Object.values(all).flatMap((at) => (at.kind === "floor" ? [at] : [])),
      ),
      ...state.mud,
      ...Object.values(inn.guestRooms).map(({ keySlot }) => middleOf(keySlot)),
      ...guests, ...guests, ...guests, ...wanted,
      ...state.guests.map((g) => g.place),
      ...(state.maid.here ? [state.maid.here.place] : []),
      inn.desk ? middleOf(inn.desk) : me.place,
      ...inn.playerStarts,
    ]
    const held = [state.litter, state.bags, state.towels, state.cups, state.linen].some((all) =>
      Object.values(all).some((at) => at.kind === "carried" && at.by === id))
    if (held && draw(4) > 0) {
      const to = [
        ...THINGS[here], ...CLOSET.flatMap((name) => THINGS[name]), ...CLOSET.flatMap((name) => THINGS[name]),
        ...(Object.keys(state.bags).length ? STREET.flatMap((name) => THINGS[name]) : []),
        ...state.guests.map((g) => g.place), ...state.guests.filter((g) => g.wants).flatMap((g) => [g.place, g.place, g.place]),
      ]
      return to[draw(to.length)]
    }
    if (state.phone.rings && inn.desk && draw(4) > 0) return inn.playerStarts[draw(inn.playerStarts.length)]
    if (draw(5) === 0) return THINGS[here][draw(THINGS[here].length)]
    const near = things.filter((t) => distance(t, me.place) < 9 * CONFIG.unitsPerTile)
    const from = near.length > 0 && draw(3) > 0 ? near : things
    return from[draw(from.length)]
  }
  return (state: GameState): PlayerInput => {
    const me = state.players.find((p) => p.id === id)
    if (!me) return NO_INPUT
    if (isAway > 0) {
      isAway -= 1
      return { ...NO_INPUT, away: "briefly" }
    }
    if (id !== "ann" && draw(9000) === 0) isAway = 200
    const asked = state.step % 15 === 0 ? askedOf(inn, state, id) : null
    if (asked) {
      if (asked.choices.length > 0)
        return { ...NO_INPUT, choice: asked.choices[draw(asked.choices.length)] }
      return { ...NO_INPUT, interactPressed: true }
    }
    if (me.talk && draw(300) !== 0 && left <= 0) return NO_INPUT
    const can = state.step % 4 === 0 ? interactionsOf(inn, state, me, CONFIG) : null
    if (stays > 0) {
      stays -= 1
      return { ...NO_INPUT, interactHeld: true }
    }
    if (can?.hold && draw(3) === 0) {
      stays = 40 + draw(120)
      return { ...NO_INPUT, interactPressed: true, interactHeld: true }
    }
    if (can?.tap && (can.tap.kind !== "goToBed" || sleeps) && draw({ door: 6, putDown: 150, putBack: 4, returnTowel: 60, returnCup: 60, needsLinen: 20, needsTowels: 20, canFull: 20, binFull: 20, greet: 20, chat: 20 }[can.tap.kind as string] ?? 2) === 0)
      return { ...NO_INPUT, interactPressed: true }
    if (!goal || left <= 0) {
      goal = pick(state)
      left = 60 + draw(200)
      ways = undefined
    }
    left -= 1
    if (!ways || state.step % 10 === 0) {
      ways = waysFrom(OPEN, me.place)
      end = ways.cells.reduce((b, c) =>
        distance(FLOOR.cells[c].at, goal!) < distance(FLOOR.cells[b].at, goal!) ? c : b)
    }
    const go = stepTo(me.place, ways, end)
    if (go.moveX === 0 && go.moveY === 0) left -= 8
    return left % 200 > 120 ? { ...go, runs: true } : go
  }
}
