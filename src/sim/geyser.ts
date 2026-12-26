import type { Config } from "./config"
import type { LineId } from "./dialogue"
import {
  eruptionIn,
  isErupting,
  isGeyserPuddle,
  plungingIn,
  puddleId,
} from "./erupting"
import {
  isToiletBlocked,
  toiletIdOf,
  toiletOf,
  type Work,
  workAfter,
} from "./jobs"
import { isBusy, isLooking } from "./minding"
import { isClosed } from "./openRooms"
import { canShoutFromRoom } from "./outage"
import { randomBelow } from "@/src/shared/sim/random"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Geyser, Guest, Mud } from "./state"
import { withWishGranted } from "./wishes"
import {
  distance,
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
  type World,
} from "./world"

/*
 * On some later days a toilet erupts: see troubles.ts. Its bathroom is under water, and
 * plunging it from anywhere in there ends that. Until then its water runs out into the
 * hallway, in puddles that are mopped like mud, and after a while the nearest other toilet
 * gurgles and then goes too, unless that is plunged before. Guests mind the water at their
 * door. It is over once nothing erupts any more, or by itself in the end, and then what
 * nobody has mopped dries.
 */

/** What the guest shouts whose toilet it is, one after the other, */
const SHOUTS = [
  ...(["toiletErupts", "waterEverywhere", "bringAMop"] as const),
] as const satisfies readonly LineId[]
/** and all that anybody does about it. */
const LINES: readonly LineId[] = [...SHOUTS, "toiletGurgles", "slippersSwim"]

/** The guest rooms whose toilet could go, and hasn't yet. */
const readyRooms = (
  world: World,
  state: Pick<
    GameState,
    "guests" | "closedRooms" | "geyser" | "kitchen" | "step" | "playFrom"
  >,
): readonly string[] =>
  Object.keys(world.guestRooms).filter(
    (room) =>
      toiletOf(world, room) !== undefined &&
      !isClosed(world, state, room) &&
      !isToiletBlocked(state.guests, room) &&
      !Object.hasOwn(state.geyser?.toilets ?? {}, room),
  )

/**
 * The state with a toilet erupting from now on, of somebody who can shout about it if
 * there is anybody. It stays as it is if one does already, or none can.
 */
export const startGeyser = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, guests } = state
  if (state.geyser) return state
  const ready = readyRooms(world, state)
  const heard = ready.filter((room) =>
    guests.some(
      (guest) =>
        guest.room === room && canShoutFromRoom(world, state, guest, config),
    ),
  )
  const among = heard.length > 0 ? heard : ready
  if (among.length === 0) return state
  // As good as by chance
  const room = among[randomBelow(step, among.length).value]
  const toilets = { [room]: { since: step, work: 0 } }
  return { ...state, geyser: { since: step, spreadsFrom: step, toilets } }
}

/** The toilets after a step in which these jobs were worked on. */
const plunged = (
  world: World,
  state: GameState,
  geyser: Geyser,
  worked: readonly Work[],
  { geyser: { plungeSteps } }: Config,
): Geyser["toilets"] =>
  shared(
    geyser.toilets,
    Object.fromEntries(
      Object.entries(geyser.toilets).map(([room, toilet]) => {
        if (toilet === "clear") return [room, toilet]
        // Its water never rises again.
        const work = Math.max(
          toilet.work,
          workAfter(worked, toiletIdOf(room), toilet.work),
        )
        const isOver = work >= plungeSteps || isClosed(world, state, room)
        if (isOver) return [room, "clear"]
        return [room, work === toilet.work ? toilet : { ...toilet, work }]
      }),
    ),
  )

/** Which toilet goes next, if any is left: the nearest to one that erupts. */
const nextRoom = (world: World, state: GameState): string | undefined => {
  const doorOf = (room: string) => world.guestRooms[room].hallwayEntrance
  const from = Object.keys(world.guestRooms).filter((room) =>
    isErupting(state, room),
  )
  const far = (room: string) =>
    Math.min(...from.map((each) => distance(doorOf(each), doorOf(room))))
  return readyRooms(world, state).toSorted(
    (one, other) => far(one) - far(other),
  )[0]
}

/** The geyser after a step, or none once nothing erupts any more. */
const goOn = (
  world: World,
  state: GameState,
  geyser: Geyser,
  worked: readonly Work[],
  config: Config,
): Geyser | undefined => {
  const { step } = state
  const { lastsSteps, spreadSteps, gurgleSteps, soothSteps } = config.geyser
  if (step >= geyser.since + lastsSteps) return undefined
  const toilets = plunged(world, state, geyser, worked, config)
  if (Object.values(toilets).every((toilet) => toilet === "clear"))
    return undefined
  const { next, ...others } = geyser
  if (next) {
    const { room } = next
    const work = workAfter(worked, toiletIdOf(room), next.work)
    if (work >= soothSteps || isClosed(world, state, room))
      return {
        ...{ ...others, spreadsFrom: step },
        toilets: { ...toilets, [room]: "clear" },
      }
    if (step >= next.at)
      return {
        ...{ ...others, spreadsFrom: step },
        toilets: { ...toilets, [room]: { since: step, work: 0 } },
      }
    return shared(geyser, {
      ...{ ...geyser, toilets },
      next: work === next.work ? next : { ...next, work },
    })
  }
  const now = shared(geyser, { ...geyser, toilets })
  if (step < geyser.spreadsFrom + spreadSteps - gurgleSteps) return now
  const room = nextRoom(world, { ...state, geyser: now })
  return room === undefined
    ? now
    : { ...now, next: { room, at: step + gurgleSteps, work: 0 } }
}

/** How far puddles are apart, in tiles. */
const APART = { x: 1.5, y: 1 }

/** Every spot in front of a guest room where a puddle of its water can lie, in order. */
export const puddleSpots = (
  world: World,
  room: string,
  { mudPatch: { width, height }, unitsPerTile }: Config,
): readonly Place[] => {
  if (!Object.hasOwn(world.guestRooms, room)) return []
  const door = world.guestRooms[room].hallwayEntrance
  const { floors, walls, furniture, fixtures } =
    world.rooms[roomAt(world, door)]
  const solid = [...walls, ...furniture, ...fixtures]
  return floors
    .flatMap((floor) => {
      const [right, down] = [APART.x * unitsPerTile, APART.y * unitsPerTile]
      const across = Math.floor((floor.width - width) / right)
      const along = Math.floor((floor.height - height) / down)
      return Array.from({ length: along + 1 }, (_, y) =>
        // Every other row lies further on, so that they stand in no lines.
        Array.from({ length: across }, (_, x) => ({
          x: Math.round(floor.x + (x + (y % 2) / 2) * right),
          y: Math.round(floor.y + y * down),
        })),
      ).flat()
    })
    .filter(
      (spot) =>
        !solid.some((each) => isOverlapping(each, { ...spot, width, height })),
    )
}

/** Where the next puddle of a room's water comes to lie: the free spot nearest to its door. */
const spotFor = (
  world: World,
  mud: GameState["mud"],
  room: string,
  config: Config,
): Place | undefined => {
  const { width, height } = config.mudPatch
  const door = world.guestRooms[room].hallwayEntrance
  const far = (spot: Place) =>
    distance(middleOf({ ...spot, width, height }), door)
  return puddleSpots(world, room, config)
    .filter(
      (spot) =>
        !mud.some((each) => isOverlapping(each, { ...spot, width, height })),
    )
    .toSorted((one, other) => far(one) - far(other))[0]
}

/** The floors after a step, with the water that has run out in it, or dried. */
const withPuddles = (
  world: World,
  state: GameState,
  config: Config,
): GameState["mud"] => {
  const { step, geyser } = state
  const { firstPuddle, puddleEvery, mostPuddles, driesEvery } = config.geyser
  if (!geyser) {
    const oldest = state.mud.find(isGeyserPuddle)
    return oldest && step % driesEvery === 0
      ? state.mud.filter((each) => each !== oldest)
      : state.mud
  }
  return Object.keys(geyser.toilets).reduce((mud, room) => {
    const toilet = eruptionIn(state, room)
    if (!toilet || mud.filter(isGeyserPuddle).length >= mostPuddles) return mud
    const since = step - toilet.since - firstPuddle
    if (since < 0 || since % puddleEvery > 0) return mud
    const spot = spotFor(world, mud, room, config)
    if (!spot) return mud
    const { width, height } = config.mudPatch
    const puddle: Mud = {
      ...{ ...spot, width, height },
      ...{ id: puddleId(step, room), work: 0 },
    }
    return [...mud, puddle]
  }, state.mud)
}

/** Whether there is a lot of water where a guest is, or at their door if they are in. */
const isAtTheirFeet = (
  world: World,
  { mud }: Pick<GameState, "mud">,
  { place, room }: Guest,
  { geyser: { mindsFrom, mindsTiles }, unitsPerTile }: Config,
): boolean => {
  const door =
    room === null ? undefined : world.guestRooms[room]?.hallwayEntrance
  const here = roomAt(world, place)
  const at = here === room ? door : place
  if (!at) return false
  const near = mud.filter(
    (each) =>
      isGeyserPuddle(each) &&
      distance(middleOf(each), at) <= mindsTiles * unitsPerTile,
  )
  return (
    near.length >= mindsFrom &&
    (here === room || roomAt(world, middleOf(near[0])) === here)
  )
}

/** What a guest whose toilet erupts or gurgles shouts in this step, if anything. */
const shoutOf = (
  { step, geyser }: GameState,
  room: string,
  { geyser: { shoutEvery, gurgleSteps } }: Config,
): LineId | undefined => {
  const toilet = eruptionIn({ geyser }, room)
  if (toilet) {
    const turn = (step - toilet.since - 1) / shoutEvery
    return Number.isInteger(turn) ? SHOUTS[turn % SHOUTS.length] : undefined
  }
  const next = geyser?.next
  const isFirst = next?.room === room && next.at - step === gurgleSteps - 1
  return isFirst ? "toiletGurgles" : undefined
}

/** The guests after a step: who shouts, who thanks for it, and who minds. */
const withGuests = (
  world: World,
  before: GameState,
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { step } = state
  return shared(
    state.guests,
    state.guests.map((each): Guest => {
      const guest = withoutSaid(each, LINES, step, config)
      const { room } = guest
      if (
        !guest.wetSlippers &&
        isLooking(world, state, guest) &&
        isAtTheirFeet(world, state, guest, config)
      ) {
        const says = { line: "slippersSwim", since: step } as const
        return {
          ...{ ...guest, wetSlippers: true },
          ...(!isBusy(state, guest, config) && { says }),
        }
      }
      if (room === null) return guest
      const was = plungingIn(before, room, config)
      if (was && !plungingIn(state, room, config)) {
        const { wants } = guest
        const wish = { what: "toilet", since: before.geyser!.since } as const
        const thanks = withWishGranted(
          ...([world, { ...guest, wants: wish }, step - 1, config] as const),
        )
        return wants && wants.what !== "toilet" ? { ...thanks, wants } : thanks
      }
      const line = shoutOf(state, room, config)
      return line && canShoutFromRoom(world, state, guest, config)
        ? { ...guest, says: { line, since: step } }
        : guest
    }),
  )
}

/** The state after a step, given what was worked on in it. */
export const stepGeyser = (
  world: World,
  state: GameState,
  worked: readonly Work[],
  config: Config,
): GameState => {
  // Mostly there is nothing of it, and nobody speaks of it.
  const isDry =
    !state.geyser &&
    !state.mud.some(isGeyserPuddle) &&
    !state.guests.some(({ says }) => says && LINES.includes(says.line))
  if (isDry) return state
  const { geyser: before, ...others } = state
  const geyser = before && goOn(world, state, before, worked, config)
  const after: GameState = { ...others, ...(geyser && { geyser }) }
  const mud = withPuddles(world, after, config)
  const wet = { ...after, mud }
  return { ...wet, guests: withGuests(world, state, wet, config) }
}
