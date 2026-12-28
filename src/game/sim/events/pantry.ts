import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { middleOf } from "@/src/shared/sim/places"
import { MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Player } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import { findRoom, type Place, type World } from "@/src/sim/world"
import type { WholeState } from "../state"
import { PORTIONS, portionsOf, withFewer } from "../portions"
import { told, walked, withEvents } from "./now"
import { PANTRY } from "./numbers"
import type { Pantry } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * What came home in a box of food wasn't only food. By night it is about where that is kept, is
 * heard there, and eats a box, until somebody picks it up. It runs from who comes near, and once
 * that is too much for it, it curls up.
 */

const known = new WeakMap<World, readonly Place[]>()

/** Where it can be in the room with the larder, a place on each tile. */
const spotsIn = (world: World, config: Config): readonly Place[] => {
  const before = known.get(world)
  if (before) return before
  const { unitsPerTile: tile } = config
  const room = Object.values(world.rooms).find(({ furniture }) =>
    furniture.some(({ kind }) => kind === "larder"),
  )
  const all = room
    ? Array.from(
        { length: Math.floor((room.width * room.height) / tile ** 2) },
        (_, i) => {
          const across = Math.floor(room.width / tile)
          return {
            x: Math.round(room.x + ((i % across) + 0.5) * tile),
            y: Math.round(room.y + (Math.floor(i / across) + 0.5) * tile),
          }
        },
      ).filter(
        (place) =>
          world.rooms[findRoom(world, place) ?? ""] === room &&
          !isStuck(place, room, config) &&
          // Never in a door, for who comes in to see it.
          room.doors.every((door) => farBetween(middleOf(door), place) > tile),
      )
    : []
  known.set(world, all)
  return all
}

/** How often this minute of a day has gone by, from one step to a later one. */
const passed = (
  state: WholeState,
  many: number,
  minute: number,
  config: Config,
): number => {
  const [before, now] = [state.step - many, state.step].map((step) =>
    Math.floor((timeOf({ step }, config) - minute) / MINUTES_PER_DAY),
  )
  return now - before
}

const isAboutAt = (state: WholeState, config: Config): boolean => {
  const minute = timeOf(state, config) % MINUTES_PER_DAY
  const { from, until } = PANTRY.about
  return minute >= from || minute < until
}

const start: TownEvent["start"] = (world, state, config) => {
  const spots = spotsIn(world, config)
  if (spots.length === 0 || portionsOf(state.town!) === 0) return state
  const place = spots[chance(state.town!.seed, "pantry", 0, spots.length)]
  const { step: since } = state
  const pantry: Pantry = {
    ...{ does: "about", since, place, to: place, dashes: 0 },
  }
  return told(withEvents(state, { pantry }), "pantryHeard")
}

/** The next place it goes to: away from who is near, and else anywhere. */
const nextFor = (
  world: World,
  { town, step }: WholeState,
  near: Pick<Player, "place"> | undefined,
  config: Config,
): Place => {
  const spots = spotsIn(world, config)
  if (!near) return spots[chance(town!.seed, "pantry", step, spots.length)]
  const farOff = spots.toSorted(
    (one, other) => farBetween(other, near.place) - farBetween(one, near.place),
  )
  return farOff[chance(town!.seed, "pantry", step, Math.min(4, farOff.length))]
}

/** What it does next, before it goes anywhere. */
const decided = (
  world: World,
  state: WholeState,
  now: Pantry,
  config: Config,
): Pantry => {
  const { step } = state
  const isAbout = isAboutAt(state, config)
  const isThere = now.place.x === now.to.x && now.place.y === now.to.y
  const steps = step - now.since
  if (now.does === "curls")
    return steps < PANTRY.curls
      ? now
      : { ...now, does: "about", since: step, dashes: 0 }
  if (now.does === "flees" && !isThere) return now
  if (!isAbout)
    return now.does === "hides" ? now : { ...now, does: "hides", since: step }
  const near = state.players.find(
    ({ place, inBed }) =>
      inBed === undefined &&
      findRoom(world, place) === findRoom(world, now.place) &&
      farBetween(place, now.place) <= PANTRY.shy * config.unitsPerTile,
  )
  if (near) {
    if (now.dashes >= PANTRY.dashes)
      return { ...now, does: "curls", since: step, to: now.place }
    const to = nextFor(world, state, near, config)
    return {
      ...{ ...now, to, since: step },
      does: "flees",
      dashes: now.dashes + 1,
    }
  }
  if (now.does !== "about") return { ...now, does: "about", since: step }
  if (!isThere || steps < PANTRY.rests) return now
  return { ...now, to: nextFor(world, state, undefined, config), since: step }
}

const gone = (world: World, state: WholeState, now: Pantry, config: Config) => {
  const does = decided(world, state, now, config)
  const times =
    does.does === "flees"
      ? PANTRY.flees
      : does.does === "about"
        ? PANTRY.walks
        : 0
  let next = does
  for (let i = 0; i < times; i += 1)
    next = walked(world, state, next, next.to, config).who
  // It rests once it is there.
  const isMoving = next.place !== now.place
  return isMoving && next.does === "about"
    ? { ...next, since: state.step }
    : next
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const pantry = state.town?.events?.pantry
  if (!pantry) return state
  // What it ate is told first.
  if (portionsOf(state.town!) === 0 && !pantry.hasEaten)
    return withEvents(state, { pantry: undefined })
  // While all sleep it is somewhere there, and nobody sees where.
  const next = gone(world, state, pantry, config)
  const eats =
    next.does !== "curls" && passed(state, many, PANTRY.eats, config) > 0
  const { town: now } = state
  const isLeft = now !== undefined && portionsOf(now) > 0
  const town = eats && isLeft ? withFewer(now, PORTIONS.box) : null
  const fed = town ? { ...state, town } : state
  const { hasEaten, ...rest } = next
  if ((hasEaten || town) && passed(state, many, PANTRY.told, config) > 0)
    return told(withEvents(fed, { pantry: rest }), "pantryLess")
  return withEvents(fed, {
    pantry: town ? { ...next, hasEaten: true } : next,
  })
}

const pickedUp: TownEvent["pickedUp"] = (world, state, { place }, config) => {
  const pantry = state.town?.events?.pantry
  return pantry?.does === "curls" &&
    findRoom(world, place) === findRoom(world, pantry.place) &&
    farBetween(place, pantry.place) <= PANTRY.reach * config.unitsPerTile
    ? told(withEvents(state, { pantry: undefined }), "pantryCaught")
    : null
}

export const pantry: TownEvent = {
  id: "pantry",
  fromDay: 1,
  comes: PANTRY.comes,
  may: ({ town }) =>
    town !== undefined && town.had.includes("food") && portionsOf(town) > 0,
  ...{ start, step, pickedUp },
}
