import { generatorIn } from "@/src/sim/power"
import { roomAt, type World } from "@/src/sim/world"
import { OPENING } from "../sim/config"
import type { WholeState } from "../sim/state"
import { doorsTo } from "../sim/theWay"

/* What is heard of the opening besides the inn's own sounds: see opening.ts in sim. */

export type OpeningNoise =
  | "powerOut"
  | "lantern"
  | "takes"
  | "coughs"
  | "lights"
  | "letter"
  | "sign"
  | "blaze"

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
  const moment = now.step
  const was = before?.town?.opening
  if (!before || !was) return []
  // Not each step is seen, if a window is slow.
  const turns = [before, now].map((each) =>
    Math.floor((each.step - opening.since) / COUGHS.every),
  )
  const isCoughing =
    was.at === opening.at &&
    (opening.at === "seeks" || opening.at === "pours") &&
    turns[1] > turns[0]
  const litIn = ({ lit = {} }: typeof opening) => Object.keys(lit).length
  const { spells, lights, letters, blazes } = OPENING.title
  const comes = (at: number) =>
    was.at === "title" &&
    before.step - opening.since < at &&
    moment - opening.since >= at
  const isLetterOn = [...spells].some((_, i) => comes(lights + i * letters))
  const fails = was.since + OPENING.fails
  const isFailing = was.at === "wakes" && before.step < fails && moment >= fails
  return [
    ...(isFailing ? [{ name: "powerOut" as const, loudness: 1 }] : []),
    ...(was.at === "wakes" && opening.at === "seeks"
      ? [{ name: "lantern" as const, loudness: 1 }]
      : []),
    ...(opening.took.length > was.took.length
      ? [{ name: "takes" as const, loudness: 1 }]
      : []),
    ...(litIn(opening) > litIn(was)
      ? [{ name: "lights" as const, loudness: 1 }]
      : []),
    ...(isLetterOn ? [{ name: "letter" as const, loudness: 1 }] : []),
    ...(comes(blazes)
      ? [
          { name: "sign" as const, loudness: 1 },
          { name: "blaze" as const, loudness: 1 },
        ]
      : []),
    ...(isCoughing
      ? [{ name: "coughs" as const, loudness: loudnessFor(world, now, id) }]
      : []),
  ]
}
