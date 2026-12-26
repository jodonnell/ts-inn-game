import type { GameState } from "../state"
import type { BeatId, DeedId, PastBeat } from "./memory"

/*
 * What is done in the beats of stories, as the state remembers it.
 */

type Has = Pick<GameState, "stories">

/** What there is of a beat, if it has come. */
export const beatOf = ({ stories }: Has, id: BeatId): PastBeat | undefined =>
  stories?.beats.find(({ beat }) => beat === id)

/** The same while it is under way. */
export const underWay = (state: Has, id: BeatId): PastBeat | undefined => {
  const beat = beatOf(state, id)
  return beat?.over ? undefined : beat
}

/** Whether something was done in a beat. */
export const hasDone = (state: Has, id: BeatId, deed: DeedId): boolean =>
  beatOf(state, id)?.did.includes(deed) ?? false

const withBeat = <T extends Has>(
  state: T,
  id: BeatId,
  change: (beat: PastBeat) => PastBeat,
): T =>
  state.stories
    ? {
        ...state,
        stories: {
          ...state.stories,
          beats: state.stories.beats.map((each) =>
            each.beat === id ? change(each) : each,
          ),
        },
      }
    : state

/** The state in which something has been done in a beat. */
export const withDeed = <T extends Has>(
  state: T,
  id: BeatId,
  deed: DeedId,
): T =>
  hasDone(state, id, deed)
    ? state
    : withBeat(state, id, (beat) => ({ ...beat, did: [...beat.did, deed] }))

/** The state in which a beat is over, if it was under way, and another can follow it. */
export const endBeat = <T extends Has>(state: T, id: BeatId): T =>
  underWay(state, id)
    ? withBeat(state, id, (beat) => ({ ...beat, over: true }))
    : state
