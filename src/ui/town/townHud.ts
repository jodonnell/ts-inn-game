import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { actOf, type Act } from "@/src/sim/town/acts"
import { isArm } from "@/src/sim/town/arming"
import { bagBeside } from "@/src/sim/town/bags"
import { TOWN_CONFIG } from "@/src/sim/town/config"
import { canFree } from "@/src/sim/town/baker"
import { FOUND, LOOT, takenUp } from "@/src/sim/town/gives"
import { DAY } from "@/src/sim/town/hours"
import { lineOf, type HeardId, type LineId } from "@/src/sim/town/lines"
import { NIGHT } from "@/src/sim/town/numbers"
import type { LootId, TownMap } from "@/src/sim/town/place"
import { hasRoomFor, spotBeside } from "@/src/sim/town/searching"
import type { Bag, Freed, Night, NightNews, Town } from "@/src/sim/town/state"
import { nightMinute } from "@/src/sim/town/step"
import { TOWN } from "@/src/sim/town/theMap"
import {
  findRoom,
  isInStreet,
  roomAt,
  type Place,
  type World,
} from "@/src/sim/world"
import type { Point, Rect } from "@/src/shared/sim/places"
import type { Yard } from "@/src/sim/yard/state"
import { canHelp } from "@/src/sim/yard/waves"
import { YARD } from "@/src/sim/yard/numbers"
import { chance } from "@/src/sim/yard/chance"

/* What is to be shown over the street and over the inn it belongs to, worked out from the state. */

const isIn = ({ x, y }: Point, { width, height, ...from }: Rect) =>
  x >= from.x && x <= from.x + width && y >= from.y && y <= from.y + height

/** The building or the part of the town that something is in, by its id. */
export const placeNameOf = (
  { buildings, parts }: TownMap,
  at: Point,
): string | null =>
  [...buildings, ...parts].find(({ area }) => isIn(at, area))?.id ?? null

/* ---- In the street ---- */

/** What there is in one of the places of a cupboard, as far as it is known. */
export type There =
  | Readonly<{ what: LootId; fits: boolean }>
  | Readonly<{ what: null }>
  | Readonly<{ isCovered: true }>

export type Open = Readonly<{
  spot: string
  there: readonly There[]
  /** How far the next is uncovered, from 0 to 1. */
  share: number
  pack: readonly LootId[]
  used: number
  most: number
}>

export type StreetPrompt = "search" | "fetchBag" | "bagIsFull" | "free"

export type StreetHud = Readonly<{
  open: Open | null
  prompt: StreetPrompt | null
  /** What the player carries, while no window shows it. */
  pack: readonly LootId[]
  used: number
  most: number
  worth: number
  isDawnNear: boolean
  /** They stand in the door. Or somebody is left out there if they go in. */
  leaves: "in" | "without" | null
  /** What keys do is of use in the first moments of the first night. */
  isNew: boolean
  baker: Readonly<{ does: Freed["does"]; line: number }> | null
}>

const worthOf = (all: readonly LootId[]) =>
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
    spot,
    there: lies.map((what, i) =>
      i >= shown
        ? { isCovered: true }
        : what === null
          ? { what }
          : { what, fits: hasRoomFor(night, id, what) },
    ),
    share: next ? took / NIGHT.uncovers[FOUND[next].rarity] : 0,
    ...{ pack, used: takenUp(pack), most: night.places },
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
  if (canFree(night.baker, own)) return "free"
  const bag = bagBeside(night, own)
  if (bag !== null)
    return night.bags[bag].rounds ||
      night.bags[bag].what.some((each) => hasRoomFor(night, id, each))
      ? "fetchBag"
      : "bagIsFull"
  return spotBeside(map, night, own) ? "search" : null
}

/** For how long the baker says a thing, in steps, and how many of a hundred times they do. */
const SAYS = { steps: 70, share: 55 }

const bakerSays = (night: Night, step: number, lines: number) => {
  const { baker, seed } = night
  if (!baker) return null
  const slot = Math.floor(step / SAYS.steps)
  if (chance(seed, "baker says", slot, 100) >= SAYS.share) return null
  return {
    does: baker.does,
    line: chance(seed, "baker line", slot, lines),
  }
}

/** More lines than there are for anything: whoever shows it goes round by how many there are. */
const MANY = 12
/** For so long keys are told of, in steps. */
const NEW = 400

export const streetHudOf = (
  map: TownMap,
  yard: Yard,
  town: Town,
  /** The step, and what time it is then: see `nightMinute`. */
  { step, minute }: Readonly<{ step: number; minute: number }>,
  id: string,
): StreetHud => {
  const night = town.night!
  const pack = night.packs[id] ?? []
  const own = yard.fighters[id]
  const isInDoor = own && !own.down && isIn(own, map.home.door)
  return {
    open: openOf(night, id),
    prompt: promptOf(map, yard, night, id),
    ...{ pack, used: takenUp(pack), most: night.places, worth: worthOf(pack) },
    isDawnNear: minute >= DAY.warns,
    leaves: !isInDoor ? null : night.leaves > NIGHT.goesIn ? "without" : "in",
    isNew: town.nights <= 1 && step - night.began < NEW,
    baker: bakerSays(night, step, MANY),
  }
}

/* ---- At the inn ---- */

export type HomeHud = Readonly<{
  talk: Readonly<{
    who: string
    line: LineId
    page: number
    isLast: boolean
  }> | null
  /** What E does that has to do with the town. */
  prompt: Act | null
  slip: readonly Readonly<{ id: HeardId; isDone: boolean }>[]
  /** What was left out there, and where. */
  bags: readonly Readonly<{ isOwn: boolean; place: string | null }>[]
  stock: readonly (readonly [LootId, number])[]
  door: "closed" | "open"
  /** For how many seconds the others are still waited for, if somebody is at the door. */
  waits: number | null
  /** It is this player who waits for the other. */
  isWaiting: boolean
  isResting: boolean
  isInBed: boolean
  hasBread: boolean
  /** Who would like some bread. */
  wants: readonly string[]
  /** Who in the lobby has just seen what stands on the desk. */
  remarks: string | null
  news: NightNews | null
}>

const isDone = ({ patient, baker, had }: Town, id: HeardId): boolean => {
  if (id === "medicine") return patient.since !== undefined
  if (id === "baker") return baker !== undefined
  return had.includes("painting")
}

/** Who would like bread in the room that somebody is in, if there is any. */
const wantsIn = (
  world: World,
  { guests }: GameState,
  { bread, carries }: Town,
  at: Place,
): readonly string[] => {
  if (!bread || (bread.loaves === 0 && carries.length === 0)) return []
  const room = findRoom(world, at)
  const isHere = (id: string) => {
    const place = guests.find((guest) => guest.id === id)?.place
    return place !== undefined && findRoom(world, place) === room
  }
  return bread.wanted.flatMap(({ guest }) => (isHere(guest) ? [guest] : []))
}

/** How often somebody remarks on the trophy, and for how long, in steps: 40 and 5 seconds. */
const REMARKS = { every: 800, lasts: 100 }

const remarksIn = (world: World, state: GameState): string | null => {
  const { guests, step, town } = state
  if (!town || town.stock.trophy === 0) return null
  if (step % REMARKS.every >= REMARKS.lasts) return null
  const lobby = roomAt(world, world.desk)
  const here = guests.filter(({ place }) => findRoom(world, place) === lobby)
  const turn = Math.floor(step / REMARKS.every)
  return here.length > 0 ? here[turn % here.length].id : null
}

export const homeHudOf = (
  world: World,
  state: GameState,
  id: string,
  config: Config = TOWN_CONFIG,
  map: TownMap = TOWN,
): HomeHud | null => {
  const { town } = state
  const own = state.players.find((each) => each.id === id)
  if (!town || town.night || !own) return null
  const talk = town.talks[id]
  const minute = nightMinute(state, config)
  const isOpen = minute >= DAY.opens && minute < DAY.closes
  return {
    talk: talk
      ? { ...talk, isLast: talk.page + 1 >= lineOf(talk.line).pages }
      : null,
    prompt: actOf(world, state, own, config),
    slip: town.heard.map((id) => ({ id, isDone: isDone(town, id) })),
    bags: town.bags.map((bag: Bag) => ({
      isOwn: bag.owner === id,
      place: placeNameOf(map, bag),
    })),
    stock: LOOT.flatMap((each) => {
      const isOwn = isArm(each) && town.kept[id]?.arms.includes(each)
      const many = town.stock[each] + (isOwn ? 1 : 0)
      return many > 0 && each !== "trophy" ? [[each, many] as const] : []
    }),
    door: isOpen ? "open" : "closed",
    waits:
      town.waits === undefined || state.players.length < 2
        ? null
        : Math.ceil(
            Math.max(0, DAY.waits - (state.step - town.waits)) /
              config.stepsPerSecond,
          ),
    isWaiting: isInStreet(world, own.place),
    isResting: town.rests.includes(id),
    isInBed: own.inBed !== undefined,
    hasBread: town.carries.includes(id),
    wants: wantsIn(world, state, town, own.place),
    remarks: remarksIn(world, state),
    news: town.news ?? null,
  }
}

/** What was brought home, for it to be counted up piece by piece, the best at the end. */
export const newsOf = (
  { kind, brought, baker, at }: NightNews,
  bags: HomeHud["bags"],
) => ({
  ...{ kind, at, hasBaker: baker === true },
  pieces: brought
    .toSorted((one, other) => FOUND[one].worth - FOUND[other].worth)
    .map((what) => ({ what, ...FOUND[what] })),
  total: worthOf(brought),
  left: bags.filter(({ isOwn }) => isOwn),
})
