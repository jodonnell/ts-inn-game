import { bedOf, isInBed, isRising, isUpset, wayToBed } from "./beds"
import { getUp } from "./bedtime"
import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { turnMeters } from "./meters"
import { randomBelow } from "@/src/shared/sim/random"
import { isNear } from "./reach"
import { shared, withChanged } from "./shared"
import type { BrokenBed, GameState, Guest } from "./state"
import { walkToGoal } from "./strolling"
import { isTalkedTo } from "./standing"
import { middleOf, roomAt, type Place, type World } from "./world"

/*
 * On some later days a guest's bed breaks right before midnight. They sit in what is left of it and
 * shout, until players have brought the spare bed from the supply closet: see spareBed.ts.
 * If that takes too long they take the manager's bed, and go home from there in the morning.
 */

/** What they shout, one after another, for as long as they wait. */
export const BED_SHOUTS = [
  ...(["bedBroke", "spareInCloset", "sleepsOnFloor"] as const),
] as const satisfies readonly LineId[]

/** Where the spare bed is kept, or none in an inn without one. */
const spareOf = ({ rooms }: World): Place | undefined =>
  Object.values(rooms).flatMap(({ markers }) => markers["spare-bed"] ?? [])[0]

/** The manager's bed, and where one stands to get into it. */
const managersBedOf = ({ rooms }: World) =>
  Object.values(rooms).flatMap(({ furniture, markers }) => {
    const bed = furniture.find(({ kind }) => kind === "bed")
    const beside = markers["by-bed"]
    return bed && beside ? [{ beside, down: middleOf(bed) }] : []
  })[0] as Readonly<{ beside: Place; down: Place }> | undefined

/** Whether somebody is in bed for the night, and nothing else is to come of them. */
const canBreakUnder = (world: World, state: GameState, guest: Guest) => {
  const { id, room, plan, doing, place, wants, outing, shift } = guest
  return (
    room !== null &&
    plan === "stay" &&
    isInBed(guest) &&
    !isRising(doing) &&
    !isUpset(doing) &&
    !wants &&
    !outing &&
    !shift &&
    guest.checkOutAt === undefined &&
    roomAt(world, place) === room &&
    // Another in it would have to sleep somewhere too.
    !state.guests.some((each) => each.id !== id && each.room === room) &&
    !isTalkedTo(state.players, id)
  )
}

/**
 * The state with a bed that has just broken, or the same if nobody is in one. The crash gets
 * everybody out of bed who has closed the report on their day.
 */
const breakBed = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const spare = spareOf(world)
  if (!spare || !managersBedOf(world)) return state
  const under = state.guests.filter((each) => canBreakUnder(world, state, each))
  if (under.length === 0) return state
  const { step } = state
  // As good as by chance, as nobody knows the step
  const { id, room } = under[randomBelow(step, under.length).value]
  const broken: GameState = {
    ...state,
    brokenBed: {
      ...{ guest: id, room: room!, since: step, spare, heldBy: [] },
    },
    players: state.players.map((player) =>
      player.reads === undefined ? getUp(player) : player,
    ),
    guests: withChanged(state.guests, id, (guest) => ({
      ...guest,
      doing: { upset: 0 },
      says: { line: BED_SHOUTS[0], since: step },
    })),
  }
  return { ...broken, guests: turnMeters(broken, config) }
}

/** The state in which a bed breaks, or is to as soon as somebody is in one. */
export const startBrokenBed = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.brokenBed) return state
  const broken = breakBed(world, state, config)
  if (broken !== state) return broken
  const bedWaits = Math.floor(timeOf(state, config)) + config.brokenBed.waits
  return { ...state, bedWaits }
}

/** The state after a step in which a bed that was to break may have, or won't any more. */
export const stepBedWaits = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.bedWaits === undefined) return state
  const { bedWaits, ...others } = state
  if (timeOf(state, config) >= bedWaits) return others
  const broken = breakBed(world, others, config)
  return broken === others ? state : broken
}

type Changed = Partial<GameState>
type Around = GameState & Readonly<{ brokenBed: BrokenBed }>

/** Their own bed is as good as new. */
const giveBed = (state: Around, guest: Guest, config: Config): Changed => {
  const { step, brokenBed } = state
  const isSoon =
    step <= brokenBed.since + stepsIn(config.brokenBed.soon, config)
  return {
    brokenBed: null,
    guests: withChanged(state.guests, guest.id, (each) => ({
      ...{ ...each, doing: "reading" },
      says: { line: isSoon ? "bedIsHere" : "bedIsHereLate", since: step },
      newBed: { at: step, came: isSoon ? "soon" : "late" },
    })),
  }
}

/** They have had enough, and set off for the manager's bed. Whoever is in it is out of it. */
const takeManagersBed = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Changed => {
  const { step, brokenBed, doors, guests } = state
  const { doing: _, ...rest } = guest
  void _
  const way = wayToBed(world, doors, brokenBed.room, guest.place, config)
  return {
    brokenBed: { ...brokenBed, heldBy: [], takes: true },
    players: state.players.map((player) =>
      player.reads === undefined ? getUp(player) : player,
    ),
    guests: withChanged(guests, guest.id, () => ({
      ...{ ...rest, plan: "takesBed", place: way?.beside ?? guest.place },
      says: { line: "takesYourBed", since: step },
      newBed: { at: step, came: "never" },
    })),
  }
}

/** Whether it is time for players to get up, and so for who has their bed. */
const isMorning = (state: Around, config: Config) => {
  const { step, brokenBed, playFrom } = state
  const began = timeOf({ step: brokenBed.since, playFrom }, config)
  const next = (dayOf(began, config) + 1) * MINUTES_PER_DAY
  return timeOf({ step, playFrom }, config) >= next + config.bedtime.wakeAt
}

/** A step of who has the manager's bed: there, in it, and home again. */
const sleepElsewhere = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Changed => {
  const { brokenBed, guests } = state
  const { beside, down } = managersBedOf(world)!
  const changed = (guest: Guest) => ({
    guests: withChanged(guests, guest.id, () => guest),
  })
  const { doing, through: _, ...up } = guest
  void _
  if (!brokenBed.goesHome && isMorning(state, config))
    return {
      brokenBed: { ...brokenBed, goesHome: true },
      ...changed(
        doing === undefined ? guest : { ...up, abed: true, place: beside },
      ),
    }
  if (doing !== undefined) return {}
  const goal = brokenBed.goesHome
    ? world.guestRooms[brokenBed.room].guestDestination
    : beside
  const walked = walkToGoal(world, state, guest, goal, config)
  const { place, through, doors } = walked
  const isThere = place.x === goal.x && place.y === goal.y && !through
  if (!isThere)
    return { doors, ...changed({ ...up, place, ...(through && { through }) }) }
  return brokenBed.goesHome
    ? {
        ...{ doors, brokenBed: null },
        ...changed({ ...up, place, plan: "stay", doing: "toBed" }),
      }
    : {
        doors,
        ...changed({ ...up, place: down, abed: true, doing: "sleeping" }),
      }
}

/** What comes of a broken bed in a step. It is over once its guest is gone too. */
const next = (world: World, state: Around, config: Config): Changed => {
  const { step, brokenBed, guests } = state
  const guest = guests.find(({ id }) => id === brokenBed.guest)
  if (!guest || guest.room !== brokenBed.room) return { brokenBed: null }
  if (guest.plan === "takesBed")
    return sleepElsewhere(world, state, guest, config)
  if (guest.plan !== "stay") return { brokenBed: null }
  const { room, since, spare, heldBy } = brokenBed
  const { lasts, atMost, fits, shoutEvery } = config.brokenBed
  const bed = bedOf(world, room)
  if (bed && roomAt(world, spare) === room && isNear(spare, bed, fits))
    return giveBed(state, guest, config)
  const patience = stepsIn(heldBy.length > 0 ? atMost : lasts, config)
  if (step >= since + patience)
    return takeManagersBed(world, state, guest, config)
  if (step === since || (step - since) % shoutEvery !== 0) return {}
  const line = BED_SHOUTS[((step - since) / shoutEvery) % BED_SHOUTS.length]
  return {
    guests: withChanged(guests, guest.id, (each) => ({
      ...each,
      says: { line, since: step },
    })),
  }
}

/**
 * The guests once all that makes a noise in a step has woken them. Who lies in the manager's
 * bed shouts at it as others do, but sleeps on: it is there that they are to get up from.
 */
export const sleepOn = (guests: GameState["guests"]): GameState["guests"] =>
  shared(
    guests,
    guests.map((guest) =>
      guest.plan === "takesBed" && isUpset(guest.doing)
        ? { ...guest, doing: "sleeping" as const }
        : guest,
    ),
  )

/** The state after a step of a broken bed, if one is. */
export const stepBrokenBed = (
  world: World,
  state: GameState,
  config: Config,
): Changed => {
  const { brokenBed } = state
  if (!brokenBed) return {}
  const changed = next(world, { ...state, brokenBed }, config)
  if (!changed.guests) return changed
  const guests = turnMeters({ ...state, ...changed }, config)
  return { ...changed, guests }
}
