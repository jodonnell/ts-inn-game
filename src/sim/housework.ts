import { bedOf, offOf } from "./beds"
import type { Config } from "./config"
import { tapCup } from "./cups"
import { isFullyClean } from "./faults"
import {
  isRunning,
  placesForLaundry,
  stockIn,
  tapLaundry,
  type LaundryTap,
  type Machine,
} from "./laundry"
import {
  linenOf,
  strippedIn,
  stripBed,
  toStripIn,
  withBedsMade,
  type StripTap,
} from "./linen"
import {
  allCarriedBy,
  dumpBag,
  hasOnlyLaundry,
  isRubbish,
  kindOf,
  litterIn,
  placesFor,
  putDownTapOf,
  putInCan,
  tapLitter,
  takeOut,
  throwAway,
  type Lying,
  type PlaceTap,
} from "./litter"
import { isToMakeUp } from "./makingUp"
import { isInReach } from "./reach"
import type { GameState, Linen } from "./state"
import {
  isRailBare,
  tapTowel,
  towelsOfPlayer,
  usedOnRailIn,
  type HangTap,
  type ShelfTap,
  type TakeUsedTap,
} from "./towels"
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
export const suiteOf = (
  { guestRooms }: World,
  room: string,
): string | undefined =>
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
    case "binFull":
    case "canFull":
      return state
  }
}

/** Nothing comes of these: the place is for what she has, but not now. */
const IDLE: readonly PlaceTap["kind"][] = ["binFull", "canFull"]

/** The task of taking this, which is no laundry, to where it goes, as seen from her room, if anywhere. */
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

/** What she does about sheets and towels with a tap at a place. */
type WashTap = LaundryTap | ShelfTap | StripTap | TakeUsedTap | HangTap

/** The task of such a tap. */
const washTask = (
  world: World,
  tap: WashTap,
  at: Rect,
  room: string,
  config: Config,
): Task => ({
  ...{ kind: "seeTo", id: tap.kind, at, room, steps: config.maid.tapSteps },
  done: (now) => {
    switch (tap.kind) {
      case "stripBed":
        return stripBed(world, now, tap, SALLY, config)
      case "takeTowel":
      case "returnTowel":
      case "takeUsedTowels":
      case "hangTowels":
        return tapTowel(world, now, tap, SALLY, lastStep(now), config)
      default: {
        // A machine runs from the step after this one.
        const before = { ...now, step: lastStep(now) }
        const after = tapLaundry(world, before, tap, SALLY, config)
        return { ...after, step: now.step }
      }
    }
  },
})

/** The rooms where she sees to laundry: those of her own room, and those of no guest's. */
const roomsFor = (world: World, own: string | undefined): readonly string[] =>
  Object.keys(world.rooms).filter((room) =>
    [own, undefined].includes(suiteOf(world, room)),
  )

/** The first of these taps that she can do there now, by what she has in hand. */
const washTaskOf = (
  world: World,
  state: GameState,
  own: string | undefined,
  kinds: readonly WashTap["kind"][],
  config: Config,
): Task | undefined => {
  const all = roomsFor(world, own).flatMap((room) =>
    [
      ...placesForLaundry(world, state, SALLY, room, config),
      ...stockIn(world, state, SALLY, room, config),
    ].map(({ tap, ...at }) => ({ tap, at, room })),
  )
  for (const kind of kinds) {
    const found = all.find(({ tap }) => tap.kind === kind)
    if (found) {
      const tap = found.tap as WashTap
      return washTask(world, tap, found.at, found.room, config)
    }
  }
  return undefined
}

/** The used towels on the rail of a room's bathroom, to take off. */
const railTask = (
  world: World,
  state: GameState,
  own: string,
  config: Config,
): Task | undefined => {
  const { bathroom } = world.guestRooms[own]
  if (bathroom === undefined) return undefined
  const [used] = usedOnRailIn(world, state, bathroom)
  if (!used) return undefined
  const { tap, ...at } = used
  return washTask(world, tap, at, bathroom, config)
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
  config: Config,
): Task | undefined =>
  roomsFor(world, undefined).flatMap((room) =>
    world.rooms[room].furniture
      .filter(({ kind }) => kind === machine)
      .map((at): Task => ({
        ...{ kind: "seeTo", id: `by-${machine}`, at, room },
        steps: config.maid.tapSteps,
        done: (now, place) => {
          const tap = putDownTapOf(world, now, allCarriedBy(now, SALLY))
          const her = { id: SALLY, place }
          return { ...now, ...tapLitter(world, now, tap, her, config) }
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
  config: Config,
): Task | undefined => {
  const sheets = linenOf(state, SALLY)?.[1]
  const towels = towelsOfPlayer(state, SALLY)?.[1]
  const first = (...kinds: readonly WashTap["kind"][]) =>
    washTaskOf(world, state, own, kinds, config)
  const dirty = [sheets, towels].find((held) => held && held.is !== "clean")
  if (dirty) {
    const more =
      own !== undefined && !towels && dirty.is === "used"
        ? railTask(world, state, own, config)
        : undefined
    return (
      more ??
      first("washLinen", "swapWash", "dryLinen", "swapDry") ??
      leaveTask(world, machineFor(dirty.is), config)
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
    return bedTask(world, own, config)
  return (
    (towels && lacks.towels ? first("hangTowels") : undefined) ??
    (sheets ? first("shelveLinen") : first("returnTowel"))
  )
}

/**
 * How she gets at sheets and towels with empty hands: those that her room lacks, or with
 * no room to do, all that is on its way through the machines.
 */
const laundryTask = (
  world: World,
  state: GameState,
  own: string | undefined,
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
    washTaskOf(world, state, own, [kind], config)
  const pickUp = (isSo: (is: Linen["is"]) => boolean) => {
    const found = lying.find(({ is }) => isSo(is))
    return found && pickUpTask(world, found.thing, found.room, config)
  }
  const isFree = (machine: Machine) => !isRunning(state, machine, config)
  return (
    (isIdle ? undefined : pickUp((is) => is === "clean")) ??
    (lacks.sheets ? first("takeLinen") : undefined) ??
    (lacks.towels ? first("takeTowel") : undefined) ??
    (isUseful("dryer") ? first("takeDry") : undefined) ??
    (isUseful("washer") && isFree("dryer") ? first("takeWash") : undefined) ??
    pickUp((is) => is !== "clean" && isFree(machineFor(is)))
  )
}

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
    return washTask(world, tap, at, own, config)
  }
  const bed = bedOf(world, own)
  if (
    bed &&
    !state.fixtures[bed.id].done &&
    state.fixtures[bed.id].linen === undefined
  )
    return bedTask(world, own, config)
  const laundry =
    railTask(world, state, own, config) ??
    laundryTask(world, state, own, config)
  if (laundry) return laundry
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
  const isLaundry = ({ id }: Lying) =>
    Object.hasOwn(state.linen, id) || Object.hasOwn(state.towels, id)
  const next = lying.find(
    ({ thing }) =>
      isLaundry(thing) ||
      taskFor(world, state, thing.id, own, config) !== undefined,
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

/** What she does next: with what is in hand, or else in her room, or else to mud or laundry. */
export const taskOf = (
  world: World,
  state: GameState,
  own: string | undefined,
  config: Config,
): Task | undefined => {
  const [held] = allCarriedBy(state, SALLY)
  if (held !== undefined)
    return hasOnlyLaundry(state, SALLY)
      ? laundryInHand(world, state, own, config)
      : taskFor(world, state, held, own, config)
  if (own !== undefined) return nextIn(world, state, own, config)
  const [mud] = state.mud
  if (!mud) return laundryTask(world, state, undefined, config)
  return {
    ...{ kind: "mop", id: mud.id, at: mud },
    room: roomAt(world, middleOf(mud)),
    steps: config.mudWorkSteps * config.maid.slowness,
    done: (now) => ({
      ...now,
      mud: now.mud.filter(({ id }) => id !== mud.id),
    }),
  }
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
