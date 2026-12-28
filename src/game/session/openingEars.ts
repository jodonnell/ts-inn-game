import { generatorIn } from "@/src/sim/power"
import { roomAt, type World } from "@/src/sim/world"
import { momentOf } from "@/src/shared/sim/state"
import { OPENING } from "../sim/config"
import type { WholeState } from "../sim/state"
import { doorsTo } from "../sim/theWay"

/* What is heard of the opening besides the inn's own sounds: see opening.ts in sim. */

export type OpeningNoise =
  "powerOut" | "lantern" | "takes" | "coughs" | "lights" | "sign"

/** The generator tries to go on so often, in steps. */
// 2.6 seconds
export const COUGHS = { every: 52 } as const
/** How loud that is with so many doors in between, and with more than that. */
const THROUGH_DOORS = [1, 0.6, 0.38, 0.25, 0.16]

const loudnessFor = (world: World, state: WholeState, id: string): number => {
  const generator = generatorIn(world)
  const own = state.players.find((each) => each.id === id)
  if (!generator || !own) return 0
  const way = doorsTo(world, roomAt(world, own.place), generator.room)
  return way ? (THROUGH_DOORS[way.length] ?? THROUGH_DOORS.at(-1)!) : 0
}

/** What is new to hear between two states, of which the first is missing as the game begins. */
export const heardInOpening = (
  world: World,
  before: WholeState | undefined,
  now: WholeState,
  id: string,
): readonly Readonly<{ name: OpeningNoise; loudness: number }>[] => {
  const opening = now.town?.opening
  if (!opening || now.town?.night) return []
  const moment = momentOf(now)
  if (!before)
    // Not for who comes into it later
    return opening.at === "wakes" && moment - opening.since < 20
      ? [{ name: "powerOut", loudness: 1 }]
      : []
  const was = before.town?.opening
  if (!was) return []
  // Not each step is seen, if a window is slow.
  const turns = [before, now].map((each) =>
    Math.floor((momentOf(each) - opening.since) / COUGHS.every),
  )
  const isCoughing =
    was.at === opening.at &&
    (opening.at === "seeks" || opening.at === "pours") &&
    turns[1] > turns[0]
  const litIn = ({ lit = {} }: typeof opening) => Object.keys(lit).length
  const { lights } = OPENING.title
  const isSignOn =
    was.at === "title" &&
    momentOf(before) - opening.since < lights &&
    moment - opening.since >= lights
  return [
    ...(was.at === "wakes" && opening.at === "seeks"
      ? [{ name: "lantern" as const, loudness: 1 }]
      : []),
    ...(opening.took.length > was.took.length
      ? [{ name: "takes" as const, loudness: 1 }]
      : []),
    ...(litIn(opening) > litIn(was)
      ? [{ name: "lights" as const, loudness: 1 }]
      : []),
    ...(isSignOn ? [{ name: "sign" as const, loudness: 1 }] : []),
    ...(isCoughing
      ? [{ name: "coughs" as const, loudness: loudnessFor(world, now, id) }]
      : []),
  ]
}
