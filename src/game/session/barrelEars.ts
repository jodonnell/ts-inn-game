import { isOut } from "../sim/people"
import { levelOf, waterIn } from "../sim/barrel"
import { pieceIn } from "../sim/places"
import type { WholeState } from "../sim/state"
import { doorsTo } from "../sim/theWay"
import { worldOf } from "@/src/sim/wings"
import { roomAt, type World } from "@/src/sim/world"

/* Each drop that is heard to fall into the rain barrel: see barrelAudio.ts for how it sounds. */

/** So much rain is a drop, in minutes of the hardest: more of them fall the harder it rains. */
const DROP = 0.9
/** With so many doors in between. Further off nobody hears it. */
const THROUGH_DOORS = [1, 0.35]
/** It sounds higher the fuller it is. */
const PITCH = { empty: 0.75, full: 1.3 }

/** Whether a drop falls as one state becomes the next that is seen, how loud and how high, if so. */
export const dropInBarrel = (
  inn: World,
  last: WholeState | undefined,
  now: WholeState,
  id: string,
): Readonly<{ loudness: number; pitch: number }> | null => {
  const own = now.players.find((each) => each.id === id)
  const level = levelOf(now)
  if (!last?.town?.barrel || level === null || !own) return null
  if (own.inBed !== undefined || isOut(now, id)) return null
  // Not when some was taken
  if (last.town.barrel !== now.town!.barrel) return null
  const [before, after] = [last, now].map((each) =>
    Math.floor(waterIn(each) / DROP),
  )
  if (after <= before) return null
  const world = worldOf(inn, now)
  const found = pieceIn(world, "barrel")
  const way = found && doorsTo(world, roomAt(world, own.place), found.room)
  const loudness = way ? (THROUGH_DOORS[way.length] ?? 0) : 0
  const { empty, full } = PITCH
  return loudness > 0
    ? { loudness, pitch: empty + (full - empty) * level }
    : null
}
