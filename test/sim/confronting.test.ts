import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { hasLoot, lootInHand, lootOf, NO_LOOT } from "@/src/sim/loot"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import { HOUR } from "./saturday"
import { PRESS, playerOf, withGuest } from "./states"

/*
 * Players who ask a guest whether they have taken things of the inn: see confronting.ts.
 */

const OTHER = "room-3"
const NOON = 12 * HOUR
const quiet = morning({
  ...{ rooms: [ROOM, OTHER], minutes: NOON },
  change: { busyUntil: NOON + 5 * HOUR },
})
/** The thief is on the way home with a towel, and has another there. */
const carrying = untilSo(
  withGuest(quiet, guestIn(quiet).id, {
    thief: { took: { ...NO_LOOT, towel: 1 }, nextAt: NOON },
  }),
  (state) => {
    const { place, thief } = guestIn(state)
    const { hallwayEntrance } = world.guestRooms[ROOM]
    return (
      thief?.carries !== undefined &&
      Math.abs(place.x - hallwayEntrance.x) < 4 * CONFIG.unitsPerTile
    )
  },
  ...([NEVER, 2 * HOUR] as const),
).at(-1)!
/** And so is the other guest, from a walk, with nothing in hand. */
const both = withGuest(carrying, guestIn(carrying, OTHER).id, {
  ...{ plan: "goUp", doing: "toBed", busyUntil: undefined },
  place: world.guestRooms[OTHER].hallwayEntrance,
})
const beside = (state: GameState, room: string): GameState => ({
  ...state,
  players: state.players.map((player) =>
    player.id === "ann"
      ? { ...player, place: guestIn(state, room).place }
      : player,
  ),
})
const run = (state: GameState, input: PlayerInput = NO_INPUT) =>
  tick(world, state, { ann: input }, NEVER)
const tapOf = (state: GameState) =>
  interactionsOf(world, state, playerOf(state), CONFIG).tap
const until = (state: GameState, isSo: (state: GameState) => boolean) => {
  let now = state
  for (let i = 0; !isSo(now); i += 1) {
    if (i > 1000) throw new Error("It never came to that")
    now = run(now)
  }
  return now
}
const isAsked = (state: GameState) =>
  (toldTo(world, state, "ann", NEVER)?.choices.length ?? 0) > 0
/** Once a player has asked one of them this, and it has been said to the end. */
const askedIn = (room: string, choice: "askIfOurs" | "wishThemWell") => {
  const asks = run(beside(both, room), PRESS)
  const answered = run(until(asks, isAsked), { ...NO_INPUT, choice })
  return {
    ...{ asks, answered },
    over: until(answered, (state) => playerOf(state).talk === undefined),
  }
}

describe("a guest whom players ask about what is missing", () => {
  it("can be asked on their way, once anything is, with nothing to tell them apart", () => {
    for (const room of [ROOM, OTHER]) {
      const { id } = guestIn(both, room)
      expect(tapOf(beside(both, room))).toEqual({ kind: "talk", guest: id })
      const { asks } = askedIn(room, "wishThemWell")
      expect(playerOf(asks).talk).toMatchObject({ guest: id, line: "whatIsIt" })
    }
    const honest = withGuest(both, guestIn(both).id, { thief: undefined })
    expect(tapOf(beside(honest, OTHER))?.kind).not.toBe("talk")
  })

  it("stands still for that", () => {
    const { asks } = askedIn(OTHER, "wishThemWell")
    const later = until(asks, isAsked)
    expect(guestIn(later, OTHER).place).toEqual(guestIn(asks, OTHER).place)
  })

  it("gives all of it back, if they have it", () => {
    const { answered, over } = askedIn(ROOM, "askIfOurs")
    expect(playerOf(answered).talk!.line).toBe("isCaught")
    const thief = guestIn(over)
    expect(hasLoot(thief)).toBe(false)
    expect(lootInHand(thief)).toBeUndefined()
    const { towel } = lootOf(guestIn(both))
    expect(towel).toBeGreaterThan(0)
    expect(over.laundry.towels).toBe(both.laundry.towels + towel)
    expect(reasonsOf(thief, CONFIG)).not.toContain("accused")
    expect(stateOf(over, world)).toBe(over)
    // And goes home, and never does it again.
    const later = untilSo(
      over,
      (state) => guestIn(state).plan === "stay",
      NEVER,
      2 * HOUR,
    ).at(-1)!
    const evening = untilSo(
      later,
      (state) => state.step > later.step + 2000,
      ...([NEVER, 5 * HOUR] as const),
    )
    expect(evening.some((state) => hasLoot(guestIn(state)))).toBe(false)
  })

  it("minds it if they haven't, but once", () => {
    const { answered, over } = askedIn(OTHER, "askIfOurs")
    expect(playerOf(answered).talk!.line).toBe("isInsulted")
    const insulted = guestIn(over, OTHER)
    const stars = CONFIG.stars.accused
    expect(stars).toBeLessThan(0)
    const before = happinessOf(guestIn(both, OTHER), CONFIG)
    expect(happinessOf(insulted, CONFIG)).toBe(before + stars)
    expect(reasonsOf(insulted, CONFIG)).toContain("accused")
    expect(hasLoot(guestIn(over))).toBe(true)
    expect(stateOf(over, world)).toBe(over)
  })

  it("minds nothing if they are only wished well, or left standing", () => {
    const same = ({ accused, ignored, answer }: Guest) => [
      ...[accused, ignored, answer],
    ]
    const { over, asks } = askedIn(OTHER, "wishThemWell")
    expect(same(guestIn(over, OTHER))).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    const far = {
      ...asks,
      players: asks.players.map((each) => ({ ...each, place: world.desk })),
    }
    const left = run(far)
    expect(playerOf(left).talk).toBeUndefined()
    expect(same(guestIn(left, OTHER))).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })

  it("can be asked on their last way out too, with it in their hands", () => {
    const { id } = guestIn(both)
    const thief = { took: { ...NO_LOOT, mug: 1 }, nextAt: NOON }
    const leaves = withGuest(both, id, {
      ...{ plan: "leave", doing: undefined, place: world.desk, thief },
    })
    expect(lootInHand(guestIn(leaves))).toBe("mug")
    const asks = run(beside(leaves, ROOM), PRESS)
    const answered = run(until(asks, isAsked), {
      ...NO_INPUT,
      choice: "askIfOurs",
    })
    const over = until(answered, ({ players }) => !playerOf({ players }).talk)
    expect(hasLoot(guestIn(over))).toBe(false)
  })
})
