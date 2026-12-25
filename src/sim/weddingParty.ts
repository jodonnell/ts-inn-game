import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { longOf, wayBetween, type Way } from "./morningPlan"
import { lineSteps } from "./speech"
import type { GameState, Guest } from "./state"
import { partWay, roomAt, type Place, type World } from "./world"

/*
 * Who is there for a wedding in the lobby: where each of them is, and what they say. They
 * are no guests of the inn, and have no room. All of it follows from the step and from
 * `wedding` in the state, so none of it is kept. What they do to the inn is in wedding.ts,
 * and `asSeen` in uproar.ts has them drawn and heard as guests are.
 */

/** Where the two stand, if this inn has a place for a wedding. */
const altarOf = (world: World): Place | undefined =>
  world.rooms[roomAt(world, world.desk)].markers.wedding

/** Whether there can be one: with a place for it, a desk to ask at, and a street. */
export const canWed = (world: World): boolean =>
  Boolean(altarOf(world) && world.counter && world.wayOut)

/** A walk from a step on. Before that they aren't there, or stand where the last one led. */
type Walk = Readonly<{ way: Way; since: number }>

const known = new WeakMap<World, Map<string, Way>>()

/** The way from one place to another, which is worked out once. */
const wayFrom = (world: World, from: Place, to: Place, config: Config): Way => {
  const ways = known.get(world) ?? new Map<string, Way>()
  known.set(world, ways)
  const id = [from.x, from.y, to.x, to.y].join()
  const way = ways.get(id) ?? wayBetween(world, from, to, config)
  ways.set(id, way)
  return way
}

/** How many steps it takes to walk a way. */
const stepsFor = (way: Way, { wedding, stepsPerSecond }: Config) =>
  Math.ceil((longOf(way) / wedding.pace) * stepsPerSecond)

const farAt = ({ way, since }: Walk, step: number, config: Config) =>
  Math.min(
    longOf(way),
    ((step - since) * config.wedding.pace) / config.stepsPerSecond,
  )

const placeAt = (walk: Walk, step: number, config: Config): Place => {
  const { corners, lengths } = walk.way
  const far = farAt(walk, step, config)
  const next = lengths.findIndex((length) => length > far)
  if (next === -1) return corners[corners.length - 1]
  const share = (far - lengths[next - 1]) / (lengths[next] - lengths[next - 1])
  return partWay(corners[next - 1], corners[next], share)
}

/** Someone who is there: all their walks so far, and all to come, in order. */
type Member = Readonly<{
  id: string
  look: number
  walks: readonly Walk[]
  says?: Guest["says"]
}>

type When = Pick<GameState, "step" | "playFrom" | "wedding">

const ASKS = "weddingAsks" satisfies LineId

/** Who asks for it: how they come to the desk, and go again. */
const asking = (
  world: World,
  { booked }: NonNullable<GameState["wedding"]>,
  config: Config,
): Member & Readonly<{ pays: number }> => {
  const { behind } = world.counter!
  // At the end of the desk, clear of the guests, who wait in a row from the bell
  const atDesk = { x: behind.x + behind.width, y: world.desk.y }
  const comes = wayFrom(world, world.wayOut!, atDesk, config)
  const since = booked + stepsFor(comes, config)
  const pays = since + lineSteps(ASKS, config)
  return {
    ...{ id: "wedding-1", look: 0, pays, says: { line: ASKS, since } },
    walks: [
      { way: comes, since: booked },
      { way: wayFrom(world, atDesk, world.wayOut!, config), since: pays },
    ],
  }
}

/** The step of the first state in which it is paid for. */
export const paysAt = (
  world: World,
  wedding: NonNullable<GameState["wedding"]>,
  config: Config,
): number => asking(world, wedding, config).pays

/** All who are there at any time, whether they are now or not. */
const membersOf = (
  world: World,
  wedding: NonNullable<GameState["wedding"]>,
  config: Config,
): readonly Member[] => [asking(world, wedding, config)]

/** The walk that somebody is on, or whose end they stand at, or null if they aren't there. */
const walkOf = ({ walks }: Member, step: number, config: Config) => {
  const walk = walks.findLast(({ since }) => since <= step)
  const isLast = walk === walks[walks.length - 1]
  return !walk || (isLast && farAt(walk, step, config) >= longOf(walk.way))
    ? null
    : walk
}

/** They as a guest, for who draws one. */
const AS_GUEST = {
  ...{ plan: "stay", room: null },
  ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
  tired: { level: 0, at: 0, rises: 0, falls: 0, isFalling: true },
  restless: { level: 0, at: 0, rises: 0 },
  ...{ cameOn: 0, checksOut: 1, asked: false, moved: false, wrong: null },
  ...{ looked: 0, wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
} as const satisfies Omit<Guest, "place" | "id" | "look">

/** Who is there for the wedding now, as guests are drawn. */
export const partyAt = (
  world: World,
  { step, wedding }: When,
  config: Config,
): readonly Guest[] =>
  wedding === undefined
    ? []
    : membersOf(world, wedding, config).flatMap((member): Guest[] => {
        const walk = walkOf(member, step, config)
        if (!walk) return []
        const { id, look, says } = member
        const isSaid =
          says !== undefined &&
          step >= says.since &&
          step < says.since + lineSteps(says.line, config)
        return [
          {
            ...{ ...AS_GUEST, id, look, place: placeAt(walk, step, config) },
            ...(isSaid && { says }),
          },
        ]
      })

/** So many seconds before and after somebody goes through a door it is open. */
const DOOR = 0.3

/** The doors that are open for them, by their ids. */
export const doorsForParty = (
  world: World,
  { step, wedding }: When,
  config: Config,
): readonly string[] =>
  wedding === undefined
    ? []
    : membersOf(world, wedding, config).flatMap((member) => {
        const walk = walkOf(member, step, config)
        if (!walk) return []
        const { pace } = config.wedding
        const far = farAt(walk, step, config)
        return walk.way.doors
          .filter(
            ({ from, until }) =>
              far >= from - DOOR * pace && far <= until + DOOR * pace,
          )
          .map(({ id }) => id)
      })
