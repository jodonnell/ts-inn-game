import { playStepAt } from "./clock"
import type { Config } from "./config"
import { isBroken } from "./disrepair"
import { isLooking } from "./minding"
import { isNear } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { roomAt, type Rect, type World } from "./world"

/*
 * Guests who have cobwebs or broken floorboards around them for hours are less happy for
 * it, once a stay for each of the two. The hours add up, and needn't be in a row.
 */

/** How often they have looked around with it near them, and that they mind it now. */
type Kind = Readonly<{
  near: "nearWebs" | "nearBoards"
  saw: "sawCobwebs" | "sawBrokenFloor"
}>
const WEBS: Kind = { near: "nearWebs", saw: "sawCobwebs" }
const BOARDS: Kind = { near: "nearBoards", saw: "sawBrokenFloor" }

const lookedAgain = (
  guest: Guest,
  { near, saw }: Kind,
  { shabby }: Config,
): Guest => {
  const { [near]: before = 0, ...others } = guest
  return before + 1 < shabby.looks
    ? { ...guest, [near]: before + 1 }
    : { ...others, [saw]: true }
}

/** The guests at the end of a step. They look around only now and then. */
export const stepShabbiness = (
  world: World,
  after: Pick<
    GameState,
    "step" | "playFrom" | "players" | "guests" | "webs" | "boards"
  >,
  config: Config,
): GameState["guests"] => {
  const { playFrom, guests, webs, boards } = after
  const { every, tiles } = config.shabby
  // Not during the opening scene, and as often however long that took.
  if (playFrom === null || playStepAt(after) % every !== 0) return guests
  return shared(
    guests,
    guests.map((guest): Guest => {
      if (guest.sawCobwebs && guest.sawBrokenFloor) return guest
      // Who only came in for shelter has no stay for it to cost.
      if (guest.shelters) return guest
      if (!isLooking(world, after, guest)) return guest
      const room = world.rooms[roomAt(world, guest.place)]
      const isClose = (thing: Rect) =>
        isNear(guest.place, thing, tiles * config.unitsPerTile)
      const hasWeb = (room.webs ?? []).some((web) => {
        const isGone = Object.hasOwn(webs, web.id) && "backAt" in webs[web.id]
        return !isGone && isClose(web)
      })
      const hasBoard = (room.boards ?? []).some(
        (board) =>
          isBroken(board) && boards[board.id] !== "mended" && isClose(board),
      )
      return [...(hasWeb ? [WEBS] : []), ...(hasBoard ? [BOARDS] : [])].reduce(
        (now, kind) => (now[kind.saw] ? now : lookedAgain(now, kind, config)),
        guest,
      )
    }),
  )
}
