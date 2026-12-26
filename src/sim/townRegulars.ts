import type { RegularId } from "./config/bar"
import type { LineId } from "./dialogue"

/*
 * Those of the town who come again and again. They have a name, a look and a drink of their
 * own, in `bar.town.regulars` in the config, and here what only they say.
 */

type Lines = Readonly<{
  /** As they come into the lobby, one evening the one and the next the other. */
  passes: readonly LineId[]
  /** As they order the first drink, the second and so on. */
  orders: readonly LineId[]
  leaves: LineId
}>

export const REGULARS: Readonly<Record<RegularId, Lines>> = {
  walt: {
    passes: ["waltComes", "waltComesBack"],
    orders: ["waltOrders", "waltSecond", "waltThird"],
    leaves: "waltLeaves",
  },
  dolores: {
    passes: ["doloresComes", "doloresComesBack"],
    orders: ["doloresOrders", "doloresSecond", "doloresThird"],
    leaves: "doloresLeaves",
  },
  merle: {
    passes: ["merleComes", "merleComesBack"],
    orders: ["merleOrders", "merleSecond", "merleThird"],
    leaves: "merleLeaves",
  },
}
