import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Config } from "@/src/sim/config"
import type { Player } from "@/src/sim/state"
import { findRoom, type World } from "@/src/sim/world"
import { isOut } from "../people"
import type { WholeState } from "../state"
import { canClean } from "./filter"
import { eventLineOf, type EventLineId } from "./lines"
import { NEW_EVENTS } from "./list"
import { withEvents } from "./now"
import { HEARS } from "./numbers"
import type { EventTalk } from "./state"
import type { Talker } from "./townEvent"

/* What E does that has to do with an event of a town: see acts.ts in the folder above. */

export type EventAct =
  | Readonly<{ does: "talk"; who: string; line: EventLineId; isNews: boolean }>
  /** The next part of what they hear, or what they agree to after the last. */
  | Readonly<{ does: "goOn"; line: EventLineId; isLast: boolean; isNews: true }>
  | Readonly<{ does: "pickUp"; isNews: true }>
  /** For as long as E is held: see filter.ts. */
  | Readonly<{ does: "clean"; isNews: true }>

const pickedUp = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): WholeState | null => {
  for (const event of NEW_EVENTS) {
    const next = event.pickedUp?.(world, state, player, config)
    if (next) return next
  }
  return null
}

/** Whoever has something to say, as near as this to a player, in tiles, the nearest first. */
const talkersBy = (
  world: World,
  state: WholeState,
  { place, id }: Pick<Player, "place" | "id">,
  tiles: number,
  config: Config,
): readonly Talker[] =>
  NEW_EVENTS.flatMap(({ talkers }) => talkers?.(world, state, config, id) ?? [])
    .filter(
      (each) =>
        farBetween(each.place, place) <= tiles * config.unitsPerTile &&
        findRoom(world, each.place) === findRoom(world, place),
    )
    .toSorted(
      (one, other) =>
        farBetween(one.place, place) - farBetween(other.place, place),
    )

export const eventActOf = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): EventAct | null => {
  const events = state.town?.events
  if (!events) return null
  const talk = events.talks?.[player.id]
  if (talk) {
    const { line, page } = talk
    const isLast = page + 1 >= eventLineOf(line).pages
    return { does: "goOn", line, isLast, isNews: true }
  }
  if (pickedUp(world, state, player, config))
    return { does: "pickUp", isNews: true }
  if (canClean(world, state, player, config))
    return { does: "clean", isNews: true }
  const near = talkersBy(world, state, player, HEARS.from, config)
  const first = near.find(({ isNews }) => isNews) ?? near[0]
  if (!first) return null
  const { who, line, isNews } = first
  return { ...{ does: "talk", who, line }, isNews }
}

/** The state with what a player is told now, or nothing any more. */
const withTalk = (
  state: WholeState,
  playerId: string,
  talk: EventTalk | null,
): WholeState => {
  const all = Object.entries(state.town?.events?.talks ?? {})
  const others = all.filter(([id]) => id !== playerId)
  const talks = [...others, ...(talk ? [[playerId, talk] as const] : [])]
  return withEvents(state, {
    talks: talks.length > 0 ? Object.fromEntries(talks) : undefined,
  })
}

export const doEventAct = (
  world: World,
  state: WholeState,
  playerId: string,
  act: EventAct,
  config: Config,
): WholeState => {
  // What is held is seen to in each step.
  if (act.does === "clean") return state
  if (act.does === "talk") {
    const { who, line } = act
    return withTalk(state, playerId, { who, line, page: 0 })
  }
  if (act.does === "pickUp") {
    const player = state.players.find(({ id }) => id === playerId)
    return (player && pickedUp(world, state, player, config)) ?? state
  }
  const talk = state.town?.events?.talks?.[playerId]
  if (!talk) return state
  if (!act.isLast)
    return withTalk(state, playerId, { ...talk, page: talk.page + 1 })
  return NEW_EVENTS.reduce(
    (now, { heardOut }) =>
      heardOut?.(world, now, talk, playerId, config) ?? now,
    withTalk(state, playerId, null),
  )
}

/** The talks that go on: not with who has nothing like that to say any more, or has been left. */
export const eventTalksOn = (
  world: World,
  state: WholeState,
  config: Config,
): WholeState => {
  const all = Object.entries(state.town?.events?.talks ?? {})
  const isOn = ([id, { who, line }]: (typeof all)[number]) => {
    const player = state.players.find((each) => each.id === id)
    return (
      player !== undefined &&
      !player.away &&
      talkersBy(world, state, player, HEARS.until, config).some(
        (each) => each.who === who && each.line === line,
      )
    )
  }
  const over = all.filter((each) => !isOn(each))
  // Whoever has lost the link has given no answer.
  const isLost = (id: string) =>
    !isOut(state, id) &&
    state.players.some((each) => each.id === id && each.away)
  return over.reduce((now, [id, talk]) => {
    const left = withTalk(now, id, null)
    if (isLost(id)) return left
    return NEW_EVENTS.reduce(
      (each, { walkedOff }) => walkedOff?.(world, each, talk, config) ?? each,
      left,
    )
  }, state)
}
