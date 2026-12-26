import { MINUTES_PER_DAY, stepsIn, timeOf } from "../clock"
import type { Config } from "../config"
import { STORY_LOOKS } from "../config/storyPeople"
import type { LineId } from "../dialogue"
import type { GameState, Guest } from "../state"
import { withChanged } from "../shared"
import { isTalkedTo } from "../standing"
import { walkToGoal } from "../strolling"
import { AS_GUEST } from "../visitor"
import { isStuck } from "../walking"
import { insideFrontDoor } from "../ways"
import { roomAt, type Place, type World } from "../world"
import type { CastId, CastMember, CueId, Stories } from "./memory"

/*
 * Those who are in the inn for a story and are no guests of it, by `cast` in the state: they
 * have no room, no key and no bill. They walk, are drawn and are heard as guests are, see
 * `withCast`, and each story moves its own. Whoever comes is gone again in the end, however
 * they are held up: nobody stays behind a door that won't open.
 */

type Has = Pick<GameState, "stories">

/** One of them, if they are there. */
export const castOf = ({ stories }: Has, who: CastId): CastMember | undefined =>
  stories?.cast?.find((each) => each.who === who)

const LOOKS: Readonly<Record<CastId, number>> = {
  ...{ bianca: STORY_LOOKS.bianca, helen: STORY_LOOKS.helen },
  gordon: STORY_LOOKS.gordon,
  ...{ ida: STORY_LOOKS.ida, crewe: STORY_LOOKS.crewe },
  dot: STORY_LOOKS.dot,
}

/** One of them as a guest, whose id is who they are. */
export const asGuest = (member: CastMember): Guest => {
  const { who, place, through, says, toTell, seat } = member
  return {
    ...{ ...AS_GUEST, id: who, room: null, look: LOOKS[who] },
    ...{ place, plan: "leave" },
    tired: { ...AS_GUEST.tired, isFalling: false },
    ...(through && { through }),
    ...(says && { says }),
    ...(toTell && { toTell }),
    ...(seat !== undefined && { seat, plan: "sit" }),
  }
}

const known = new WeakMap<GameState, GameState>()

/** A state with them among the guests, as they are drawn and heard. */
export const withCast = (state: GameState): GameState => {
  const { stories, guests } = state
  if (!stories?.cast || stories.cast.length === 0) return state
  const before = known.get(state)
  if (before) return before
  const missing = stories.cast.filter(
    ({ who }) => !guests.some(({ id }) => id === who),
  )
  const all =
    missing.length > 0
      ? { ...state, guests: [...guests, ...missing.map(asGuest)] }
      : state
  known.set(state, all)
  return all
}

const withStories = (state: GameState, change: Partial<Stories>): GameState =>
  state.stories ? { ...state, stories: { ...state.stories, ...change } } : state

/** The state with one of them as they are now, also if they have only just come. */
export const withMember = (state: GameState, member: CastMember): GameState => {
  const cast = state.stories?.cast ?? []
  const isThere = cast.some(({ who }) => who === member.who)
  return withStories(state, {
    cast: isThere
      ? cast.map((each) => (each.who === member.who ? member : each))
      : [...cast, member],
  })
}

/**
 * The state in which a player talks to one of them, who says what they have to from `since`. It
 * is the same if somebody else does.
 */
export const startCastTalk = <T extends Pick<GameState, "players" | "stories">>(
  state: T,
  playerId: string,
  who: string,
  since: number,
): T => {
  const line = state.stories?.cast?.find((each) => each.who === who)?.toTell
  const others = state.players.filter(({ id }) => id !== playerId)
  if (!line || isTalkedTo(others, who)) return state
  const talk = { guest: who, line, since }
  return {
    ...state,
    players: withChanged(state.players, playerId, (player) => ({
      ...player,
      talk,
    })),
  }
}

/** Whether somebody of a story who is no guest has this id. */
export const isInCast = ({ stories }: Has, id: string): boolean =>
  stories?.cast?.some(({ who }) => who === id) ?? false

/** The state with one of them gone. */
export const withoutMember = (state: GameState, who: CastId): GameState => {
  const { cast = [], ...stories } = state.stories ?? { beats: [] }
  const left = cast.filter((each) => each.who !== who)
  return {
    ...state,
    stories: { ...stories, ...(left.length > 0 && { cast: left }) },
  }
}

/** The state with one of them at the end of the street, on their way in. */
export const enter = (
  world: World,
  state: GameState,
  who: CastId,
): GameState =>
  world.wayOut
    ? withMember(state, {
        ...{ who, place: world.wayOut, does: "comes", since: state.step },
      })
    : state

/** The state with one of them at something else from now on, and what they say as they begin. */
export const doing = (
  state: GameState,
  { who, place, through }: CastMember,
  does: CastMember["does"],
  line?: LineId,
): GameState => {
  return withMember(state, {
    ...{ who, place, does, since: state.step },
    ...(through && { through }),
    ...(line && { says: { line, since: state.step } }),
  })
}

/** One of them who says something. */
export const saying = (
  state: GameState,
  member: CastMember,
  line: LineId,
): GameState =>
  withMember(state, { ...member, says: { line, since: state.step } })

/** One of them a step further to a place, and whether they are there. */
export const walkMember = (
  world: World,
  state: GameState,
  member: CastMember,
  goal: Place,
  config: Config,
): Readonly<{ state: GameState; isThere: boolean }> => {
  const { through: _, ...rest } = member
  void _
  const walked = walkToGoal(world, withCast(state), member, goal, config)
  const { place, through, doors } = walked
  return {
    state: withMember(
      { ...state, doors },
      { ...rest, place, ...(through && { through }) },
    ),
    isThere: !through && place.x === goal.x && place.y === goal.y,
  }
}

/** Whether one of them has been at what they do for longer than so many minutes. */
export const isLate = (
  { step }: GameState,
  { since }: CastMember,
  minutes: number,
  config: Config,
): boolean => step >= since + stepsIn(minutes, config)

/** One of them on their way out, or gone: also if they can't get there. */
export const walkOut = (
  world: World,
  state: GameState,
  member: CastMember,
  config: Config,
): GameState => {
  if (!world.wayOut || isLate(state, member, config.stories.latest, config))
    return withoutMember(state, member.who)
  const walked = walkMember(world, state, member, world.wayOut, config)
  return walked.isThere ? withoutMember(walked.state, member.who) : walked.state
}

/** Where somebody stands who comes to the desk to ask, beside whoever waits there. */
export const asksAt = (world: World, config: Config): Place => {
  const inside = insideFrontDoor(world) ?? world.desk
  return besideOf(world, world.desk, config) ?? inside
}

/** A tile beside a place, in the same room, where somebody can stand. */
export const besideOf = (
  world: World,
  place: Place,
  config: Config,
): Place | undefined => {
  const here = roomAt(world, place)
  const { unitsPerTile: tile } = config
  const [x, y] = [place.x, place.y]
  const around = [
    { x: x - tile, y },
    { x: x + tile, y },
    { x, y: y + tile },
    { x, y: y - tile },
  ]
  return around.find(
    (spot) =>
      isInside(world, here, spot) && !isStuck(spot, world.rooms[here], config),
  )
}

const isInside = (world: World, room: string, { x, y }: Place) => {
  const { x: left, y: top, width, height } = world.rooms[room]
  return x > left && x < left + width && y > top && y < top + height
}

/** The state with something to come, at so many minutes after midnight of a day. */
export const withCue = (
  state: GameState,
  cue: CueId,
  day: number,
  minutes: number,
): GameState =>
  withStories(state, {
    cues: [
      ...(state.stories?.cues ?? []).filter((each) => each.cue !== cue),
      { cue, at: day * MINUTES_PER_DAY + Math.ceil(minutes) },
    ],
  })

/** When something is to come, if it is, in minutes. */
export const cueAt = ({ stories }: Has, cue: CueId): number | undefined =>
  stories?.cues?.find((each) => each.cue === cue)?.at

/** The state without what was to come. */
export const withoutCue = (state: GameState, cue: CueId): GameState => {
  const { cues = [], ...stories } = state.stories ?? { beats: [] }
  const left = cues.filter((each) => each.cue !== cue)
  return {
    ...state,
    stories: { ...stories, ...(left.length > 0 && { cues: left }) },
  }
}

/** Whether something is to come now. */
export const isDue = (state: GameState, cue: CueId, config: Config): boolean =>
  (cueAt(state, cue) ?? Infinity) <= timeOf(state, config)
