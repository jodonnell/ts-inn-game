import type { Config } from "../config"
import type { LineId } from "../dialogue"
import { SALLY } from "../housework"
import { withChanged } from "../shared"
import { isSaidBy } from "../speech"
import { isTalkedTo } from "../standing"
import type { GameState, Guest } from "../state"
import { AS_GUEST } from "../visitor"
import { roomAt, type World } from "../world"
import type { StoryLineId } from "./lines"
import { STAFF_IDS, type StaffId } from "./memory"
import { haveWords } from "./quarrels"

/*
 * What Sally and Lyle have to tell players, and are answered. Whoever has something calls a
 * player who is by, goes on with their work, and can be talked to as a guest can. They stand still
 * for as long as that takes.
 */

type Has = Pick<GameState, "stories" | "maid" | "handyman">

const hereOf = ({ maid, handyman }: Omit<Has, "stories">, who: StaffId) =>
  who === SALLY ? maid.here : handyman?.here

/** Whether an id is that of one of them. */
export const isStaff = (id: string): id is StaffId =>
  STAFF_IDS.some((who) => who === id)

/** Whether somebody of this id works there now. */
export const isStaffThere = (state: Has, id: string): boolean =>
  isStaff(id) && hereOf(state, id) !== undefined

/** The state with something that one of them has to tell. */
export const withTelling = <T extends Pick<GameState, "stories">>(
  state: T,
  who: StaffId,
  line: StoryLineId,
): T => ({
  ...state,
  stories: {
    ...(state.stories ?? { beats: [] }),
    tells: { ...state.stories?.tells, [who]: line },
  },
})

/** And without, for one of them or for both. */
export const withoutTelling = (state: GameState, who?: StaffId): GameState => {
  if (!state.stories?.tells || (who && !state.stories.tells[who])) return state
  const { tells, ...stories } = state.stories
  const left = Object.fromEntries(
    Object.entries(tells).filter(([id]) => who !== undefined && id !== who),
  )
  return {
    ...state,
    stories: {
      ...stories,
      ...(Object.keys(left).length > 0 && { tells: left }),
    },
  }
}

/** A state with those among the guests who are talked to, or have something to tell. */
export const withStaff = <
  T extends Has & Pick<GameState, "guests" | "players">,
>(
  state: T,
): T => {
  const all = STAFF_IDS.flatMap((who): Guest[] => {
    const here = hereOf(state, who)
    const toTell = state.stories?.tells?.[who]
    if (!here || (!toTell && !isTalkedTo(state.players, who))) return []
    const { place, through } = here
    return [
      {
        ...{ ...AS_GUEST, id: who, room: null, place, plan: "leave" },
        ...(through && { through }),
        ...(toTell && { toTell }),
      },
    ]
  })
  return all.length > 0
    ? { ...state, guests: [...state.guests, ...all] }
    : state
}

/** The state in which a player talks to one of them, who says what they have to from `since`. */
export const startStaffTalk = <
  T extends Pick<GameState, "players" | "stories">,
>(
  state: T,
  playerId: string,
  who: StaffId,
  since: number,
): T => {
  const line = state.stories?.tells?.[who]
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

const CALLS = {
  ...{ sally: "sallyCalls", lyle: "lyleCalls" },
} as const satisfies Record<StaffId, LineId>

/** Whether one of them stands still: in a quarrel, or for a player. */
export const isHeldUp = (
  state: Has & Pick<GameState, "players" | "step">,
  who: StaffId,
  config: Config,
): boolean => {
  if (haveWords(state) || isTalkedTo(state.players, who)) return true
  const { says, through } = hereOf(state, who) ?? {}
  return (
    says?.line === CALLS[who] && !through && !isSaidBy(says, state.step, config)
  )
}

/** Whether a player can hear one of them, and has nobody else to listen to. */
const isByAPlayer = (
  world: World,
  { players }: GameState,
  place: Guest["place"],
) =>
  players.some(
    ({ away, inBed, talk, ...player }) =>
      !away &&
      !talk &&
      inBed === undefined &&
      roomAt(world, player.place) === roomAt(world, place),
  )

/** The state with who has something to tell calling a player, if one is by. */
export const stepCalling = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { tells } = state.stories ?? {}
  if (!tells || haveWords(state)) return state
  const { step, maid, handyman } = state
  const { callsEvery } = config.stories.sally
  const calls = STAFF_IDS.find((who) => {
    const here = hereOf(state, who)
    if (!tells[who] || !here || here.through) return false
    const isTooSoon =
      here.says && !isSaidBy(here.says, step - callsEvery, config)
    return (
      !(isTooSoon && here.says.line === CALLS[who]) &&
      !(here.says && !isSaidBy(here.says, step, config)) &&
      !isTalkedTo(state.players, who) &&
      isByAPlayer(world, state, here.place)
    )
  })
  if (!calls) return state
  const says = { line: CALLS[calls], since: step }
  return calls === SALLY
    ? { ...state, maid: { ...maid, here: { ...maid.here!, says } } }
    : {
        ...state,
        handyman: { ...handyman!, here: { ...handyman!.here!, says } },
      }
}
