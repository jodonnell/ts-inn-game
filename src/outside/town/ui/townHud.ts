import { whatIn, type Pack } from "@/src/outside/town/sim/packing"
import { bagBeside, takingUp } from "@/src/outside/town/sim/bags"
import { loudnessOf, type Loudness } from "@/src/outside/town/sim/carrying"
import { clockOf } from "@/src/outside/town/sim/clock"
import { dropBeside } from "@/src/outside/town/sim/drops"
import { FOUND, takenUp } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { doesAtPump, type PumpDoes } from "@/src/outside/town/sim/pumping"
import { doesAtCar, type SiphonDoes } from "@/src/outside/town/sim/siphoning"
import { TILE, type LootId, type TownMap } from "@/src/outside/town/sim/place"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import {
  hasRoomFor,
  OWN_PACK,
  spotBeside,
} from "@/src/outside/town/sim/searching"
import type { Night, StreetState } from "@/src/outside/town/sim/state"
import type { Point, Rect } from "@/src/shared/sim/places"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"

/* What is to be shown over the street, worked out from the state. */

const isIn = ({ x, y }: Point, { width, height, ...from }: Rect) =>
  x >= from.x && x <= from.x + width && y >= from.y && y <= from.y + height

/** What there is in one of the places of a cupboard, as far as it is known. */
type There =
  | Readonly<{ what: LootId; fits: boolean; isTurned?: true }>
  | Readonly<{ what: null }>
  | Readonly<{ isCovered: true }>

export type Open = Readonly<{
  spot: string
  /** Only their own backpack is open, and nothing besides. */
  isOwn: boolean
  there: readonly There[]
  /** How far the next is uncovered, from 0 to 1. */
  share: number
  pack: Pack
  used: number
  most: number
  loud: Loudness
}>

export type StreetPrompt =
  | ("search" | "fetchBag" | "bagIsFull" | "pickUp" | "dropIsTooBig")
  | PumpDoes
  | SiphonDoes

/** Those that only say how it is: E does nothing there. */
export const NO_KEY: readonly StreetPrompt[] = [
  ...(["bagIsFull", "dropIsTooBig", "canIsTooBig", "pumpIsDry"] as const),
  "smallCanIsTooBig",
]

/** The time that one has left outdoors. */
export type Clock = Readonly<{
  seconds: number
  /** It runs, or stands still indoors, or there is little of it left. */
  state: "runs" | "still" | "short"
}>

/** Seconds as they are written on a clock. */
export const clockText = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${`${seconds % 60}`.padStart(2, "0")}`

const clockIn = (
  map: TownMap,
  yard: Yard,
  night: Night,
  id: string,
): Clock | null => {
  const clock = clockOf(map, { yard, night }, id)
  if (!clock) return null
  const { left, runs } = clock
  const isShort = left <= NIGHT.clock.warns
  return {
    seconds: Math.ceil(left / 20),
    state: !runs && left > 0 ? "still" : isShort ? "short" : "runs",
  }
}

/** What one is told while one is out: of a surge that comes or is there, or of the inn. */
export type Call =
  | ("turns" | "surges" | "rings" | "air" | "power" | "waits")
  | ("ill" | "fetched")

/** From how near somebody is told how to shoot. */
const TELLS = { shoot: 11 * TILE }

/** The keys that are of use now, on a trip that isn't for the inn: see `TripWords`. */
export type Tip = "walk" | "shoot"
/** For so long one is told how to walk, in steps. */
// Ten seconds, of which the picture is dark for two
const WALKS = 200

/** On the first day only. Who comes for them is told of only once they see that one. */
export const tipOf = (
  yard: Yard,
  { nights, night }: Readonly<{ nights: number; night: Night }>,
  step: number,
  id: string,
  isSeen: (foe: string) => boolean,
): Tip | null => {
  const own = yard.fighters[id]
  if (nights > 1 || !own || own.down) return null
  const comes = Object.entries(yard.foes).some(
    ([foe, each]) =>
      each.mind?.mood === "chases" &&
      farBetween(each, own) < TELLS.shoot &&
      isSeen(foe),
  )
  if (comes && own.fired === 0) return "shoot"
  return step - night.began < WALKS ? "walk" : null
}

export type StreetHud = Readonly<{
  clock: Clock | null
  open: Open | null
  prompt: StreetPrompt | null
  /** What the player carries, while no window shows it. */
  pack: Pack
  used: number
  most: number
  worth: number
  /** How loud all of that makes them. */
  loud: Loudness
  isDawnNear: boolean
  /** They stand in the door. Or somebody is left out there if they go in. */
  leaves: "in" | "without" | null
  /** What keys do is of use in the first moments of the first night. */
  isNew: boolean
}>

export const worthOf = (all: readonly LootId[]) =>
  all.reduce((sum, each) => sum + FOUND[each].worth, 0)

const openOf = (night: Night, id: string): Open | null => {
  const search = night.searches[id]
  if (!search) return null
  const { spot } = search
  const { shown, took } = night.uncovered[spot] ?? { shown: 0, took: 0 }
  const lies = night.lies[spot] ?? []
  const pack = night.packs[id] ?? []
  const next = lies[shown]
  return {
    ...{ spot, isOwn: spot === OWN_PACK },
    there: lies.map((what, i) =>
      i >= shown
        ? { isCovered: true }
        : what === null
          ? { what }
          : { what, fits: hasRoomFor(night, id, what) },
    ),
    share: next ? took / NIGHT.uncovers[FOUND[next].rarity] : 0,
    ...{ pack, used: takenUp(whatIn(pack)), most: night.places },
    loud: loudnessOf(pack, night.places),
  }
}

const promptOf = (
  map: TownMap,
  yard: Yard,
  night: Night,
  id: string,
): StreetPrompt | null => {
  const own = yard.fighters[id]
  if (!own || own.down || night.searches[id] || canHelp(yard, id, YARD))
    return null
  const bag = bagBeside(night, own)
  if (bag !== null)
    return takingUp(night, id, bag).night === night ? "bagIsFull" : "fetchBag"
  const drop = dropBeside(night, own)
  const isTaken =
    drop !== null && hasRoomFor(night, id, night.drops![drop].what)
  if (isTaken) return "pickUp"
  const pump = doesAtPump(map, night, id, own)
  if (pump) return pump
  const car = doesAtCar(map, night, id, own)
  if (car) return car
  if (spotBeside(map, night, own)) return "search"
  return drop === null ? null : "dropIsTooBig"
}

/** For so long keys are told of, in steps. */
const NEW = 400

export const streetHudOf = (
  map: TownMap,
  yard: Yard,
  town: NonNullable<StreetState["town"]>,
  /** The step, and what time it is then: see `minuteOf` in yardView.ts. */
  { step, minute }: Readonly<{ step: number; minute: number }>,
  id: string,
): StreetHud => {
  const night = town.night!
  const pack = night.packs[id] ?? []
  const own = yard.fighters[id]
  const isInDoor = own && !own.down && isIn(own, map.home.door)
  return {
    clock: clockIn(map, yard, night, id),
    open: openOf(night, id),
    prompt: promptOf(map, yard, night, id),
    ...{
      pack,
      used: takenUp(whatIn(pack)),
      most: night.places,
      worth: worthOf(whatIn(pack)),
      loud: loudnessOf(pack, night.places),
    },
    isDawnNear: minute >= DAY.warns,
    leaves: !isInDoor
      ? null
      : (night.leaves[id] ?? 0) > NIGHT.goesIn
        ? "without"
        : "in",
    isNew: town.nights <= 1 && step - night.began < NEW,
  }
}
