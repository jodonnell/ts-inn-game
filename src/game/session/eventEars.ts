import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { CONFIG } from "@/src/sim/config"
import { findRoom, type Place, type World } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import { worldOf } from "@/src/sim/wings"
import { isPowerOut } from "@/src/sim/power"
import { insideFrontDoor } from "@/src/sim/ways"
import { isScrubbing } from "../sim/air"
import { isOut } from "../sim/people"
import { pieceIn } from "../sim/places"
import type { WholeState } from "../sim/state"

/* What is heard of what a day brings in a game with a town: see eventAudio.ts for how it sounds. */

export type EventNoise =
  | ("knocks" | "siphons" | "patters" | "coughs")
  | ("coughsInBed" | "car" | "whirs")

/** Something is heard again every so many steps, or only once. */
const EVERY: Readonly<Record<EventNoise, number>> = {
  knocks: 160,
  siphons: 60,
  patters: 45,
  coughs: 70,
  // 13 seconds
  coughsInBed: 260,
  car: Infinity,
  // 2 seconds
  whirs: 40,
}

/** Through walls it is less loud, and from so many tiles away as quiet as it gets. */
const [THROUGH_WALLS, FAR, LEAST] = [0.6, 30, 0.08]
/** Who is only heard at the door of their room, or in there: so many tiles from it. */
const AT_DOOR = 3

type Source = Readonly<{
  name: EventNoise
  since: number
  place: Place
  door?: Place
}>

const sourcesIn = (world: World, state: WholeState): readonly Source[] => {
  const { town, guests } = state
  const { noMask, hose, pantry, filter, fever, ownAir, count } =
    town?.events ?? {}
  const all: Source[] = []
  if (noMask?.does === "waits") all.push({ name: "knocks", ...noMask })
  if (hose?.does === "siphons") {
    const thief = guests.find(({ id }) => id === hose.who)
    if (thief)
      all.push({ name: "siphons", since: hose.since, place: thief.place })
  }
  if (pantry?.does === "about" || pantry?.does === "flees")
    all.push({ name: "patters", ...pantry, since: 0 })
  if (filter && filter.doneAt === undefined && isScrubbing(state)) {
    const found = pieceIn(world, "scrubber")
    const place = found && middleOf(found.area)
    if (place) all.push({ name: "coughs", since: filter.since, place })
  }
  const ill = guests.find(({ id }) => id === fever?.who)
  if (fever?.does === "lies" && fever.given === undefined && ill?.room) {
    const door = world.guestRooms[ill.room].hallwayEntrance
    const { since } = fever
    all.push({ name: "coughsInBed", since, place: ill.place, door })
  }
  const owner = guests.find(({ id }) => id === ownAir?.who)
  if (ownAir && owner?.room && !isPowerOut(state)) {
    const door = world.guestRooms[owner.room].hallwayEntrance
    all.push({ name: "whirs", since: ownAir.since, place: ownAir.at, door })
  }
  const counter = guests.find(({ id }) => id === count?.who)
  // Who has help makes no sound.
  if (count?.does === "knocks" && !count.isHelped && counter)
    all.push({ name: "knocks", since: count.since, place: counter.place })
  const place = insideFrontDoor(world)
  if (fever?.does === "leaves" && place)
    all.push({ name: "car", since: fever.goneAt ?? fever.since, place })
  return all
}

/** What a player hears as one state becomes the next that is seen, and how loud, up to 1. */
export const heardOfEvents = (
  inn: World,
  last: WholeState | undefined,
  now: WholeState,
  playerId: string,
): readonly Readonly<{ name: EventNoise; loudness: number }>[] => {
  const own = now.players.find(({ id }) => id === playerId)
  if (!last || !own || own.inBed !== undefined || isOut(now, playerId))
    return []
  const world = worldOf(inn, now)
  return sourcesIn(world, now).flatMap(({ name, since, place, door }) => {
    // Not each step is seen, if a window is slow.
    const [before, after] = [last, now].map(({ step }) =>
      step < since ? -1 : Math.floor((step - since) / EVERY[name]),
    )
    if (after <= before) return []
    const tilesTo = (to: Place) =>
      farBetween(own.place, to) / CONFIG.unitsPerTile
    const isHere = findRoom(world, own.place) === findRoom(world, place)
    if (door && !isHere && tilesTo(door) > AT_DOOR) return []
    const far = tilesTo(door && !isHere ? door : place)
    const near = Math.max(0, 1 - far / FAR)
    const loudness = Math.max(LEAST, near * (isHere ? 1 : THROUGH_WALLS))
    return [{ name, loudness }]
  })
}
