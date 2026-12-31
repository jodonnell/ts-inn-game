import {
  atCell,
  fitsInto,
  inCells,
  type Store,
} from "@/src/outside/town/sim/chest"
import { whatIn, type Pack } from "@/src/outside/town/sim/packing"
import { errandBeside } from "@/src/outside/town/sim/errands"
import { CARRIED, type CarriedThing } from "@/src/outside/town/sim/storyThings"
import { bagBeside, takingUp } from "@/src/outside/town/sim/bags"
import { loudnessOf, type Loudness } from "@/src/outside/town/sim/carrying"
import { clockOf } from "@/src/outside/town/sim/clock"
import { canFree } from "@/src/outside/town/sim/freeing"
import { dropBeside } from "@/src/outside/town/sim/drops"
import { FOUND, isPaidFor, takenUp } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { doesAtPump, type PumpDoes } from "@/src/outside/town/sim/pumping"
import { doesAtCar, type SiphonDoes } from "@/src/outside/town/sim/siphoning"
import {
  TILE,
  type LootId,
  type RescuedId,
  type TownMap,
} from "@/src/outside/town/sim/place"
import {
  hasFuel,
  isAtEdge,
  isFuelThere,
} from "@/src/outside/town/sim/firstTrip"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import {
  hasRoomFor,
  OWN_PACK,
  spotBeside,
} from "@/src/outside/town/sim/searching"
import type { Freed, Night, StreetState } from "@/src/outside/town/sim/state"
import type { Point, Rect } from "@/src/shared/sim/places"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { chance } from "@/src/outside/combat/sim/yard/chance"

/* What is to be shown over the street, worked out from the state. */

const isIn = ({ x, y }: Point, { width, height, ...from }: Rect) =>
  x >= from.x && x <= from.x + width && y >= from.y && y <= from.y + height

const sizeOf = ({ area: { width, height } }: Readonly<{ area: Rect }>) =>
  width * height

/** The building or the part of the town that something is in, by its id: the smallest of them. */
export const placeNameOf = (
  { buildings, parts }: TownMap,
  at: Point,
): string | null =>
  [...buildings, ...parts]
    .filter(({ area }) => isIn(at, area))
    .toSorted((one, other) => sizeOf(one) - sizeOf(other))
    .at(0)?.id ?? null

/** What there is in one of the places of a cupboard, as far as it is known. */
export type There =
  | Readonly<{ what: LootId; fits: boolean; isTurned?: true }>
  | Readonly<{ what: null }>
  | Readonly<{ isCovered: true }>

export type Open = Readonly<{
  spot: string
  /** Only their own backpack is open, and nothing besides. */
  isOwn: boolean
  /** It is the chest at the inn, and how all of that lies. */
  chest?: Pack
  /** How many shelves were built for that, if any. */
  shelves?: number
  /** Somebody beside them buys any of it. */
  sells?: boolean
  there: readonly There[]
  /** How far the next is uncovered, from 0 to 1. */
  share: number
  pack: Pack
  used: number
  most: number
  loud: Loudness
}>

export type StreetPrompt =
  | (
      | "search"
      | "fetchBag"
      | "bagIsFull"
      | "pickUp"
      | "dropIsTooBig"
      | "free"
      | "helpUp"
      | "leave"
    )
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

export type Hint = "fuel" | "stay" | "shoot" | "roll" | "home" | "down"

/** From how near somebody is told how to roll, and to shoot. */
const TELLS = { roll: 6 * TILE, shoot: 11 * TILE }

const hintOf = (
  map: TownMap,
  yard: Yard,
  night: Night,
  id: string,
): Hint | null => {
  const own = yard.fighters[id]
  if (!night.first || !own) return null
  if (own.down) return "down"
  const near = Object.values(yard.foes).filter(
    (foe) => farBetween(foe, own) < TELLS.shoot,
  )
  const isLunging = near.some(
    (foe) =>
      (foe.does === "warns" || foe.does === "runs") &&
      farBetween(foe, own) < TELLS.roll,
  )
  if (isLunging) return "roll"
  if (near.length > 0) return "shoot"
  if (isFuelThere(yard, night)) return "home"
  return isAtEdge(map, own) ? "stay" : "fuel"
}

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
  /** What E leaves there, if it does that, */
  errand: CarriedThing | null
  /** and what somebody has just left somewhere. */
  left: CarriedThing | null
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
  /** What to do now on the first trip, which one learns by it. */
  hint: Hint | null
  /** What keys do is of use in the first moments of the first night. */
  isNew: boolean
  /** What whoever is shut in out there says, or goes with one, by what they are doing. */
  captive: Readonly<{
    who: RescuedId
    does: Freed["does"]
    line: number
  }> | null
  /** The same of a guest of the inn who sat out there. */
  stray: Readonly<{
    does: Freed["does"]
    line: number
    /** They are on their way to where they are walked, or there. */
    walked?: "along" | "there"
  }> | null
}>

export const worthOf = (all: readonly LootId[]) =>
  all.reduce((sum, each) => sum + FOUND[each].worth, 0)

/** The chest at the inn, as somebody who has it open sees it. */
export const openChestOf = (store: Store, id: string, sells = false): Open => {
  const { chest, shelves, packs, places } = store
  const pack = packs[id] ?? []
  return {
    ...{ spot: "chest", isOwn: false, chest, share: 0, sells },
    ...(shelves && { shelves }),
    there: inCells(store).map((what, cell) =>
      what === null
        ? { what }
        : {
            ...{
              what,
              fits: sells ? isPaidFor(what) : fitsInto(store, id, what),
            },
            ...(chest[atCell(chest, cell)].isTurned && { isTurned: true }),
          },
    ),
    ...{ pack, used: takenUp(whatIn(pack)), most: places },
    loud: loudnessOf(pack, places),
  }
}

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
  if (errandBeside(map, { yard, night }, id)) return "leave"
  if (canFree(night.captive, own)) return "free"
  if (canFree(night.stray, own)) return "helpUp"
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

/** For how long somebody says a thing, in steps, and how many of a hundred times they do. */
const SAYS = { steps: 70, share: 55 }

const saysOf = (
  { seed, ...night }: Night,
  who: "captive" | "stray",
  step: number,
  lines: number,
) => {
  const each = night[who]
  if (!each) return null
  const slot = Math.floor(step / SAYS.steps)
  if (chance(seed, `${who} says`, slot, 100) >= SAYS.share) return null
  return {
    does: each.does,
    line: chance(seed, `${who} line`, slot, lines),
  }
}

/** For so long it is told what came of something left somewhere, in steps. */
const TOLD = 160

const carried = (what: LootId | undefined): CarriedThing | null =>
  CARRIED.find((each) => each === what) ?? null

/** Whether whoever comes along is walked somewhere, and nothing has come between. */
const walkedIn = ({
  stray,
}: Night): Pick<NonNullable<StreetHud["stray"]>, "walked"> =>
  stray?.to && stray.does === "follows"
    ? { walked: stray.isThere ? "there" : "along" }
    : {}

/** More lines than there are for anything: whoever shows it goes round by how many there are. */
const MANY = 12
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
  const captiveSays = saysOf(night, "captive", step, MANY)
  const errand = errandBeside(map, { yard, night }, id)
  const left = night.errands?.find(
    ({ leftAt }) => leftAt !== undefined && step - leftAt < TOLD,
  )
  const straySays = saysOf(night, "stray", step, MANY)
  const isInDoor = own && !own.down && isIn(own, map.home.door)
  return {
    clock: clockIn(map, yard, night, id),
    open: openOf(night, id),
    prompt: promptOf(map, yard, night, id),
    ...{ errand: carried(errand?.what), left: carried(left?.what) },
    ...{
      pack,
      used: takenUp(whatIn(pack)),
      most: night.places,
      worth: worthOf(whatIn(pack)),
      loud: loudnessOf(pack, night.places),
    },
    isDawnNear: minute >= DAY.warns && !night.first,
    hint: hintOf(map, yard, night, id),
    leaves:
      !isInDoor || (night.first && !hasFuel(night, id))
        ? null
        : (night.leaves[id] ?? 0) > NIGHT.goesIn
          ? "without"
          : "in",
    isNew: !night.first && town.nights <= 1 && step - night.began < NEW,
    captive: captiveSays && { who: night.captive!.who, ...captiveSays },
    stray: straySays && { ...straySays, ...walkedIn(night) },
  }
}
