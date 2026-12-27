import type { BufferGeometry } from "three"
import type { StreetState } from "@/src/outside/town/sim/state"

/** What there is of the inn itself out there: whoever shows a town with it in it says it. */
export type HomeLook = Readonly<{
  /** Its neon sign: on its feet where nothing is, and with its front to the south. */
  sign: () => Readonly<
    Record<
      /** The board on its posts, and the tubes of each word before it */
      "board" | "no" | "vacancy",
      BufferGeometry
    >
  >
  /** Whether that says NO VACANCY. */
  isFull: (state: StreetState) => boolean
}>
