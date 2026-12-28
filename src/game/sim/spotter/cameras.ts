import type { PlaceId } from "@/src/outside/town/sim/map/kinds"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Point } from "@/src/shared/sim/places"
import { spotsOf } from "./layouts"

/*
 * What the spotter can look through, one at a time. They know only what is written on each, and
 * have to say themselves where that is.
 */

export type Camera = Readonly<{
  id: string
  name: string
  at: Point
  /** How near it looks: 1 is what the walker sees. */
  zoom: number
  /** From up on the mountain one sees all of it, but nothing small. */
  isMap?: true
}>

/** So far from its middle one sees with a camera for sure. */
export const SEES = 7 * TILE

const NAMES = {
  ...{ dinerLot: "HOME", ambulance: "CLEARING", loggers: "BUNKS" },
  ...{ workshop: "SHED", camp: "TENT", pumps: "PUMPS" },
  ...{ gasStation: "SHOP", scrapyard: "SCRAP" },
} satisfies Partial<Record<PlaceId, string>>

const { home } = mapOf("refuge")

export const CAMERAS: readonly Camera[] = [
  {
    ...{ id: "mountain", name: "MOUNTAIN", zoom: 0.105, isMap: true },
    at: { x: 64 * TILE, y: 30 * TILE },
  },
  ...spotsOf(Object.keys(NAMES) as (keyof typeof NAMES)[]).map(
    ({ id, at }): Camera => ({
      ...{ id, name: NAMES[id as keyof typeof NAMES], zoom: 0.95 },
      at: id === "dinerLot" ? home.starts[0] : at,
    }),
  ),
]
