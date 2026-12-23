import { bedOf, offOf } from "./beds"
import type { Config } from "./config"
import { tapCup } from "./cups"
import { isFullyClean } from "./faults"
import { strippedIn, tapLinen, toStripIn, withBedsMade } from "./linen"
import {
  carriedBy,
  dumpBag,
  isRubbish,
  kindOf,
  litterIn,
  placesFor,
  putInCan,
  tapLitter,
  takeOut,
  throwAway,
  type Lying,
  type PlaceTap,
} from "./litter"
import { isToMakeUp } from "./makingUp"
import { isInReach } from "./reach"
import type { GameState } from "./state"
import { tapTowel } from "./towels"
import {
  findRoom,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * What Sally does next about the inn, one task after another: see maid.ts. All she
 * needs is worked out from the state on each step, so whatever players do meanwhile,
 * she goes on with what is left. What comes of a task is what comes of the tap or the
 * work of a player, by the same rules, but that each takes her longer.
 *
 * What is in her hands is carried by `SALLY`, as if that were the id of a player.
 */

export const SALLY = "sally"

export type Task = Readonly<{
  /** What she does: `seeTo` is for all that others do with a tap at a place. */
  kind: "makeBed" | "mop" | "pickUp" | "seeTo"
  /** What it is about: a bed, something on the floor, and so on. */
  id: string
  /** Where that is, and in which room she does it. */
  at: Rect
  room: string
  /** How many steps it takes her. */
  steps: number
  /** What comes of it, for her at this place. */
  done: (state: GameState, place: Place) => GameState
}>

/** The step that this state came of, by which linen and bags are named as for a player. */
const lastStep = ({ step }: GameState) => step - 1

/** The guest room that a room is, or is the bathroom of, if any. */
const suiteOf = ({ guestRooms }: World, room: string): string | undefined =>
  Object.keys(guestRooms).find(
    (each) => each === room || guestRooms[each].bathroom === room,
  )

const tapped = (
  world: World,
  tap: PlaceTap,
  state: GameState,
  place: Place,
  config: Config,
): GameState => {
  switch (tap.kind) {
    case "putBack":
    case "hangBack":
    case "tidyAway":
      return {
        ...state,
        ...tapLitter(world, state, tap, { id: SALLY, place }, config),
      }
    case "throwAway":
      return { ...state, ...throwAway(state, tap, SALLY, config) }
    case "putInCan":
      return { ...state, ...putInCan(state, tap, SALLY, config) }
    case "dump":
      return { ...state, bags: dumpBag(state.bags, tap, SALLY) }
    case "swapLinen":
      return tapLinen(state, tap, SALLY, lastStep(state))
    case "binFull":
    case "canFull":
    case "needsLinen":
      return state
  }
}

/** Nothing comes of these: the place is for what she has, but not now. */
const IDLE: readonly PlaceTap["kind"][] = ["binFull", "canFull", "needsLinen"]

/** The task of taking this to where it goes, as seen from her room, if anywhere. */
const taskFor = (
  world: World,
  state: GameState,
  id: string,
  own: string | undefined,
  config: Config,
): Task | undefined => {
  const steps = config.maid.tapSteps
  const rooms = Object.keys(world.rooms)
  const kind = kindOf(world, state, id)
  const isMine = (room: string) => suiteOf(world, room) === own
  if (kind === "cleanLinen") {
    const bed = own && strippedIn(world, state, own)[0]
    return bed ? bedTask(world, own, config) : undefined
  }
  if (kind === "towel")
    return rooms.flatMap((room) =>
      world.rooms[room].furniture
        .filter((piece) => piece.kind === "linens")
        .map((at): Task => ({
          ...{ kind: "seeTo", id, at, room, steps },
          done: (now) =>
            tapTowel(
              ...([world, now, { kind: "returnTowel" }] as const),
              ...([SALLY, now.step, config] as const),
            ),
        })),
    )[0]
  if (kind === "cup" || kind === "emptyCup") {
    const machine = world.coffee?.machine
    return rooms.flatMap((room) =>
      world.rooms[room].fixtures
        .filter((each) => each.id === machine)
        .map((at): Task => ({
          ...{ kind: "seeTo", id, at, room, steps },
          done: (now) =>
            tapCup(world, now, { kind: "returnCup" }, SALLY, now, config),
        })),
    )[0]
  }
  return rooms
    .filter((room) => isMine(room) || suiteOf(world, room) === undefined)
    .flatMap((room) =>
      placesFor(world, state, id, room, config)
        .filter(({ tap }) => !IDLE.includes(tap.kind))
        .map(({ tap, ...at }): Task => ({
          ...{ kind: "seeTo", id, at, room, steps },
          done: (now, place) => tapped(world, tap, now, place, config),
        })),
    )
    .toSorted(
      (one, other) => Number(isMine(other.room)) - Number(isMine(one.room)),
    )[0]
}

/** The task of making the bed of a room, which uses up the linen in her hands, if any. */
const bedTask = (world: World, room: string, config: Config): Task => {
  const bed = bedOf(world, room)!
  return {
    ...{ kind: "makeBed", id: bed.id, at: bed, room },
    steps: bed.workSteps * config.maid.slowness,
    done: (now) => {
      const made = { ...now.fixtures, [bed.id]: { done: true, work: 0 } }
      const worked = [{ by: SALLY, job: bed.id }]
      return {
        ...withBedsMade(world, now, now.fixtures, made, worked),
        fixtures: made,
      }
    },
  }
}

/** The task of picking something up. */
const pickUpTask = (
  world: World,
  { id, ...at }: Lying,
  room: string,
  config: Config,
): Task => ({
  ...{ kind: "pickUp", id, at, room },
  steps: config.maid.tapSteps,
  done: (now, place) => ({
    ...now,
    ...tapLitter(
      ...([world, now, { kind: "pickUp", id }] as const),
      ...([{ id: SALLY, place }, config] as const),
    ),
  }),
})

/** Linen for a stripped bed that lies somewhere she can go, clean or not. */
const linenTask = (
  world: World,
  state: GameState,
  own: string,
  config: Config,
): Task | undefined =>
  Object.keys(world.rooms)
    .filter((room) => [own, undefined].includes(suiteOf(world, room)))
    .flatMap((room) =>
      litterIn(world, state, room, config)
        .filter(({ kind }) => kind === "usedLinen" || kind === "cleanLinen")
        .map((lying) => pickUpTask(world, lying, room, config)),
    )[0]

/** What there is to do for her in a guest room next, with empty hands. */
const nextIn = (
  world: World,
  state: GameState,
  own: string,
  config: Config,
): Task | undefined => {
  const [used] = toStripIn(world, state, own)
  if (used) {
    const { tap, ...at } = used
    return {
      ...{ kind: "seeTo", id: tap.bed, at, room: own },
      steps: config.maid.tapSteps,
      done: (now) => tapLinen(now, tap, SALLY, lastStep(now)),
    }
  }
  const bed = bedOf(world, own)
  if (bed && !state.fixtures[bed.id].done) {
    if (state.fixtures[bed.id].linen === undefined)
      return bedTask(world, own, config)
    const linen = linenTask(world, state, own, config)
    if (linen) return linen
  }
  const { bin } = world.rooms[own]
  const { bathroom } = world.guestRooms[own]
  const lying = [own, ...(bathroom ? [bathroom] : [])].flatMap((room) =>
    litterIn(world, state, room, config).map((thing) => ({ thing, room })),
  )
  const emptyBin: Task | undefined =
    bin && state.bins[own] > 0
      ? {
          ...{ kind: "seeTo", id: `bin-${own}`, at: bin, room: own },
          steps: config.maid.tapSteps,
          done: (now) => ({
            ...now,
            ...takeOut(
              now,
              { kind: "takeOut", room: own },
              SALLY,
              lastStep(now),
            ),
          }),
        }
      : undefined
  const isBinFull = state.bins[own] >= config.binHolds
  if (emptyBin && isBinFull && lying.some(({ thing }) => isRubbish(thing.kind)))
    return emptyBin
  const next = lying.find(
    ({ thing }) => taskFor(world, state, thing.id, own, config) !== undefined,
  )
  return next ? pickUpTask(world, next.thing, next.room, config) : emptyBin
}

/** Whether a guest of a room is in it, or in its bathroom. */
export const isGuestIn = (world: World, { guests }: GameState, own: string) =>
  guests.some(
    ({ room, place, through }) =>
      room === own &&
      [roomAt(world, place), through?.to].some(
        (each) => each !== undefined && suiteOf(world, each) === own,
      ),
  )

/** Whether she can go on with a room she has begun: until its guest is in it. */
export const canGoOnIn = (
  world: World,
  state: GameState,
  own: string,
  config: Config,
): boolean =>
  !isGuestIn(world, state, own) &&
  !isFullyClean(world, state, own) &&
  nextIn(world, state, own, config) !== undefined

/** The first guest room with anything for her to do in it. */
export const nextRoom = (
  world: World,
  state: GameState,
  config: Config,
): string | undefined =>
  Object.keys(world.guestRooms).find(
    (room) =>
      isToMakeUp(world, state, room) && canGoOnIn(world, state, room, config),
  )

/** What she does next: with what she has in hand, or else in her room, or else to mud. */
export const taskOf = (
  world: World,
  state: GameState,
  own: string | undefined,
  config: Config,
): Task | undefined => {
  const held = carriedBy(state, SALLY)
  if (held !== undefined) return taskFor(world, state, held, own, config)
  if (own !== undefined) return nextIn(world, state, own, config)
  const [mud] = state.mud
  return (
    mud && {
      ...{ kind: "mop", id: mud.id, at: mud },
      room: roomAt(world, middleOf(mud)),
      steps: config.mudWorkSteps * config.maid.slowness,
      done: (now) => ({
        ...now,
        mud: now.mud.filter(({ id }) => id !== mud.id),
      }),
    }
  )
}

/** Whether she can do a task from here. */
export const isAtTask = (
  world: World,
  place: Place,
  { at, room }: Task,
  config: Config,
): boolean => findRoom(world, place) === room && isInReach(place, at, config)

const widerBy = (off: number, { x, y, width, height }: Rect): Rect => ({
  ...{ x: x - off, y: y - off },
  ...{ width: width + 2 * off, height: height + 2 * off },
})

/**
 * Where she stands for a task: the spot nearest to the middle of what it is about
 * where anybody can, in reach of it and in its room.
 */
export const spotFor = (world: World, task: Task, config: Config): Place => {
  const { walls, furniture, fixtures } = world.rooms[task.room]
  const solid = [...walls, ...furniture, ...fixtures].map((thing) =>
    widerBy(offOf(config), thing),
  )
  const isClear = ({ x, y }: Place) =>
    !solid.some(
      (area) =>
        x > area.x &&
        x < area.x + area.width &&
        y > area.y &&
        y < area.y + area.height,
    )
  const middle = middleOf(task.at)
  const around = widerBy(config.reach, task.at)
  const gap = config.unitsPerTile / 8
  const along = (from: number, size: number) =>
    Array.from({ length: Math.floor(size / gap) + 1 }, (_, i) =>
      Math.round(from + i * gap),
    )
  const far = ({ x, y }: Place) => (x - middle.x) ** 2 + (y - middle.y) ** 2
  const spots = along(around.y, around.height)
    .flatMap((y) => along(around.x, around.width).map((x) => ({ x, y })))
    .toSorted((one, other) => far(one) - far(other))
  return (
    spots.find(
      (spot) => isClear(spot) && isAtTask(world, spot, task, config),
    ) ?? middle
  )
}
