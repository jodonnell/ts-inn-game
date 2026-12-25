import type { Config } from "./config"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { withWishGranted } from "./wishes"
import type { World } from "./world"

/*
 * What guests call about that is wrong with their room, and that anybody can put right by
 * the usual rules, for whatever reason: a full bin. So nothing of it is kept with what they
 * want, which is over as soon as it is so.
 */

type Around = Pick<GameState, "step" | "guests" | "bins">

/** Whether what a guest called about is as they want it by now. */
const isPutRight = ({ bins }: Around, { wants, room }: Guest): boolean => {
  if (!wants || room === null) return false
  return wants.what === "bin" && !(bins[room] > 0)
}

/** The guests after a step, some of whom have what they wanted by it. */
export const stepRoomWishes = (
  world: World,
  around: Around,
  config: Config,
): GameState["guests"] => {
  const { step, guests } = around
  return shared(
    guests,
    guests.map((guest) =>
      isPutRight(around, guest)
        ? withWishGranted(world, guest, step, config)
        : guest,
    ),
  )
}
