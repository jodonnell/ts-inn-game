import { isNight } from "./bedtime"
import { isRising } from "./beds"
import { MINUTES_PER_DAY, stepsIn, timeAfter, todayOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { doorOf } from "./doors"
import { isInSuite } from "./intruding"
import { isInScene, isLoose, isUpForMouse } from "./mice"
import { nearestSays } from "./mouseOut"
import { behindDoor, called, isLate, runTo, stepHome, stepOut } from "./panic"
import { randomBelow } from "@/src/shared/sim/random"
import { floorOf, reachedFrom, stepTame, wayTo } from "./scurrying"
import { withChanged } from "./shared"
import { isSaidBy } from "./speech"
import type { GameState, Guest, Mouse } from "./state"
import { isInStreet, roomAt, type Place, type World } from "./world"

/*
 * Trevor, the mouse of Percy Vale, a magician who comes on some later day: see named.ts.
 * He gets out of Percy's room once, by day, and Percy runs after him out into the
 * hallway, and cries for him as others do about a mouse: see panic.ts. He wears a bow
 * tie, and is tame: he follows who walks, and runs only from who runs. So players lead
 * him home, and Percy is delighted. Chased out of the front door as any other mouse he
 * is gone for good, and Percy has no act.
 *
 * If nobody sees to him, he has found his way back by the next day.
 */

/** What Percy cries, one after the other. */
export const TREVOR_CRIES = [
  ...(["trevorIsOut", "notTheLady", "wearsABowTie"] as const),
] as const satisfies readonly LineId[]

type Percy = Guest & Readonly<{ room: string }>
type Changed = Partial<
  Pick<GameState, "guests" | "doors" | "players" | "trevor">
>

/** Whether he is about in the inn. */
export const isTrevorOut = ({ trevor }: Pick<GameState, "trevor">): boolean =>
  isLoose(trevor)

const percyOf = ({ guests }: GameState): Percy | undefined =>
  guests.find(
    (guest): guest is Percy =>
      guest.named === "percy" && guest.plan === "stay" && guest.room !== null,
  )

/** Whether he gets out now: Percy is up in his room, with nothing else to see to. */
const isDue = (state: GameState, percy: Percy, config: Config): boolean => {
  const { every, hours } = config.trevor
  const { doing, wants, checkOutAt } = percy
  const minute = timeAfter(state, config) % MINUTES_PER_DAY
  return (
    (doing === "reading" || doing === "working") &&
    !wants &&
    checkOutAt === undefined &&
    !isNight(state) &&
    minute >= hours.from &&
    minute < hours.to &&
    // As good as by chance
    state.step % stepsIn(every, config) === 0
  )
}

/** From a room's door as far into the lobby as he gets, or else along the hallway. */
const wayOff = (
  world: World,
  doors: GameState["doors"],
  from: Place,
  config: Config,
): readonly Place[] => {
  const floor = floorOf(world, config)
  const ends = reachedFrom(
    ...([floor, doors, floor.cellAt(from), [], 0, Infinity] as const),
  ).filter(({ cell }) => !floor.cells[cell].door)
  const endsIn = (place: Place) =>
    ends
      .filter(({ cell }) => floor.cells[cell].room === roomAt(world, place))
      .toSorted((one, other) => other.far - one.far)
  const [end] = [...endsIn(world.desk), ...endsIn(from)]
  return end ? wayTo(floor, end) : []
}

const withPercy = (
  { guests }: GameState,
  percy: Percy,
  changed: Guest,
): GameState["guests"] =>
  changed === percy ? guests : withChanged(guests, percy.id, () => changed)

/** Percy in his room, until he bursts out of it after Trevor. */
const beforeIt = (
  world: World,
  state: GameState,
  percy: Percy,
  usual: Config,
): Changed => {
  const { doing, room, place } = percy
  if (!isUpForMouse(doing))
    return isDue(state, percy, usual)
      ? { guests: withPercy(state, percy, called(percy)) }
      : {}
  if (isRising(doing)) return {}
  const config = { ...usual, guestSpeed: usual.panic.speed }
  const spot = behindDoor(world, room)
  if (place.x !== spot.x || place.y !== spot.y) {
    const { guest } = runTo(world, state, percy, spot, config)
    return { guests: withPercy(state, percy, guest) }
  }
  const { hallwayEntrance: front } = world.guestRooms[room]
  const door = doorOf(world, room)
  const doors = door ? { ...state.doors, [door.id]: true } : state.doors
  const says = { line: TREVOR_CRIES[0], since: state.step + 1 }
  const out = stepOut(
    ...([world, { ...state, doors }] as const),
    ...([{ ...percy, doing: "panics", says }, room, config] as const),
  )
  const trevor: Mouse = {
    ...{ place: front, sits: 0, flees: true },
    random: randomBelow(state.step, 2 ** 31).random,
    way: wayOff(world, doors, front, usual),
  }
  return {
    ...{ trevor, doors: out.doors },
    guests: withPercy(state, percy, out.guest),
  }
}

/** Percy cries, once he has caught his breath. */
const cry = (percy: Percy, now: number, config: Config): Percy => {
  const { says } = percy
  const { breathSteps } = config.trevor
  if (says && !isSaidBy(says, now - breathSteps, config)) return percy
  const last = TREVOR_CRIES.findIndex((line) => line === says?.line)
  const line = TREVOR_CRIES[(last + 1) % TREVOR_CRIES.length]
  return { ...percy, says: { line, since: now } }
}

/**
 * Percy in his scene, a step further: out in the hallway for as long as Trevor is about,
 * or he has to take in that he is gone, and then home.
 */
const inScene = (
  world: World,
  state: GameState,
  percy: Percy,
  usual: Config,
): Readonly<{ guest: Guest; doors: GameState["doors"] }> => {
  const config = { ...usual, guestSpeed: usual.panic.speed }
  const now = state.step + 1
  const { doing, says, room } = percy
  const isBedtime = isNight(state) || isLate(percy, state, config)
  if (doing === "calmsDown") {
    if (says && !isSaidBy(says, now, config))
      return { guest: percy, doors: state.doors }
    const { says: _, ...calm } = percy
    void _
    return { guest: { ...calm, doing: "toBed" }, doors: state.doors }
  }
  const grieves =
    percy.trevor === "gone" && says && !isSaidBy(says, now, config)
  const looks = percy.trevor === undefined && isTrevorOut(state)
  if (!isBedtime && (grieves || looks)) {
    const out: Percy = looks
      ? { ...cry(percy, now, config), doing: "panics" }
      : { ...percy, doing: "trembles" }
    return stepOut(world, state, out, room, config)
  }
  const { guest, doors } = stepHome(world, state, percy, room, null, config)
  const isShut = !guest.through && !doors[doorOf(world, room)?.id ?? ""]
  const isKeptOpen =
    typeof guest.doing === "object" &&
    "flees" in guest.doing &&
    guest.doing.flees >= config.panic.dashSteps
  const isHome = roomAt(world, guest.place) === room && (isShut || isKeptOpen)
  if (!isHome) return { guest, doors }
  const { through: _, says: __, ...there } = guest
  void [_, __]
  if (percy.trevor !== "home" || isBedtime)
    return { guest: { ...there, doing: "toBed" }, doors }
  const { trevor } = state
  // He came in as he fled from somebody.
  const wasChased = isLoose(trevor) && trevor.flees
  const line = wasChased ? "trevorWasChased" : "trevorIsHome"
  return {
    guest: { ...there, doing: "calmsDown", says: { line, since: now } },
    doors,
  }
}

/** Trevor a step further, and what becomes of him in it. */
const stepHim = (
  world: World,
  before: GameState["players"],
  state: GameState,
  him: Mouse,
  percy: Percy | undefined,
  config: Config,
): Changed => {
  const { step, playFrom, players } = state
  const next = { step: step + 1, playFrom }
  if (todayOf(state, config) !== todayOf(next, config))
    return { trevor: "home" }
  // He sits in his room until Percy is there too.
  if (percy?.trevor === "home")
    return isInScene(percy.doing) && percy.doing !== "calmsDown"
      ? {}
      : { trevor: "home" }
  const now = stepTame(world, before, state, him, config)
  const isOutside = now === null || isInStreet(world, now.place)
  if (isOutside) {
    const trevor = now ?? "gone"
    if (percy?.trevor === "gone") return { trevor }
    const says = { line: "trevorIsGone", since: step + 1 } as const
    const lost = percy && {
      ...{ ...percy, trevor: "gone" as const },
      ...(isInScene(percy.doing) && { doing: "trembles" as const, says }),
    }
    return {
      trevor,
      // As after any other mouse
      players: nearestSays(players, him.place, "andStayOut", step + 1),
      ...(percy && lost && { guests: withPercy(state, percy, lost) }),
    }
  }
  if (!percy || !isInSuite(world, percy.room, now.place)) return { trevor: now }
  const { way: _, ...sits } = now
  void _
  const has = { ...percy, trevor: "home" as const, helpedAt: step + 1 }
  return {
    trevor: { ...sits, sits: 1 },
    guests: withPercy(state, percy, has),
  }
}

/**
 * What changes with Trevor in a step. It goes by where players have walked to, and
 * `before` are they as it began.
 */
export const stepTrevor = (
  world: World,
  before: GameState["players"],
  state: GameState,
  config: Config,
): Changed => {
  const { trevor } = state
  const percy = percyOf(state)
  if (trevor === undefined)
    return percy ? beforeIt(world, state, percy, config) : {}
  const moved = isLoose(trevor)
    ? stepHim(world, before, state, trevor, percy, config)
    : {}
  const now = { ...state, ...moved }
  const him = percyOf(now)
  if (!him || !isInScene(him.doing)) return moved
  const { guest, doors } = inScene(world, now, him, config)
  return { ...moved, doors, guests: withPercy(now, him, guest) }
}
