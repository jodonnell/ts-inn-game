import { gapFor, whatIn } from "@/src/outside/town/sim/packing"
import { placesIn } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"
import { minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { FetchedThing } from "@/src/outside/town/sim/storyThings"
import type { StoryLineId } from "@/src/outside/town/sim/storyLines"
import { gained } from "../events/now"
import { isOut } from "../people"
import { isAnywhere } from "../projects"
import { roomOf } from "../residents"
import type { Town, WholeState } from "../state"
import { packAtHome, takenOut } from "../storeroom"
import { stepOf, STORIES, STORY, STORY_IDS } from "./residents"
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

/** The town without any of these at the inn. */
const without = (town: Town, what: LootId): Town => {
  const left = takenOut(town, what)
  if (left) return without(left, what)
  const has = Object.entries(town.packs)
  if (!has.some(([, pack]) => whatIn(pack).includes(what))) return town
  const packs = has.map(([id, pack]) => [
    id,
    pack.filter((each) => each.what !== what),
  ])
  return { ...town, packs: Object.fromEntries(packs) as Town["packs"] }
}

/** With one of these for a player: in their backpack, or else where the inn has such things. */
const handedTo = (town: Town, playerId: string, what: LootId): Town => {
  const pack = packAtHome(town, playerId)
  const gap = gapFor(pack, placesIn(town.owns), what)
  if (!gap) return gained(town, what)
  return { ...town, packs: { ...town.packs, [playerId]: [...pack, gap] } }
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
  const isLost =
    is.does === "carry" && does === "waits" && ago > 0 && !isAround(town, what)
  return isLost ? gained(town, what) : town
}

/** Whether somebody is ill on a day, or will be. */
const isOfFever = ({ town, troubles }: WholeState, day: number): boolean => {
  const { events, fevered } = town!
  return (
    fevered === day ||
    (events?.fever !== undefined && !events.fever.isUp) ||
    troubles.due.some(({ id }) => id === "fever")
  )
}

/** Who has something to begin with on a day, whoever has waited longest first. */
const readyOn = ({ residents }: Stories, day: number): StoryId | undefined => {
  const ready = STORY_IDS.filter((id) => {
    const { step, does, since } = residents[id] ?? {}
    return (
      does === "rests" &&
      stepOf(id, step!) !== undefined &&
      day - since! >= STORY.apart
    )
  })
  return ready.toSorted(
    (one, other) => residents[one]!.since - residents[other]!.since,
  )[0]
}

/** The town after a step of all that its people want. */
export const stepStories = (state: WholeState, config: Config): Town => {
  const day = todayOf(state, config)
  const isAnyOut = state.players.some(({ id }) => isOut(state, id))
  let town = state.town!
  for (const id of STORY_IDS) {
    const telling = town.stories?.residents[id]
    if (telling) {
      if (!isAnyOut || telling.does === "left")
        town = goingOn(town, id, telling, day)
    } else if (roomOf(state, STORIES[id].who) !== undefined)
      town = withTelling(town, id, { step: 0, does: "rests", since: day })
  }
  const { stories } = town
  if (!stories || stories.last === day) return town
  if (minutesIntoDay(timeOf(state, config), config) < STORY.from) return town
  if (isOfFever(state, day)) return town
  const next = readyOn(stories, day)
  if (!next) return town
  const { step } = stories.residents[next]!
  return withStories(
    withTelling(town, next, { step, does: "asks", since: day }),
    { last: day },
  )
}

/** The town once a player has heard this to its end. */
export const storyHeard = (
  state: WholeState,
  line: string,
  playerId: string,
  config: Config,
): Town => {
  const town = state.town!
  const day = todayOf(state, config)
  for (const id of STORY_IDS) {
    const { step, does } = town.stories?.residents[id] ?? {}
    const is = step === undefined ? undefined : stepOf(id, step)
    if (step === undefined || !is) continue
    if (does === "asks" && line === is.asks) {
      const told = withTelling(town, id, { step, does: "waits", since: day })
      return is.does === "carry" ? handedTo(told, playerId, is.what) : told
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
