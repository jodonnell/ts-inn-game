import { bedOf, isInBed } from "./beds"
import { timeOf } from "./clock"
import type { Config } from "./config"
import { roomsInView } from "./doors"
import { isInSuite } from "./intruding"
import { isLivedIn } from "./openRooms"
import { numberIn, randomBelow, seedRandom } from "@/src/shared/sim/random"
import { staffIn } from "./staff"
import type { GameState } from "./state"
import { roomAt, type World } from "./world"

/*
 * The cat that the inn has bought. Now and then it lies down on a bed that is made, in a
 * guest room with nobody in it, and nobody ever sees how it got in. While it is
 * there the bed is as good as before, and guests take the room with it. A player beside it can
 * shoo it off with a press. Otherwise it gets up by itself in the end, or as somebody lies down there. In
 * between it is on its cushion in the lobby.
 *
 * No mouse comes in any more on later days, either: see troubles.ts.
 *
 * It has random numbers of its own, so that it changes nothing else that is drawn.
 */

type Cat = NonNullable<GameState["cat"]>

/** What a tap beside a bed with the cat on it does. */
export type ShooTap = Readonly<{ kind: "shoo"; bed: string }>

export const isCatOn = (
  { cat }: Pick<GameState, "cat">,
  bed: string,
): boolean => cat?.on === bed

/** The beds of a room with the cat on them, each with the tap that shoos it off. */
export const catsIn = (
  { rooms }: World,
  state: Pick<GameState, "cat">,
  room: string,
) =>
  rooms[room].fixtures
    .filter(({ id }) => isCatOn(state, id))
    .map((bed) => ({
      ...bed,
      tap: { kind: "shoo", bed: bed.id } satisfies ShooTap,
    }))

/** The cat once it is up from wherever it was, until it lies down on a bed again. */
const prowling = (random: number, now: number, config: Config): Cat => {
  const lasts = numberIn(config.innShop.cat.prowls, random)
  return { random: lasts.random, until: Math.floor(now) + lasts.value }
}

/** The state once a player has shooed it off a bed. A second who does finds it gone. */
export const shooCat = <T extends Pick<GameState, "cat">>(
  state: T,
  { bed }: ShooTap,
  before: Pick<GameState, "step">,
  config: Config,
): T =>
  state.cat && isCatOn(state, bed)
    ? {
        ...state,
        cat: prowling(state.cat.random, timeOf(before, config), config),
      }
    : state

/** The beds that it could lie down on now. */
const bedsForIt = (world: World, state: GameState): readonly string[] => {
  const { players, guests, doors, closedRooms, fixtures } = state
  const seen = players
    .filter(({ away, inBed }) => !away && inBed === undefined)
    .flatMap(({ place }) => roomsInView(world, doors, roomAt(world, place)))
  const everybody = [...players, ...guests, ...staffIn(state)]
  return Object.keys(world.guestRooms).flatMap((room) => {
    const bed = bedOf(world, room)
    const isFree =
      bed !== undefined &&
      fixtures[bed.id].done &&
      !closedRooms.includes(room) &&
      !isLivedIn(state, room) &&
      !seen.includes(room) &&
      !everybody.some((each) => each && isInSuite(world, room, each.place))
    return isFree ? [bed.id] : []
  })
}

/** Whether it can stay on the bed that it is on. */
const canStay = (world: World, state: GameState, on: string): boolean => {
  const { fixtures, guests, closedRooms } = state
  const room = Object.keys(world.guestRooms).find(
    (each) => bedOf(world, each)?.id === on,
  )
  return (
    room !== undefined &&
    fixtures[on].done &&
    !closedRooms.includes(room) &&
    !isLivedIn(state, room) &&
    !guests.some((guest) => guest.room === room && isInBed(guest))
  )
}

/** What the cat does in a step, once the inn has one. */
export const stepCat = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "cat"> => {
  const { innOwns, step, cat } = state
  if (!innOwns.includes("cat")) return {}
  const now = timeOf(state, config)
  if (!cat) return { cat: prowling(seedRandom(step), now, config) }
  const isDue = now >= cat.until
  if (cat.on !== undefined)
    return isDue || !canStay(world, state, cat.on)
      ? { cat: prowling(cat.random, now, config) }
      : { cat }
  const beds = isDue ? bedsForIt(world, state) : []
  if (beds.length === 0) return { cat }
  const bed = randomBelow(cat.random, beds.length)
  const lasts = numberIn(config.innShop.cat.naps, bed.random)
  return {
    cat: {
      ...{ random: lasts.random, on: beds[bed.value] },
      until: Math.floor(now) + lasts.value,
    },
  }
}
