import { dinnerHudOf, type DinnerHud } from "./stoveHud"
import type { Blue } from "@/src/outside/combat/sim/yard/state"
import { blueWith } from "@/src/outside/town/sim/gives"
import { RESCUED, type RescuedId } from "@/src/outside/town/sim/place"
import { servesNow } from "@/src/game/sim/residents"
import type { NightNews, Town, WholeState } from "@/src/game/sim/state"
import type { Config } from "@/src/sim/config"
import { AIR, airIs, airOf, badAirOf, isScrubbing } from "@/src/game/sim/air"
import { actOf, type Act } from "@/src/game/sim/acts"
import { isArm } from "@/src/outside/town/sim/arming"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { FOUND, LOOT } from "@/src/outside/town/sim/gives"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { DAY } from "@/src/outside/town/sim/hours"
import { lineOf, type HeardId, type LineId } from "@/src/outside/town/sim/lines"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Bag } from "@/src/outside/town/sim/state"
import { batteryOf, hasStep } from "@/src/game/sim/scrubber"
import { surgeNow } from "@/src/game/sim/surge"
import { isPowerOut } from "@/src/sim/power"
import { isOut } from "@/src/game/sim/people"
import { isResident } from "@/src/game/sim/residents"
import { hasToUnpack, innHas, storeOf } from "@/src/game/sim/storeroom"
import { hasNoFood, isDry } from "@/src/game/sim/supplies"
import { daysLeft } from "@/src/game/sim/generator"
import { nightMinute } from "@/src/game/sim/stepTown"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { worldOf } from "@/src/sim/wings"
import { findRoom, roomAt, type Place, type World } from "@/src/sim/world"
import {
  openChestOf,
  placeNameOf,
  worthOf,
  type Open,
} from "@/src/outside/town/ui/townHud"
import { benchOf, type BenchHud } from "./benchHud"
import { breakfastHudOf, type BreakfastHud } from "./breakfastHud"
import { regularOfGuest } from "@/src/game/sim/stories/regulars"
import type { RegularId } from "@/src/game/sim/stories/state"
import { wantingOf, wishesOf, type WishShown } from "./storiesHud"
import { tipsOf, type TipShown } from "./tipsHud"
import { favorHudOf, type FavorHud } from "./favorHud"

/* What is to be shown over the inn that has to do with the town, worked out from the state. */

export type HomeHud = Readonly<{
  talk: Readonly<{
    who: string
    line: LineId
    page: number
    isLast: boolean
    /** Which of those who come back it is, if any. */
    known?: RegularId
  }> | null
  /** The chest, if they have it open. */
  chest: Open | null
  /** What somebody makes for them, if they have that open. */
  bench: BenchHud | null
  /** What E does that has to do with the town. */
  prompt: Act | null
  slip: readonly Readonly<{ id: HeardId; isDone: boolean }>[]
  /** What was left out there, and where. */
  bags: readonly Readonly<{ isOwn: boolean; place: string | null }>[]
  stock: readonly (readonly [LootId, number])[]
  /** For how many whole days the generator has fuel, or that the lights are out for want of it. */
  fuel: Readonly<{ isOut: boolean; days: number }>
  /** What is told of the air, once it isn't good. */
  air: "clears" | "airs" | "bad" | "worst" | "clogged" | null
  /** A surge comes, or is there, in which the generator burns more, or doesn't as the scrubber is sealed. */
  surge: "warns" | "on" | "sealed" | null
  /** How pale the picture is at its edges for it, from 0 to 1. */
  pale: number
  /** There is no water, which guests mind. */
  isDry: boolean
  /** Nor any food. */
  hasNoFood: boolean
  door: "closed" | "open"
  isResting: boolean
  isInBed: boolean
  /** They have the shop open, which the slip would lie over. */
  isReading: boolean
  hasBread: boolean
  /** Who would like some bread. */
  wants: readonly string[]
  /** Their hearts, for who has blue ones, */
  hearts: Readonly<{ left: number; blue: Blue }> | null
  /** and who in the same room sees that one is broken, and mends them. */
  seesBroken: RescuedId | null
  /** Who in the lobby has just seen what stands on the desk. */
  remarks: string | null
  /** The friend, if they are out: how much of their time is left, and whether they are down. */
  friend: Readonly<{ seconds: number; isDown: boolean }> | null
  news: NightNews | null
  breakfast: BreakfastHud
  /** What there is for dinner, and what is said of it. */
  dinner: DinnerHud
  favor: FavorHud
  /** Where something lies, by guests who had nothing else for a room. */
  tips: readonly TipShown[]
  /** What those want who live here: see stories/ in src/game/sim. */
  wishes: readonly WishShown[]
  /** The guests who come back who are there, and still wait for what they want. */
  wanting: readonly RegularId[]
  /** They are told that what they carry goes out again if they don't put it away. */
  isToUnpack: boolean
  /** They haven't seen yet what there is in the supply closet. */
  isToLook: boolean
  /** The town that all of it is about, if it isn't the usual one. */
  map?: MapId
}>

const isDone = ({ residents, had }: Town, id: HeardId): boolean => {
  if (isResident(id)) return residents[id] !== undefined
  // What lies in it is there only for as long as nobody has brought any: see drawn.ts.
  if (id === "fridge") return had.includes("food")
  return had.includes("painting")
}

/** Who would like bread in the room that somebody is in, if there is any. */
const wantsIn = (
  world: World,
  { guests }: WholeState,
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

const heartsOf = (
  world: World,
  state: WholeState,
  { people, owns, residents }: Town,
  id: string,
  config: Config,
): Pick<HomeHud, "hearts" | "seesBroken"> => {
  const { hearts: left, blue } = people[id]
  if (blue === undefined) return { hearts: null, seesBroken: null }
  const most = blueWith(owns)
  const at = state.players.find((each) => each.id === id)!.place
  const sees = RESCUED.find(
    (who) =>
      residents[who] &&
      findRoom(world, residents[who].place) === findRoom(world, at) &&
      servesNow(state, who, config),
  )
  return {
    hearts: { left, blue: { left: blue, most } },
    seesBroken: (blue < most && sees) || null,
  }
}

/** How often somebody remarks on the trophy, and for how long, in steps: 40 and 5 seconds. */
const REMARKS = { every: 800, lasts: 100 }

const remarksIn = (world: World, state: WholeState): string | null => {
  const { guests, step, town } = state
  if (!town || town.stock.trophy === 0) return null
  if (step % REMARKS.every >= REMARKS.lasts) return null
  const lobby = roomAt(world, world.desk)
  const here = guests.filter(({ place }) => findRoom(world, place) === lobby)
  const turn = Math.floor(step / REMARKS.every)
  return here.length > 0 ? here[turn % here.length].id : null
}

const friendIn = (
  { yard, town }: WholeState,
  id: string,
): HomeHud["friend"] => {
  const night = town?.night
  const [friend] = Object.entries(yard?.fighters ?? {}).filter(
    ([each]) => each !== id,
  )
  if (!night || !friend) return null
  return {
    seconds: Math.ceil(outdoorsLeft(night, friend[0]) / STEPS_PER_SECOND),
    isDown: friend[1].down !== undefined,
  }
}

const airTold = (state: WholeState): HomeHud["air"] => {
  if (airIs(state) === "good") return null
  if (isScrubbing(state)) return "clears"
  // There was none left, and it gets better whatever they do: see noAir.ts in sim.
  if (state.town?.airing !== undefined) return "airs"
  // There is power, or its battery has some left, so it is the filter: see events/filter.ts in sim.
  if (!isPowerOut(state) || batteryOf(state) > 0) return "clogged"
  return badAirOf(state).badAir === 3 ? "worst" : "bad"
}

export const homeHudOf = (
  inn: World,
  state: WholeState,
  id: string,
  config: Config = TOWN_CONFIG,
): HomeHud | null => {
  const { town } = state
  const own = state.players.find((each) => each.id === id)
  if (!town || !own || isOut(state, id)) return null
  const world = worldOf(inn, state)
  const talk = town.talks[id]
  const known = talk && regularOfGuest(state, talk.who)
  const look = town.looks?.[id]
  const minute = nightMinute(state, config)
  const { is } = surgeNow(state)
  const isOpen = minute >= DAY.opens && minute < DAY.closes
  return {
    ...(town.map && { map: town.map }),
    talk: talk
      ? {
          ...{ ...talk, ...(known && { known }) },
          isLast: talk.page + 1 >= lineOf(talk.line).pages,
        }
      : null,
    chest:
      look && !look.maker && !look.stove
        ? openChestOf(storeOf(town, [id]), id, look.buyer !== undefined)
        : null,
    bench: benchOf(world, state, id, config),
    dinner: dinnerHudOf(world, state, id, config),
    prompt: actOf(world, state, own, config),
    slip: town.heard.map((id) => ({ id, isDone: isDone(town, id) })),
    bags: town.bags.map((bag: Bag) => ({
      isOwn: bag.owner === id,
      place: placeNameOf(mapOf(town.map), bag),
    })),
    stock: LOOT.flatMap((each) => {
      const isOwn = isArm(each) && town.people[id]?.arms.includes(each)
      const many = innHas(town, each) + (isOwn ? 1 : 0)
      return many > 0 && each !== "trophy" ? [[each, many] as const] : []
    }),
    fuel: { isOut: town.tank === 0, days: Math.floor(daysLeft(state)) },
    air: airTold(state),
    surge: is === "none" ? null : hasStep(state, "seal") ? "sealed" : is,
    pale: Math.max(0, Math.round(20 * (1 - airOf(state) / AIR.badBelow)) / 20),
    isDry: isDry(state, config),
    hasNoFood: hasNoFood(state, config),
    door: isOpen ? "open" : "closed",
    isResting: town.rests.includes(id),
    isInBed: own.inBed !== undefined,
    isReading: own.page !== undefined,
    hasBread: town.carries.includes(id),
    wants: wantsIn(world, state, town, own.place),
    ...heartsOf(world, state, town, id, config),
    remarks: remarksIn(world, state),
    friend: friendIn(state, id),
    news: town.news?.[id] ?? null,
    breakfast: breakfastHudOf(world, state, id, config),
    favor: favorHudOf(world, state, id, config),
    tips: tipsOf(town),
    wishes: wishesOf(town),
    wanting: wantingOf(town),
    isToUnpack: town.unpacks?.[id] === "now" && hasToUnpack(town, id),
    isToLook: town.unseen === true,
  }
}

/** What was brought home, for it to be counted up piece by piece, the best at the end. */
export const newsOf = (
  { kind, brought, rescued, at }: NightNews,
  bags: HomeHud["bags"],
) => ({
  ...{ kind, at, rescued },
  pieces: brought
    .toSorted((one, other) => FOUND[one].worth - FOUND[other].worth)
    .map((what) => ({ what, ...FOUND[what] })),
  total: worthOf(brought),
  left: bags.filter(({ isOwn }) => isOwn),
})
