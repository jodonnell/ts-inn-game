import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { CONFIG } from "@/src/sim/config"
import { findRoom, type Place, type World } from "@/src/sim/world"
import { isOut } from "../sim/people"
import type { WholeState } from "../sim/state"

/* What is heard of what a day brings in a game with a town: see eventAudio.ts for how it sounds. */

export type EventNoise = "knocks" | "siphons" | "patters"

/** Something is heard again every so many steps. */
const EVERY: Readonly<Record<EventNoise, number>> = {
  knocks: 160,
  siphons: 60,
  patters: 45,
}

/** Through walls it is less loud, and from so many tiles away as quiet as it gets. */
const [THROUGH_WALLS, FAR, LEAST] = [0.6, 30, 0.08]

type Source = Readonly<{ name: EventNoise; since: number; place: Place }>

const sourcesIn = ({ town, guests }: WholeState): readonly Source[] => {
  const { noMask, hose, pantry } = town?.events ?? {}
  const all: Source[] = []
  if (noMask?.does === "waits") all.push({ name: "knocks", ...noMask })
  if (hose?.does === "siphons") {
    const thief = guests.find(({ id }) => id === hose.who)
    if (thief)
      all.push({ name: "siphons", since: hose.since, place: thief.place })
  }
  if (pantry?.does === "about" || pantry?.does === "flees")
    all.push({ name: "patters", ...pantry, since: 0 })
  return all
}

/** What a player hears as one state becomes the next that is seen, and how loud, up to 1. */
export const heardOfEvents = (
  world: World,
  last: WholeState | undefined,
  now: WholeState,
  playerId: string,
): readonly Readonly<{ name: EventNoise; loudness: number }>[] => {
  const own = now.players.find(({ id }) => id === playerId)
  if (!last || !own || own.inBed !== undefined || isOut(now, playerId))
    return []
  return sourcesIn(now).flatMap(({ name, since, place }) => {
    // Not each step is seen, if a window is slow.
    const [before, after] = [last, now].map(({ step }) =>
      Math.floor((step - since) / EVERY[name]),
    )
    if (after <= before) return []
    const far = farBetween(own.place, place) / CONFIG.unitsPerTile
    const isHere = findRoom(world, own.place) === findRoom(world, place)
    const near = Math.max(0, 1 - far / FAR)
    const loudness = Math.max(LEAST, near * (isHere ? 1 : THROUGH_WALLS))
    return [{ name, loudness }]
  })
}
