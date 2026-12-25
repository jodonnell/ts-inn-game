import type { Config } from "./config"
import { hasCup } from "./cups"
import type { LineId } from "./dialogue"
import { VERDICTS } from "./inspector"
import { without } from "./loose"
import { isInReach } from "./reach"
import { isSaidBy } from "./speech"
import { bodyOf } from "./standing"
import type { GameState, Inspector, Player, Stall } from "./state"
import { roomAt, type World } from "./world"

/*
 * How players hold the health inspector up, for somebody to clean ahead of them: a press
 * beside them has them talk, and one with a coffee in hand has them drink it. They go on
 * with that by themselves, so that one who plays alone can run off and clean. Each works
 * only so often. After that they say so, and go on.
 */

/** What a tap next to the inspector does. */
export type StallTap = Readonly<{ kind: "stall"; by: Stall }>

/** What they say each time, and once it doesn't work any more. */
const SAYS = {
  chat: ["inspectorChats", "inspectorChatsOn"],
  coffee: ["inspectorDrinks"],
} as const satisfies Record<Stall, readonly LineId[]>
const REFUSES = {
  ...{ chat: "inspectorSeesThrough", coffee: "inspectorHadCoffee" },
} as const satisfies Record<Stall, LineId>

/** The lines over which nobody can speak to them. */
const HEARD_OUT: readonly LineId[] = [
  ...Object.values(REFUSES),
  ...Object.values(VERDICTS),
]

const isBusy = (
  { through, writes, stalled, says }: Inspector,
  step: number,
  config: Config,
) =>
  through !== undefined ||
  writes !== undefined ||
  stalled !== undefined ||
  (says !== undefined &&
    HEARD_OUT.includes(says.line) &&
    !isSaidBy(says, step, config)) ||
  Object.values(VERDICTS).some((line) => line === says?.line)

/** What a tap does for a player beside the inspector, or null if nothing now. */
export const stallTapOf = (
  world: World,
  state: Pick<GameState, "inspector" | "cups" | "step">,
  { id, place, said, talk }: Player,
  config: Config,
): StallTap | null => {
  const { inspector, step } = state
  if (!inspector || said || talk || isBusy(inspector, step, config)) return null
  const isBeside =
    roomAt(world, inspector.place) === roomAt(world, place) &&
    isInReach(place, bodyOf(inspector, config), config)
  if (!isBeside) return null
  return { kind: "stall", by: hasCup(state, id) ? "coffee" : "chat" }
}

/** The state once a player has done so in the step after `step`. The first of two does. */
export const stall = <T extends Pick<GameState, "inspector" | "cups">>(
  state: T,
  { by }: StallTap,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const { inspector, cups } = state
  if (!inspector || isBusy(inspector, step, config)) return state
  const since = step + 1 + config.replySteps
  const { times, steps } = config.inspector.stalls[by]
  const before = inspector.stalls?.[by] ?? 0
  if (before >= times)
    return {
      ...state,
      inspector: { ...inspector, says: { line: REFUSES[by], since } },
    }
  const line = SAYS[by][Math.min(before, SAYS[by].length - 1)]
  const cup = Object.keys(cups).find((id) => {
    const at = cups[id]
    return at.kind === "carried" && at.by === playerId
  })
  return {
    ...state,
    ...(by === "coffee" && { cups: without(cups, cup) }),
    inspector: {
      ...inspector,
      says: { line, since },
      stalled: { by, left: steps },
      stalls: { ...inspector.stalls, [by]: before + 1 },
    },
  }
}
