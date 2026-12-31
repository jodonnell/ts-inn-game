import type { LootId } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"

/** What a helper says, which stands for one whom one would talk to: see ui/spotter/words.ts. */
export type Says = Readonly<{
  line:
    | "after"
    | "near"
    | "trap"
    | "slow"
    | "car"
    | "spots"
    | "out"
    | "gone"
    | "hides"
    | "runs"
    | "home"
    | "painted"
    | "locked"
    | "found"
    | "looks"
    | "goes"
    | "comesHome"
    | "fetches"
    | "searches"
    | "waits"
  what?: LootId
  /** Where that is, and in which of the places of the town. */
  at?: Point
  block?: number
}>

/** Where who flies has sent a helper who walks. */
export type Order = Point | "home"
