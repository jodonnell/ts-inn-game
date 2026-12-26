import { describe, expect, it } from "vitest"
import { isAsleep } from "@/src/sim/beds"
import { singsNow } from "@/src/sim/choir"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { insideFrontDoor, roundThings } from "@/src/sim/ways"
import { distance, placeOf, roomAt, type Place } from "@/src/sim/world"

/*
 * What becomes of a choir with one player there who leads its singers out one by one, and
 * with nobody there who does: see choir.ts.
 */

const door = frontDoorOf(world)!
const OUTSIDE = placeOf(world.rooms, door.to)
const INSIDE = insideFrontDoor(world)!
const LOBBY = roomAt(world, world.desk)

/** Which way to walk from here, towards a place in the lobby or right outside. */
const towards = (from: Place, to: Place): Partial<PlayerInput> => {
  const off = CONFIG.playerSpeed / 2 + 1
  const isIn = (place: Place) => place.y >= INSIDE.y - off
  const isAtDoor = Math.abs(from.x - INSIDE.x) <= off
  const next =
    isIn(from) && (isIn(to) || !isAtDoor || from.y > INSIDE.y + off)
      ? roundThings(world, LOBBY, from, isIn(to) ? to : INSIDE, CONFIG)
      : isIn(to)
        ? INSIDE
        : to
  const sign = (far: number) => (far > off ? 1 : far < -off ? -1 : 0)
  return { moveX: sign(next.x - from.x), moveY: sign(next.y - from.y) }
}

/** What somebody does who leads out one after another. */
const leadsOut = (state: GameState): PlayerInput => {
  const [ann] = state.players
  const singers = state.choir?.singers ?? []
  const { tap } = interactionsOf(world, state, ann, CONFIG)
  const interactPressed =
    state.step % 10 === 0 &&
    (tap?.kind === "coax" ||
      (tap?.kind === "door" && tap.door === door.id && !state.doors[door.id]))
  const isLeading = singers.some(({ after }) => after === ann.id)
  const [nearest] = singers
    .filter(({ out, way }) => !out && !way)
    .toSorted(
      (one, other) =>
        Number(singsNow(state, other)) - Number(singsNow(state, one)) ||
        distance(one.place, ann.place) - distance(other.place, ann.place),
    )
  const to = isLeading ? OUTSIDE : nearest?.place
  return {
    ...NO_INPUT,
    ...(to && towards(ann.place, to)),
    interactPressed,
  }
}

/** The end of it, and how many slept as it began. */
const played = (seed: number, input: (state: GameState) => PlayerInput) => {
  const game = laterDay(world, { seed, players: ["ann"], event: "choir" })
  const [ann] = game.players
  let state: GameState = { ...game, players: [{ ...ann, place: world.desk }] }
  while (!state.choir) state = tick(world, state, {})
  const start = state
  while (state.choir?.ends === undefined)
    state = tick(world, state, { ann: input(state) })
  return {
    asleep: start.guests.filter(isAsleep).length,
    woke: state.choir.woke,
    isGood: (state.earned?.inAll ?? 0) > 0,
    steps: state.step - start.step,
  }
}

const SEEDS = [1, 2, 3, 4, 5, 6]
const sum = (numbers: readonly number[]) => numbers.reduce((a, b) => a + b, 0)

describe("a choir", () => {
  const ignored = SEEDS.map((seed) => played(seed, () => NO_INPUT))
  const led = SEEDS.map((seed) => played(seed, leadsOut))

  it("wakes most who sleep if nobody sees to it", () => {
    const woken = sum(ignored.map(({ woke }) => woke))
    expect(woken).toBeGreaterThan(
      0.5 * sum(ignored.map(({ asleep }) => asleep)),
    )
  })

  it("is led out by one player alone, mostly for a tip", () => {
    const good = led.filter(({ isGood }) => isGood)
    expect(good.length).toBeGreaterThan(SEEDS.length / 2)
    led.forEach(({ steps }, i) => {
      expect(steps).toBeLessThan(ignored[i].steps)
    })
  })
})
