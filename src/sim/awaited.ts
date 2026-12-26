import { stepsIn } from "./clock"
import type { Config } from "./config"
import { isSomebodyIn } from "./intruding"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * Who has asked for something is never angry at who comes to bring or do it: not as they
 * come in, see intruding.ts, nor if the door wakes them, see waking.ts. Nor is who shares
 * the room with them. It lasts until a while after it is done, and
 * for as long as somebody is still in there then.
 */

/** Whether a guest waits for something that they asked for, to be brought up or done there. */
const isWaiting = ({ wants, awaitsLuggage, asksDown }: Guest): boolean =>
  wants !== undefined || awaitsLuggage !== undefined || asksDown !== undefined

const withoutExpecting = ({ expects: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

/** The guests as they expect somebody by this step, or don't any more. */
export const stepAwaited = (
  world: World,
  { step, players, guests }: Pick<GameState, "step" | "players" | "guests">,
  config: Config,
): GameState["guests"] => {
  const rooms = guests.flatMap((guest) =>
    guest.room !== null && isWaiting(guest) ? [guest.room] : [],
  )
  if (
    rooms.length === 0 &&
    !guests.some(({ expects }) => expects !== undefined)
  )
    return guests
  return shared(
    guests,
    guests.map((guest): Guest => {
      const { room, expects } = guest
      if (room !== null && rooms.includes(room))
        return expects === "now" ? guest : { ...guest, expects: "now" }
      if (expects === undefined) return guest
      if (expects === "now") return { ...guest, expects: step }
      if (step < expects + stepsIn(config.gratefulMinutes, config)) return guest
      // Whoever is still in there has yet to go out.
      return room !== null && isSomebodyIn(world, players, room)
        ? { ...guest, expects: step }
        : withoutExpecting(guest)
    }),
  )
}
