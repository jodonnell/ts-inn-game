import { isGood } from "./goods"
import { roomOfNumber } from "./numbers"
import { bedOf, offOf } from "./beds"
import type { Config } from "./config"
import { isFullyClean } from "./faults"
import { handle, type HandlingTap } from "./handling"
import {
  isRunning,
  placesForLaundry,
  stockIn,
  type LaundryTap,
  type Machine,
} from "./laundry"
import {
  linenOf,
  strippedIn,
  toStripIn,
  withBedsMade,
  type StripTap,
} from "./linen"
import {
  allCarriedBy,
  binHoldsOf,
  hasOnlyLaundry,
  isRubbish,
  kindOf,
  litterIn,
  placesFor,
  putDownTapOf,
  type Lying,
  type PlaceTap,
} from "./litter"
import { hasBasket } from "./loose"
import { isToMakeUp } from "./makingUp"
import { canBeGiven } from "./openRooms"
import { distanceSquared, isInReach } from "./reach"
import type { GameState, Linen } from "./state"
import {
  nextTowelId,
  isRailBare,
  towelsOfPlayer,
  usedOnRailIn,
  type HangTap,
  type ShelfTap,
  type TakeUsedTap,
} from "./towels"
import { isInside, widerBy } from "./ways"
import {
  suiteOf,
  findRoom,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type Wing,
  type World,
} from "./world"

/*
 * What Sally, or another who cleans, does next about the inn, one task after another: see
 * maid.ts. All she
 * needs is worked out from the state on each step, so whatever players do meanwhile,
 * she goes on with what is left. What comes of a task is what comes of the tap or the
 * work of a player, by the same rules, but that each takes her longer.
 *
 * What is in her hands is carried by her id, as if that were one of a player.
 */

export const SALLY = "sally"

/** Somebody who does it, by the id that what is in their hands is carried by. */
export type Worker = Readonly<{
  id: string
  /** How many times as long as others they take to make a bed or mop up mud */
  slowness: number
  /** How many steps anything else takes them that others do with a tap */
  tapSteps: number
  /** The wing that is theirs, outside of which they do no rooms. Sally does all. */
  wing?: Wing
}>

export const sallyBy = ({ maid }: Config): Worker => ({
  ...{ id: SALLY, slowness: maid.slowness, tapSteps: maid.tapSteps },
})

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

/** What comes of her tap, in the step that this state came of, as for a player. */
const tapped = (
  world: World,
  tap: HandlingTap,
  now: GameState,
  place: Place,
  who: Worker,
  config: Config,
): GameState => {
  const before = { ...now, step: now.step - 1 }
  return handle(world, now, tap, { id: who.id, place }, before, config)
}

/** Nothing comes of these: the place is for what she has, but not now. */
const IDLE: readonly PlaceTap["kind"][] = [
  ...(["binFull", "canFull", "bigBinFull"] as const),
]

/** The task of taking this, which is no laundry, to where it goes, as seen from her room, if anywhere. */
const taskFor = (
  world: World,
  state: GameState,
  id: string,
  own: string | undefined,
  who: Worker,
  config: Config,
): Task | undefined => {
  const steps = who.tapSteps
  const rooms = Object.keys(world.rooms)
  const kind = kindOf(world, state, id)
  const isMine = (room: string) => suiteOf(world, room) === own
  if (kind === "cup" || kind === "emptyCup") {
    const machine = world.coffee?.machine
    return rooms.flatMap((room) =>
      world.rooms[room].fixtures
        .filter((each) => each.id === machine)
        .map((at): Task => ({
          ...{ kind: "seeTo", id, at, room, steps },
          done: (now, place) =>
            tapped(world, { kind: "returnCup" }, now, place, who, config),
        })),
    )[0]
  }
  return rooms
    .filter((room) => isMine(room) || suiteOf(world, room) === undefined)
    .flatMap((room) =>
      placesFor(world, state, id, room, config)
        .filter(({ tap }) => !IDLE.includes(tap.kind))
        // She knows which door the number of a room is from.
        .filter(
          ({ tap }) =>
            tap.kind !== "hangNumber" || tap.room === roomOfNumber(tap.id),
        )
        .map(({ tap, ...at }): Task => ({
          ...{ kind: "seeTo", id, at, room, steps },
          done: (now, place) => tapped(world, tap, now, place, who, config),
        })),
    )
    .toSorted(
      (one, other) => Number(isMine(other.room)) - Number(isMine(one.room)),
    )[0]
}

/** The task of making the bed of a room, which uses up the linen in her hands, if any. */
const bedTask = (world: World, room: string, who: Worker): Task => {
  const bed = bedOf(world, room)!
  return {
    ...{ kind: "makeBed", id: bed.id, at: bed, room },
    steps: bed.workSteps * who.slowness,
    done: (now) => {
      const made = { ...now.fixtures, [bed.id]: { done: true, work: 0 } }
      const worked = [{ by: who.id, job: bed.id }]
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
  who: Worker,
  config: Config,
): Task => ({
  ...{ kind: "pickUp", id, at, room },
  steps: who.tapSteps,
  done: (now, place) =>
    tapped(world, { kind: "pickUp", id }, now, place, who, config),
})

/** What she does about sheets and towels with a tap at a place. */
type WashTap = LaundryTap | ShelfTap | StripTap | TakeUsedTap | HangTap

/** The task of such a tap. */
const washTask = (
  world: World,
  tap: WashTap,
  at: Rect,
  room: string,
  who: Worker,
  config: Config,
): Task => ({
  ...{ kind: "seeTo", id: tap.kind, at, room, steps: who.tapSteps },
  done: (now, place) => tapped(world, tap, now, place, who, config),
})

/** The rooms where she sees to laundry: those of her own room, and those of no guest's but the cellar. */
const roomsFor = (world: World, own: string | undefined): readonly string[] =>
  Object.keys(world.rooms).filter(
    (room) =>
      room !== world.cellar && [own, undefined].includes(suiteOf(world, room)),
  )

/** The first of these taps that she can do there now, by what she has in hand. */
const washTaskOf = (
  world: World,
  state: GameState,
  own: string | undefined,
  kinds: readonly WashTap["kind"][],
  who: Worker,
  config: Config,
): Task | undefined => {
  const all = roomsFor(world, own).flatMap((room) =>
    [
      ...placesForLaundry(world, state, { id: who.id }, room, config),
      ...stockIn(world, state, { id: who.id }, room, config),
    ].map(({ tap, ...at }) => ({ tap, at, room })),
  )
  for (const kind of kinds) {
    const found = all.find(({ tap }) => tap.kind === kind)
    if (found) {
      const tap = found.tap as WashTap
      return washTask(world, tap, found.at, found.room, who, config)
    }
  }
  return undefined
}

/** The used towels on the rail of a room's bathroom, to take off, if there can be any more about. */
const railTask = (
  world: World,
  state: GameState,
  own: string,
  who: Worker,
  config: Config,
): Task | undefined => {
  const { bathroom } = world.guestRooms[own]
  if (bathroom === undefined || nextTowelId(world, state, config) === undefined)
    return undefined
  const [used] = usedOnRailIn(world, state, bathroom)
  if (!used) return undefined
  const { tap, ...at } = used
  return washTask(world, tap, at, bathroom, who, config)
}

/** Whether a room is without sheets on its bed, and without towels on its rail. */
const lackingIn = (world: World, state: GameState, own: string | undefined) => {
  const bathroom = own && world.guestRooms[own].bathroom
  return {
    sheets: own !== undefined && strippedIn(world, state, own).length > 0,
    towels: !!bathroom && isRailBare(world, state, bathroom),
  }
}

/** The machine that sheets and towels like this go in next. */
const machineFor = (is: Linen["is"]): Machine =>
  is === "used" ? "washer" : "dryer"

/** The task of leaving all she has in hand by a machine, as that runs. */
const leaveTask = (
  world: World,
  machine: Machine,
  who: Worker,
  config: Config,
): Task | undefined =>
  roomsFor(world, undefined).flatMap((room) =>
    world.rooms[room].furniture
      .filter(({ kind }) => kind === machine)
      .map((at): Task => ({
        ...{ kind: "seeTo", id: `by-${machine}`, at, room },
        steps: who.tapSteps,
        done: (now, place) => {
          const tap = putDownTapOf(world, now, allCarriedBy(now, who.id))
          return tapped(world, tap, now, place, who, config)
        },
      })),
  )[0]

/**
 * What she does with sheets or towels in hand. What isn't clean goes in its machine,
 * with the towels of her room if she has only used sheets. What is clean goes where her
 * room lacks it, once she has both that it lacks, or on the shelves.
 */
const laundryInHand = (
  world: World,
  state: GameState,
  own: string | undefined,
  who: Worker,
  config: Config,
): Task | undefined => {
  const sheets = linenOf(state, who.id)?.[1]
  const towels = towelsOfPlayer(state, who.id)?.[1]
  const first = (...kinds: readonly WashTap["kind"][]) =>
    washTaskOf(world, state, own, kinds, who, config)
  const dirty = [sheets, towels].find((held) => held && held.is !== "clean")
  if (dirty) {
    const more =
      own !== undefined && !towels && dirty.is === "used"
        ? railTask(world, state, own, who, config)
        : undefined
    return (
      more ??
      first("washLinen", "swapWash", "dryLinen", "swapDry") ??
      leaveTask(world, machineFor(dirty.is), who, config)
    )
  }
  const lacks = lackingIn(world, state, own)
  const other =
    lacks.sheets && !sheets
      ? first("takeLinen")
      : lacks.towels && !towels
        ? first("takeTowel")
        : undefined
  if (other) return other
  if (own !== undefined && sheets && lacks.sheets)
    return bedTask(world, own, who)
  return (
    (towels && lacks.towels ? first("hangTowels") : undefined) ??
    (sheets ? first("shelveLinen") : first("returnTowel"))
  )
}

/**
 * How she gets at sheets and towels with empty hands: those that her room lacks, or with
 * no room to do, all that is on its way through the machines. In a game with a basket she
 * also shelves clean ones that were left before those.
 */
const laundryTask = (
  world: World,
  state: GameState,
  own: string | undefined,
  who: Worker,
  config: Config,
): Task | undefined => {
  const lacks = lackingIn(world, state, own)
  const isIdle = own === undefined
  if (!isIdle && !lacks.sheets && !lacks.towels) return undefined
  const lying = roomsFor(world, own).flatMap((room) =>
    litterIn(world, state, room, config).flatMap((thing) => {
      const { id } = thing
      const isSheets = Object.hasOwn(state.linen, id)
      const all = isSheets ? state.linen : state.towels
      if (!Object.hasOwn(all, id)) return []
      const isWanted = isIdle || (isSheets ? lacks.sheets : lacks.towels)
      return isWanted ? [{ thing, room, is: all[id].is }] : []
    }),
  )
  const isUseful = (machine: Machine) => {
    const load = state.laundry[machine]
    return (
      load !== null &&
      (isIdle ||
        (lacks.sheets && load.sheets > 0) ||
        (lacks.towels && load.towels > 0))
    )
  }
  const first = (kind: WashTap["kind"]) =>
    washTaskOf(world, state, own, [kind], who, config)
  const pickUp = (isSo: (is: Linen["is"], room: string) => boolean) => {
    const found = lying.find(({ is, room }) => isSo(is, room))
    return found && pickUpTask(world, found.thing, found.room, who, config)
  }
  const isFree = (machine: Machine) => !isRunning(state, machine, config)
  const isCloset = (room: string) =>
    world.rooms[room].furniture.some(({ kind }) => kind === "linens")
  return (
    (isIdle ? undefined : pickUp((is) => is === "clean")) ??
    (lacks.sheets ? first("takeLinen") : undefined) ??
    (lacks.towels ? first("takeTowel") : undefined) ??
    (isUseful("dryer") ? first("takeDry") : undefined) ??
    (isUseful("washer") && isFree("dryer") ? first("takeWash") : undefined) ??
    pickUp((is) => is !== "clean" && isFree(machineFor(is))) ??
    // Who has a basket dries more than she can shelve at once.
    (isIdle && state.players.some(hasBasket)
      ? pickUp((is, room) => is === "clean" && isCloset(room))
      : undefined)
  )
}

/** Whether there is a place for a bag anywhere: else it would only lie about. */
const hasRoomForBag = (
  { rooms }: World,
  { cans, dumpsters }: GameState,
  { canHolds, garbage }: Config,
) =>
  Object.entries(rooms).some(
    ([room, { can, dumpster }]) =>
      (can && cans[room] < canHolds) ||
      (dumpster && dumpsters[room] < garbage.binHolds),
  )

/** What there is to do for her in a guest room next, with empty hands. */
const nextIn = (
  world: World,
  state: GameState,
  own: string,
  who: Worker,
  config: Config,
): Task | undefined => {
  const [used] = toStripIn(world, state, own)
  if (used) {
    const { tap, ...at } = used
    return washTask(world, tap, at, own, who, config)
  }
  const bed = bedOf(world, own)
  if (
    bed &&
    !state.fixtures[bed.id].done &&
    state.fixtures[bed.id].linen === undefined
  )
    return bedTask(world, own, who)
  const laundry =
    railTask(world, state, own, who, config) ??
    laundryTask(world, state, own, who, config)
  if (laundry) return laundry
  const { bin } = world.rooms[own]
  const { bathroom } = world.guestRooms[own]
  const lying = [own, ...(bathroom ? [bathroom] : [])].flatMap((room) =>
    litterIn(world, state, room, config)
      // Whoever has left a good thing there has a reason, and she won't ask.
      .filter(({ id }) => !isGood(id))
      .map((thing) => ({ thing, room })),
  )
  const emptyBin: Task | undefined =
    bin && state.bins[own] > 0 && hasRoomForBag(world, state, config)
      ? {
          ...{ kind: "seeTo", id: `bin-${own}`, at: bin, room: own },
          steps: who.tapSteps,
          done: (now, place) =>
            tapped(
              world,
              { kind: "takeOut", room: own },
              now,
              place,
              who,
              config,
            ),
        }
      : undefined
  const isBinFull = state.bins[own] >= binHoldsOf(state, config)
  if (emptyBin && isBinFull && lying.some(({ thing }) => isRubbish(thing.kind)))
    return emptyBin
  const isLaundry = ({ id }: Lying) =>
    Object.hasOwn(state.linen, id) || Object.hasOwn(state.towels, id)
  const next = lying.find(
    ({ thing }) =>
      isLaundry(thing) ||
      taskFor(world, state, thing.id, own, who, config) !== undefined,
  )
  return next ? pickUpTask(world, next.thing, next.room, who, config) : emptyBin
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
  who: Worker,
  config: Config,
): boolean =>
  !isGuestIn(world, state, own) &&
  !isFullyClean(world, state, own) &&
  nextIn(world, state, own, who, config) !== undefined

/** Whether a room is hers to do, which nobody else makes up now. */
const isHers = (
  { maid, cleaners = {} }: GameState,
  room: string,
  { id, wing }: Worker,
): boolean =>
  (wing?.guestRooms.includes(room) ?? true) &&
  !Object.entries({ ...cleaners, [SALLY]: maid }).some(
    ([other, { here }]) => other !== id && here?.room === room,
  )

/** The first guest room with anything for her to do in it. */
export const nextRoom = (
  world: World,
  state: GameState,
  who: Worker,
  config: Config,
): string | undefined =>
  Object.keys(world.guestRooms).find(
    (room) =>
      isHers(state, room, who) &&
      isToMakeUp(world, state, room) &&
      canGoOnIn(world, state, room, who, config),
  )

/** What she does next: with what is in hand, or else in her room, or else to mud or laundry. */
export const taskOf = (
  world: World,
  state: GameState,
  own: string | undefined,
  who: Worker,
  config: Config,
): Task | undefined => {
  const [held] = allCarriedBy(state, who.id)
  if (held !== undefined)
    return hasOnlyLaundry(state, who.id)
      ? laundryInHand(world, state, own, who, config)
      : taskFor(world, state, held, own, who, config)
  if (own !== undefined) return nextIn(world, state, own, who, config)
  // Nobody mops behind boards, or where some are about to be, nor around a guest.
  const mud = state.mud.find((patch) => {
    const room = roomAt(world, middleOf(patch))
    const suite = suiteOf(world, room)
    // Nor down in the cellar
    if (room === world.cellar) return false
    if (suite === undefined)
      return who.wing === undefined || who.wing.hallway === room
    return (
      isHers(state, suite, who) &&
      canBeGiven(world, state, suite, config) &&
      !isGuestIn(world, state, suite)
    )
  })
  if (!mud) return laundryTask(world, state, undefined, who, config)
  return {
    ...{ kind: "mop", id: mud.id, at: mud },
    room: roomAt(world, middleOf(mud)),
    steps: config.mudWorkSteps * who.slowness,
    done: (now) => ({
      ...now,
      mud: now.mud.filter(({ id }) => id !== mud.id),
    }),
  }
}

/** Whether she can do a task from here, or anybody else. */
export const isAtTask = (
  world: World,
  place: Place,
  { at, room }: Pick<Task, "at" | "room">,
  config: Config,
): boolean => findRoom(world, place) === room && isInReach(place, at, config)

type Standing = Readonly<{ at: Rect; config: Config; spot: Place }>
/** The last spot that was asked for in each room, as it is asked on every step of a task. */
const lastSpots = new WeakMap<World, Map<string, Standing>>()

const isSame = (one: Rect, other: Rect) =>
  one.x === other.x &&
  one.y === other.y &&
  one.width === other.width &&
  one.height === other.height

/**
 * Where she stands for a task: the spot nearest to the middle of what it is about
 * where anybody can, in reach of it and in its room.
 */
export const spotFor = (
  world: World,
  task: Pick<Task, "at" | "room">,
  config: Config,
): Place => {
  const spots = lastSpots.get(world) ?? new Map<string, Standing>()
  lastSpots.set(world, spots)
  const last = spots.get(task.room)
  if (last?.config === config && isSame(last.at, task.at)) return last.spot
  const spot = findSpot(world, task, config)
  spots.set(task.room, { at: task.at, config, spot })
  return spot
}

const findSpot = (
  world: World,
  task: Pick<Task, "at" | "room">,
  config: Config,
): Place => {
  const { walls, furniture, fixtures } = world.rooms[task.room]
  const solid = [...walls, ...furniture, ...fixtures].map((thing) =>
    widerBy(offOf(config), thing),
  )
  const isClear = (place: Place) => !solid.some((area) => isInside(place, area))
  const middle = middleOf(task.at)
  const around = widerBy(config.reach, task.at)
  const gap = config.unitsPerTile / 8
  const along = (from: number, size: number) =>
    Array.from({ length: Math.floor(size / gap) + 1 }, (_, i) =>
      Math.round(from + i * gap),
    )
  const far = (place: Place) => distanceSquared(place, middle)
  const spots = along(around.y, around.height)
    .flatMap((y) => along(around.x, around.width).map((x) => ({ x, y })))
    .toSorted((one, other) => far(one) - far(other))
  return (
    spots.find(
      (spot) => isClear(spot) && isAtTask(world, spot, task, config),
    ) ?? middle
  )
}
