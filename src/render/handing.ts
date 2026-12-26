import type { KeyHolder, Keys } from "@/src/sim/state"
import type { Config } from "@/src/sim/config"
import type { KeySlot, Rect } from "@/src/sim/world"
import { lerp, lerpSpot, smooth } from "@/src/shared/render/easing"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"

/*
 * Keys that change hands. The game only knows who has each, and not since when:
 * that is seen here, in the first picture in which someone else has it.
 */

/** A key that a player just took, gave or put back. */
export type Handing = Readonly<{
  room: string
  from: KeyHolder
  to: KeyHolder
  /** The picture's time when it was first seen. */
  since: number
}>

/** How high the hooks on the wall are, in tiles. */
const HOOK_HEIGHT = 1.35

/** Where a key hangs: at the foot of its slot's wall, on the side that faces the room. */
export const hookOf = (
  { x, y, width, height, facing }: Rect & Pick<KeySlot, "facing">,
  config: Config,
) =>
  toSpace(
    facing === "east"
      ? { x: x + width, y: y + height / 2 }
      : { x: x + width / 2, y: y + height },
    ...([HOOK_HEIGHT, config] as const),
  )

/** How long hands are out for it. The key is the other's from the start. */
export const HANDING_SECONDS = 0.7

/** How far hands are out, so many seconds after. */
export const reachedOut = (elapsed: number) =>
  smooth(elapsed / 0.16) * smooth((HANDING_SECONDS - elapsed) / 0.26)
/** When the key leaves, and how long it takes. */
const LEAVES = { after: 0.12, takes: 0.3 }
/** How far the key is from the one to the other. */
export const passedOver = (elapsed: number) =>
  smooth((elapsed - LEAVES.after) / LEAVES.takes)

const isSame = (one: KeyHolder, other: KeyHolder) =>
  one === other ||
  (one !== "rack" &&
    other !== "rack" &&
    one.kind === other.kind &&
    one.id === other.id)
const isPlayer = (holder: KeyHolder) =>
  holder !== "rack" && holder.kind === "player"

/** Too long between two pictures for anything to go on from the first. */
const isApart = (last: number, seconds: number) =>
  seconds < last || seconds - last > HANDING_SECONDS

/** Where a key is, and which way it faces. */
export type Hung = Readonly<{ at: SpacePoint; turn: number }>
/** A key that comes from someone or from its hook. */
export type Coming = Readonly<{
  /** Another one whenever hands or the way between them change all at once. */
  id: string
  /** When it changed hands. */
  since: number
  /** Where it would be without that, if that can be seen. */
  from: Hung | null
}>

const between = (from: Hung, to: Hung, share: number): Hung => ({
  at: lerpSpot(from.at, to.at, share),
  turn: lerp(from.turn, to.turn, share),
})

/** The way of one key from hand to hand. It goes on from wherever it is. */
export const createFlight = () => {
  let drawn: Hung | null = null
  let last = -Infinity
  let room = ""
  let id: string | undefined
  let since = -Infinity
  /** Where it was when its way changed, and when that was. */
  let start: Readonly<{ from: Hung; begun: number }> | null = null
  return {
    /** Forgets where it was, as when it is out of sight. */
    stop() {
      drawn = start = null
      id = undefined
      since = last = -Infinity
    },
    /** Where it is now that it is to be `to`, for every picture of a room. */
    at(to: Hung, coming: Coming | null, seconds: number, map: string): Hung {
      if (isApart(last, seconds) || map !== room) {
        drawn = start = null
        id = coming?.id
      } else if (coming && coming.id !== id) {
        // The first time it goes with the hand that has it.
        if (id !== undefined && drawn) {
          // It waits for the hand only if it has just been taken or given.
          const waited = coming.since === since ? LEAVES.after : 0
          start = { from: drawn, begun: seconds - waited }
        }
        id = coming.id
      } else if (!coming) id = undefined
      if (coming) since = coming.since
      last = seconds
      room = map

      const passed = start ? passedOver(seconds - start.begun) : 1
      if (passed === 1) start = null
      if (start) drawn = between(start.from, to, passed)
      else if (coming?.from) {
        drawn = between(coming.from, to, passedOver(seconds - coming.since))
      } else drawn = to
      return drawn
    },
  }
}

export const createHandings = () => {
  let seen: Keys | undefined
  let last = -Infinity
  let handings: Handing[] = []
  return {
    /**
     * Those that go on in this picture. It has to be asked for every one.
     * `stepped` is when the step of the game it shows began.
     */
    at(keys: Keys, seconds: number, stepped = seconds): readonly Handing[] {
      const before = isApart(last, seconds) ? undefined : seen
      if (!before) handings = []
      if (before && before !== keys) {
        for (const [room, to] of Object.entries(keys)) {
          // None of a room that the inn has grown by
          const from: KeyHolder | undefined = before[room]
          if (!from || isSame(from, to)) continue
          handings = handings.filter((each) => each.room !== room)
          if (!isPlayer(from) && !isPlayer(to)) continue
          handings.push({ ...{ room, from, to }, since: stepped })
        }
      }
      seen = keys
      last = seconds
      handings = handings.filter(
        ({ since }) => seconds - since < HANDING_SECONDS,
      )
      return handings
    },
  }
}
