import { putAway } from "@/src/outside/town/sim/chest"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { gapFor, packOf, whatIn } from "@/src/outside/town/sim/packing"
import { placesIn } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"
import { minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { FetchedThing } from "@/src/outside/town/sim/storyThings"
import type { StoryLineId } from "@/src/outside/town/sim/storyLines"
import type { World } from "@/src/sim/world"
import { isOut } from "../people"
import { isAnywhere } from "../projects"
import { roomOf } from "../residents"
import type { Town, WholeState } from "../state"
import { packAtHome, takenOut } from "../storeroom"
import { stepOf, STORIES, STORY, STORY_IDS } from "./residents"
import { REGULAR, REGULAR_IDS } from "./regulars"
import {
  canCome,
  comesFrom,
  comingBack,
  regularHeard,
  stepVisits,
} from "./visits"
import type { KeepsakeId, Stories, StoryId, Telling } from "./state"

/*
 * How the stories go on. Something of one begins a day at most, over all of them, and nothing on
 * the day of a fever. Whoever has waited longest is next: nothing is drawn.
 */

export const NO_STORIES: Stories = { residents: {}, made: [] }

const withStories = (town: Town, more: Partial<Stories>): Town => ({
  ...town,
  stories: { ...NO_STORIES, ...town.stories, ...more },
})

const withTelling = (town: Town, id: StoryId, telling: Telling): Town =>
  withStories(town, {
    residents: { ...town.stories?.residents, [id]: telling },
  })

/** The town with one of them over a step, and with what came of it, if somebody did it. */
const overIt = (
  town: Town,
  id: StoryId,
  day: number,
  leaves?: KeepsakeId,
): Town => {
  const { residents, made } = town.stories!
  const step = residents[id]!.step + 1
  const next = withTelling(town, id, { step, does: "rests", since: day })
  return leaves ? withStories(next, { made: [...made, leaves] }) : next
}

/** Whether there is one of these at the inn, in a backpack, or in a bag out there. */
const isAround = (town: Town, what: LootId): boolean =>
  isAnywhere(town, what) || town.bags.some((bag) => bag.what.includes(what))

/** The town without any of these at the inn, or in a bag out there. */
const without = (was: Town, what: LootId): Town => {
  const left = takenOut(was, what)
  if (left) return without(left, what)
  const bags = was.bags.flatMap((bag) => {
    if (!bag.what.includes(what)) return [bag]
    const rest = bag.what.filter((each) => each !== what)
    return rest.length > 0 || bag.rounds ? [{ ...bag, what: rest }] : []
  })
  const town = { ...was, bags }
  const has = Object.entries(town.packs)
  if (!has.some(([, pack]) => whatIn(pack).includes(what))) return town
  const packs = has.map(([id, pack]) => [
    id,
    pack.filter((each) => each.what !== what),
  ])
  return { ...town, packs: Object.fromEntries(packs) as Town["packs"] }
}

/** With what one of them wants taken somewhere in the chest, or still with them if that is full. */
const inChest = (
  town: Town,
  id: StoryId,
  { step, does, since }: Telling,
  what: LootId,
): Town => {
  const { chest, pack } = putAway(town.chest, packOf([what]), () => true)
  const keeps = pack.length > 0 && ({ keeps: true } as const)
  return { ...withTelling(town, id, { step, does, since, ...keeps }), chest }
}

/** With it for a player: in their backpack, or else in the chest. */
const handedTo = (
  town: Town,
  playerId: string,
  id: StoryId,
  what: LootId,
): Town => {
  const pack = packAtHome(town, playerId)
  const gap = gapFor(pack, placesIn(town.owns), what)
  return gap
    ? { ...town, packs: { ...town.packs, [playerId]: [...pack, gap] } }
    : inChest(town, id, town.stories!.residents[id]!, what)
}

/** One of them on a day, while nobody is out who could just be at it. */
const goingOn = (
  town: Town,
  id: StoryId,
  telling: Telling,
  day: number,
): Town => {
  const { step, does, since } = telling
  const is = stepOf(id, step)
  if (!is) return town
  const { what } = is
  const ago = day - since
  if (does === "left")
    return is.does === "carry" && ago >= is.answers
      ? withTelling(town, id, { step, does: "answers", since: day })
      : town
  if (does === "late") return ago >= STORY.waits ? overIt(town, id, day) : town
  if (does !== "asks" && does !== "waits") return town
  // What was brought is on its way to them.
  const isLate =
    ago >= STORY.waits && !(is.does === "fetch" && isAround(town, what))
  if (isLate)
    return withTelling(is.does === "carry" ? without(town, what) : town, id, {
      ...{ step, does: "late", since: day },
    })
  if (is.does !== "carry" || does !== "waits") return town
  if (telling.keeps && !gapFor(town.chest, CHEST, what)) return town
  const isLost = ago > 0 && !isAround(town, what)
  return telling.keeps || isLost ? inChest(town, id, telling, what) : town
}

/** Whether somebody is ill on a day, or will be: it may have come and found nobody. */
const isOfFever = (state: WholeState, day: number, config: Config): boolean => {
  const { town, troubles } = state
  const { events, fevered } = town!
  const now = timeOf(state, config)
  return (
    fevered === day ||
    (events?.fever !== undefined && !events.fever.isUp) ||
    troubles.due.some(({ id, at }) => id === "fever" && at > now)
  )
}

/** Something that could begin on a day: from when on it could, and how it does. */
type Ready = Readonly<{
  from: number
  /** Whether it can begin right now. */
  isPossible: () => boolean
  begin: (state: WholeState) => WholeState
}>

/** All that could begin on a day, whatever has waited longest first. */
const readyOn = (
  world: World,
  state: WholeState,
  day: number,
  config: Config,
): readonly Ready[] => {
  const { residents } = state.town!.stories ?? NO_STORIES
  const wishes = STORY_IDS.flatMap((id): Ready[] => {
    const { step, does, since } = residents[id] ?? {}
    if (does !== "rests" || !stepOf(id, step!)) return []
    const begin = (now: WholeState): WholeState => ({
      ...now,
      town: withTelling(now.town!, id, {
        step: step!,
        does: "asks",
        since: day,
      }),
    })
    return [{ from: since! + STORY.apart, isPossible: () => true, begin }]
  })
  const visits = REGULAR_IDS.flatMap((id): Ready[] => {
    const from = comesFrom(state, id)
    if (from === null) return []
    const isPossible = () => canCome(world, state, config)
    const begin = (now: WholeState) => comingBack(world, now, id, config)
    return [{ from, isPossible, begin }]
  })
  return [...wishes, ...visits]
    .filter(({ from }) => from <= day)
    .toSorted((one, other) => one.from - other.from)
}

/** The town after a step of what those want who live here. */
const stepWishes = (state: WholeState, day: number): Town => {
  const isAnyOut = state.players.some(({ id }) => isOut(state, id))
  let town = state.town!
  for (const id of STORY_IDS) {
    const telling = town.stories?.residents[id]
    if (telling) {
      if (!isAnyOut || telling.does === "left" || telling.keeps)
        town = goingOn(town, id, telling, day)
    } else if (roomOf(state, STORIES[id].who) !== undefined)
      town = withTelling(town, id, { step: 0, does: "rests", since: day })
  }
  return town
}

/** The state after a step of all stories. */
export const stepStories = (
  world: World,
  was: WholeState,
  config: Config,
): WholeState => {
  const day = todayOf(was, config)
  const town = stepWishes(was, day)
  const wished = town === was.town ? was : { ...was, town }
  const state = stepVisits(world, wished, config)
  const minute = minutesIntoDay(timeOf(state, config), config)
  if (state.town!.stories?.last === day || minute < STORY.from) return state
  if (isOfFever(state, day, config)) return state
  const ready = readyOn(world, state, day, config)
  // A guest may still find a room later on the day that is theirs.
  const inTurn = minute < REGULAR.turnUntil ? ready.slice(0, 1) : ready
  const next = inTurn.find(({ isPossible }) => isPossible())
  if (!next) return state
  const begun = next.begin(state)
  return { ...begun, town: withStories(begun.town!, { last: day }) }
}

/** The town once a player has heard this to its end. */
export const storyHeard = (
  state: WholeState,
  line: string,
  playerId: string,
  config: Config,
): Town => {
  const town = regularHeard(state.town!, line)
  const day = todayOf(state, config)
  for (const id of STORY_IDS) {
    const { step, does } = town.stories?.residents[id] ?? {}
    const is = step === undefined ? undefined : stepOf(id, step)
    if (step === undefined || !is) continue
    if (does === "asks" && line === is.asks) {
      const told = withTelling(town, id, { step, does: "waits", since: day })
      return is.does === "carry" ? handedTo(told, playerId, id, is.what) : told
    }
    if (does === "answers" && line === is.gets)
      return overIt(town, id, day, is.leaves)
    if (does === "late" && line === is.late) return overIt(town, id, day)
  }
  return town
}

/** The town once one of them has been given what they wanted. */
export const storyGiven = (
  town: Town,
  id: StoryId,
  day: number,
): Readonly<{ town: Town; line: StoryLineId }> => {
  const { gets, leaves } = stepOf(id, town.stories!.residents[id]!.step)!
  return { town: overIt(town, id, day, leaves), line: gets }
}

/** What one of them says now, and whether it is news, or null if it is as ever. */
export const storyLineOf = (
  town: Town,
  id: StoryId,
): Readonly<{ line: StoryLineId; isNews: boolean }> | null => {
  const { step, does } = town.stories?.residents[id] ?? {}
  const is = step === undefined ? undefined : stepOf(id, step)
  switch (is && does) {
    case "asks":
      return { line: is!.asks, isNews: true }
    case "answers":
      return { line: is!.gets, isNews: true }
    case "late":
      return { line: is!.late, isNews: true }
    case "waits":
      return { line: is!.waits, isNews: false }
    case "left":
      return is!.does === "carry" && is!.between
        ? { line: is!.between, isNews: false }
        : null
    default:
      return null
  }
}

/** What one of them waits for that is brought to them, if anything. */
export const wantedBy = (town: Town, id: StoryId): FetchedThing | null => {
  const { step, does } = town.stories?.residents[id] ?? {}
  const is = does === "waits" ? stepOf(id, step!) : undefined
  return is?.does === "fetch" ? is.what : null
}
