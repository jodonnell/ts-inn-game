import type { BufferGeometry } from "three"
import type { PartId } from "@/src/outside/town/sim/map/lakeside"
import type { StreetState } from "@/src/outside/town/sim/state"

/** What there is of the inn itself out there: whoever shows a town with it in it says it. */
export type HomeLook = Readonly<{
  /** Its neon sign: on its feet where nothing is, and with its front to the south. */
  sign: () => Readonly<{
    /** The board on its posts, and the tubes of each word before it */
    board: BufferGeometry
    no: BufferGeometry
    /** One for each letter, from the first to the last */
    vacancy: readonly BufferGeometry[]
  }>
  /** Whether that says NO VACANCY. */
  isFull: (state: StreetState) => boolean
  /** Whether nothing of it shines, as it has no power. */
  isDark: (state: StreetState) => boolean
  /**
   * How far the van has gone that fetches somebody from there, from 0 to 1, or null if there is
   * none. `alpha` is how far the picture is from this state to the next.
   */
  fetches: (state: StreetState, alpha: number) => number | null
  /** How full the rain barrel beside the front door is, from 0 to 1, or null before it is built. */
  barrel: (state: StreetState) => number | null
  /** Whether it has a part by now that can be bought, or is won back. */
  isBuilt: (part: PartId, state: StreetState) => boolean
  /** Whether there is light in one of those that it has. */
  isLit: (part: PartId, state: StreetState) => boolean
}>
