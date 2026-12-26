import { isNight } from "./bedtime"
import { saidAside } from "./aside"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { randomBelow } from "@/src/shared/sim/random"
import { isInReach } from "./reach"
import { withChanged } from "./shared"
import { bodyOf } from "./standing"
import type { Bob, GameState, Guest, Player } from "./state"
import { isStayingOn } from "./stays"
import { distance, roomAt, suiteOf, type Rect, type World } from "./world"

/*
 * On some later evenings a man in a good suit comes in from the street, drunk, who looks for
 * his wife. He is Bob, and which room she has he doesn't know. Left alone he knocks at one door
 * after another, but hers, and wakes who sleeps there. Then he lies down on the floor in front
 * of the one that is left, until the morning.
 *
 * A player can take him along, and knock with him at any door, until somebody claims him. She
 * rings the desk about him, and says which room she has. What becomes of him from step to step
 * is in stepBob.ts. He is no guest: see outsiders.ts.
 */

/** His id, and that of his wife for who is on the phone with her. No guest has these. */
export const BOB = "bob"
export const JANE = "bobs-wife"

/** What a tap beside him does, or one at a door with him along. */
export type BobTap =
  | Readonly<{ kind: "takeBob" }>
  | Readonly<{ kind: "knockForBob"; room: string }>

/** Whether a guest is in their room, or its bathroom, to open the door. */
const isIn = (world: World, guest: Guest) =>
  guest.room !== null &&
  isStayingOn(guest) &&
  suiteOf(world, roomAt(world, guest.place)) === guest.room

/** Who is in this room, if it is theirs. */
export const hostOf = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  room: string,
): Guest | undefined =>
  guests.find((guest) => guest.room === room && isIn(world, guest))

/** The rooms that somebody is in. */
export const roomsWithSomebody = (
  world: World,
  { guests }: Pick<GameState, "guests">,
): readonly string[] =>
  guests.flatMap((guest) =>
    guest.room !== null && isIn(world, guest) ? [guest.room] : [],
  )

/** His wife, for as long as she stays. */
export const wifeOf = ({
  strayBob: bob,
  guests,
}: Pick<GameState, "strayBob" | "guests">): Guest | undefined =>
  guests.find((guest) => guest.id === bob?.wife && isStayingOn(guest))

/** The state in which he comes in, or the same if nobody is there to be his, or to see him. */
export const bringBob = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step } = state
  const { looks, ringsAfter } = config.bob
  const place = world.wayOut
  const there = state.guests.filter((guest) => isIn(world, guest))
  if (state.strayBob || !place || there.length === 0 || isNight(state))
    return state
  const taken = state.guests.map((guest) => guest.look)
  // As good as by chance, as nobody knows the step
  const wife = there[randomBelow(step, there.length).value]
  return {
    ...state,
    strayBob: {
      ...{ look: looks.find((look) => !taken.includes(look)) ?? looks[0] },
      ...{ wife: wife.id, place, does: "waits", since: step, tried: [] },
      ringsAt: Math.floor(timeOf(state, config)) + ringsAfter,
    },
  }
}

const TAKEN: readonly Bob["does"][] = ["goesIn", "leaves", "knocks"]

/** Him and what a tap beside him does, for who could take him along. */
export const bobTapOf = (
  world: World,
  { strayBob: bob }: Pick<GameState, "strayBob">,
  { id, place }: Player,
  config: Config,
): (Rect & Readonly<{ tap: BobTap }>) | null => {
  if (!bob || bob.by === id || TAKEN.includes(bob.does)) return null
  if (roomAt(world, place) !== roomAt(world, bob.place)) return null
  const body = bodyOf(bob, config)
  return isInReach(place, body, config)
    ? { ...body, tap: { kind: "takeBob" } }
    : null
}

/** What a tap at a door does for who has him along, if somebody is in there and he hasn't knocked yet. */
export const knockTapOf = (
  world: World,
  state: Pick<GameState, "strayBob" | "guests">,
  { id, place }: Player,
  config: Config,
): BobTap | null => {
  const { strayBob: bob } = state
  if (!bob || bob.by !== id || bob.does !== "follows") return null
  const here = roomAt(world, place)
  const near = config.bob.letsGoTiles * config.unitsPerTile
  if (roomAt(world, bob.place) !== here || distance(place, bob.place) > near)
    return null
  const room = roomsWithSomebody(world, state).find((each) => {
    const door = world.rooms[here].doors.find(({ to }) => to.room === each)
    return (
      door !== undefined &&
      !bob.tried.includes(each) &&
      isInReach(place, door, config)
    )
  })
  return room === undefined ? null : { kind: "knockForBob", room }
}

/** The state after such a tap, from this step on, unless somebody else has been faster. */
export const seeToBob = <T extends Pick<GameState, "strayBob" | "players">>(
  state: T,
  tap: BobTap,
  by: string,
  since: number,
  config: Config,
): T => {
  const { strayBob: bob, players } = state
  if (!bob || TAKEN.includes(bob.does)) return state
  const { to: _, through: __, ...rest } = bob
  void [_, __]
  if (tap.kind === "knockForBob")
    return bob.by === by
      ? {
          ...state,
          strayBob: {
            ...{ ...rest, does: "knocks", to: tap.room, since },
            says: { line: "looksForJane", since },
          },
        }
      : state
  // Whoever has just been taken along is asked by nobody else in the same step.
  if (bob.by !== undefined && bob.since === since) return state
  const says = {
    line: bob.does === "lies" ? "wallWasSoft" : "areYouJane",
    since: since + config.replySteps,
  } as const
  return {
    ...state,
    strayBob: {
      ...{ ...rest, does: "follows", by, since, says },
      // Who is in a doorway goes on through it first.
      ...(bob.through && { through: bob.through }),
    },
    players: withChanged(players, by, (player) =>
      saidAside(player, "weWillFindJane", since),
    ),
  }
}
