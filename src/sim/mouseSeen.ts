import type { Config } from "./config"
import { isLoose, isUpForMouse } from "./mice"
import { isBusy, isLooking } from "./minding"
import { distance } from "./scurrying"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { isSaidBy } from "./talking"
import { roomAt, type World } from "./world"

/*
 * A guest who sees a mouse run about in the inn is horrified, once a stay: they shriek,
 * and it costs a star. The guest whose room it was in has their own scene with it, in
 * panic.ts, and minds it like the others once that is over.
 */

type Around = Pick<GameState, "step" | "players" | "guests" | "mice">

/** The guests at the end of a step, some of them having seen a mouse in it. */
export const stepMouseSeen = (
  world: World,
  around: Around,
  config: Config,
): GameState["guests"] => {
  const { step, guests } = around
  const within = config.mouse.seenTiles * config.unitsPerTile
  const places = Object.values(around.mice)
    .filter(isLoose)
    .map(({ place }) => ({ place, room: roomAt(world, place) }))
  const sees = (guest: Guest) =>
    !isUpForMouse(guest.doing) &&
    isLooking(world, around, guest) &&
    places.some(
      ({ place, room }) =>
        roomAt(world, guest.place) === room &&
        distance(guest.place, place) <= within,
    )
  return shared(
    guests,
    guests.map((guest): Guest => {
      if (guest.sawMouse) {
        const { says, ...silent } = guest
        const isOver = says?.line === "sawMouse" && isSaidBy(says, step, config)
        return isOver ? silent : guest
      }
      if (!sees(guest)) return guest
      const says = { line: "sawMouse", since: step } as const
      return {
        ...{ ...guest, sawMouse: true as const },
        ...(!isBusy(around, guest, config) && { says }),
      }
    }),
  )
}
