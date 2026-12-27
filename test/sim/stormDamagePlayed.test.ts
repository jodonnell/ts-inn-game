import { describe, expect, it } from "vitest"
import { innWorld as world } from "@/src/sim/rooms"
import { CONFIG } from "@/src/sim/config"
import { isTaken } from "@/src/sim/freeRooms"
import { keyCarriedBy } from "@/src/sim/keys"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { askedOf } from "@/src/sim/report"
import { createGame, type GameState } from "@/src/sim/state"
import { isNewWithoutRoom } from "@/src/sim/standing"
import { tick } from "@/src/sim/tick"
import { stateOf } from "@/src/sim/check"
import { doorOf } from "@/src/sim/doors"
import { middleOf } from "@/src/sim/world"
import { partWay } from "../places"
import { dusted } from "../dusted"
import { playUntil } from "./sallysDay"
import { DAY, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"
import { allDone } from "./allDone"

/*
 * The storm gets into two guest rooms on Saturday, played from the day before by somebody who
 * serves at the front desk: see stormDamage.test.ts for each rule by itself.
 */

const PLAYERS = ["ann", "bob"]
const CLOSING = Object.keys(world.guestRooms).filter(
  (room) => world.guestRooms[room].closesOn !== undefined,
)
const dayOfClosing = (room: string) => world.guestRooms[room].closesOn!

describe("from Friday afternoon through Saturday, with somebody at the front desk", () => {
  const [day] = CLOSING.map(dayOfClosing)
  const [, held] = CLOSING
  const { doorway } = doorOf(world, held)!
  const { hallwayEntrance } = world.guestRooms[held]
  const inDoorway = partWay(middleOf(doorway!), hallwayEntrance, 0.2)
  const walksOffAt = day * DAY + 15 * HOUR

  /** The inn once all there is to do in it has been done. */
  const cleaned = (state: GameState): GameState => ({
    ...{ ...state, mud: [], ...dusted(world) },
    mice: Object.fromEntries(
      Object.keys(state.mice).map((room) => [room, "gone"]),
    ),
    fixtures: allDone(state.fixtures),
    litter: Object.fromEntries(
      Object.keys(state.litter).map((id) => [id, { kind: "putAway" }]),
    ),
  })

  /** Ann behind the counter, and Bob, if he plays too, in the doorway of the held room. */
  const inPlace = (state: GameState, bobAt = inDoorway): GameState => ({
    ...state,
    players: state.players.map((player, i) => ({
      ...player,
      place: i === 0 ? middleOf(world.counter!.behind) : bobAt,
    })),
  })

  /** Ann takes a key that can be given to somebody, without walking to the rack for it. */
  const withKey = (state: GameState): GameState => {
    const { keys, guests } = state
    if (keyCarriedBy(keys, "ann") !== undefined) return state
    const room = roomsToGiveIn(world, state).find(
      (each) => keys[each] === "rack" && !isTaken(guests, each),
    )
    if (room === undefined) return state
    return {
      ...state,
      keys: { ...keys, [room]: { kind: "player", id: "ann" } },
    }
  }

  /**
   * Ann is in place, and the first guest in the held room. Bob is in nobody's way until
   * the day of the storm.
   */
  const opened = (seed: number, players: readonly string[]): GameState => {
    const [morning] = playUntil(
      createGame(world, { seed, players }),
      (day - 1) * DAY + 13 * HOUR,
    ).slice(-1)
    const first = morning.guests.find(({ plan }) => plan === "wait")!
    const place = world.guestRooms[held].guestDestination
    const { keys, ...rest } = morning
    const holder = { kind: "guest", id: first.id } as const
    const given = { ...rest, keys: { ...keys, [held]: holder } }
    const start: GameState = {
      ...inPlace(cleaned(given), world.desk),
      guests: morning.guests.map((guest) =>
        guest === first
          ? {
              ...guest,
              plan: "inspect",
              room: held,
              place,
              waited: 0,
            }
          : guest,
      ),
    }
    expect(stateOf(start, world)).toBe(start)
    return start
  }

  /** Ann talks to whoever is there, and has them take a room if she can. */
  const serves = (state: GameState): PlayerInput => {
    const asked = askedOf(world, state, "ann")
    if (asked) {
      const offer = asked.choices.find((id) =>
        ["roomIsReady", "weHaveRoom"].includes(id),
      )
      return { ...NO_INPUT, choice: offer ?? asked.choices[0] ?? null }
    }
    const [ann] = state.players
    const { tap } = interactionsOf(world, state, ann, CONFIG)
    return tap?.kind === "talk" ? PRESS : NO_INPUT
  }
  /** Bob stands in the doorway of a room until he walks off along the hallway's width. */
  const walksOff = (state: GameState): PlayerInput => ({
    ...NO_INPUT,
    moveY:
      minutesOf(state) < walksOffAt
        ? 0
        : (Math.sign(hallwayEntrance.y - inDoorway.y) as -1 | 1),
  })

  /** What they have done by when on the day, without playing it. */
  const DONE = [
    // They sleep in their own beds, and are back before the first guest leaves.
    { by: day * DAY + 7 * HOUR, done: (state: GameState) => inPlace(state) },
    ...[10, 12, 14, 16].map((hour) => ({
      ...{ by: day * DAY + hour * HOUR, done: cleaned },
    })),
  ]

  const play = (seed: number, players: readonly string[]) => {
    const states = [opened(seed, players)]
    const isOver = () => minutesOf(states.at(-1)!) >= day * DAY + 23 * HOUR
    while (!isOver()) {
      const [before, last] = [states.at(-2), states.at(-1)!]
      const state = DONE.filter(
        ({ by }) => minutesOf(last) >= by && before && minutesOf(before) < by,
      ).reduce((now, { done }) => done(now), withKey(last))
      const inputs = { ann: serves(state), bob: walksOff(state) }
      const next = tick(world, state, inputs)
      // One with anybody shut in a closed room is refused: see check.test.ts.
      if (stateOf(next, world) !== next)
        throw new Error(`Refused at ${minutesOf(next)} in game ${seed}`)
      states.push(next)
    }
    return states
  }

  const SEEDS = [1, 2, 3]
  const GAMES = [["ann"], PLAYERS].map((players) =>
    SEEDS.map((seed) => play(seed, players)),
  )

  it.each(GAMES.map((games, i) => [i + 1, games] as const))(
    "closes both rooms on Saturday, each with nobody in it: with %s playing",
    (_, games) => {
      for (const states of games) {
        const last = states.at(-1)!
        expect(last.closedRooms.toSorted()).toEqual(CLOSING)
        for (const room of CLOSING) {
          const closing = states.findIndex((s) => s.closedRooms.includes(room))
          const [before, closed] = [states[closing - 1], states[closing]]
          expect(Math.floor(minutesOf(closed) / DAY)).toBe(day)
          expect(
            before.guests.some((g) => g.room === room && g.plan === "stay"),
          ).toBe(false)
          expect(closed.keys[room]).toBe("rack")
          for (const { closedRooms } of states.slice(closing))
            expect(closedRooms).toContain(room)
        }
      }
    },
  )

  it("holds the room open for as long as somebody stands in its doorway", () => {
    const [alone, together] = GAMES.map((games) =>
      games.map((states) =>
        minutesOf(states.find((s) => s.closedRooms.includes(held))!),
      ),
    )
    for (const [i, time] of together.entries()) {
      expect(time).toBeGreaterThanOrEqual(walksOffAt)
      expect(alone[i]).toBeLessThan(walksOffAt)
    }
  })

  it("has everybody who comes get a room that stays open, or leave", () => {
    const got = new Set<string>()
    for (const states of GAMES.flat()) {
      for (const { guests, closedRooms } of states)
        for (const { cameLater, cameOn, room } of guests) {
          if (!cameLater || cameOn !== day || room === null) continue
          expect(closedRooms).not.toContain(room)
          expect(CLOSING).not.toContain(room)
          got.add(room)
        }
      expect(states.at(-1)!.guests.filter(isNewWithoutRoom)).toEqual([])
    }
    expect(got.size).toBeGreaterThan(0)
  })
})
