import { speedInShoes } from "@/src/sim/shop"
import type { CleanerId, Config } from "@/src/sim/config"
import { paceOf } from "@/src/sim/hangovers"
import type { Guest, Player } from "@/src/sim/state"
import { middleOf, type Point } from "@/src/sim/world"
import type { Who } from "./doing"
import { apartOnStairs } from "./stairs"
import { distance, goRound, turnTowards } from "./smoothing"
import type { Here } from "./stage"

/*
 * How people get about as they are drawn: where they are, how far they have walked and
 * which way they face.
 */

/** Which way they face who look this way. */
const HEADINGS = {
  south: 0,
  east: Math.PI / 2,
  west: -Math.PI / 2,
  north: Math.PI,
}

/** Where someone was in the picture before, and which way they faced. */
export type Moving = {
  /** Where they were by the rules or by themselves, in sight or not, and in which room. */
  seen: Point & Readonly<{ room: string }>
  /** How many tiles they have walked. */
  walked: number
  /** Which way they face, and which way they are turning to. */
  heading: number
  wanted: number
  /** Where they were by the rules when last drawn, and where they were drawn. */
  own: Point
  at: Point
  /** The picture's time when they were last drawn. */
  last: number
}

export const startingAt = (seen: Moving["seen"]): Moving => ({
  ...{ seen, own: seen, at: seen },
  ...{ walked: 0, heading: 0, wanted: 0, last: -Infinity },
})

/** Has someone turn to a point, as it is seen from another. */
export const face = (was: Moving, { x, y }: Point, from: Point) => {
  if (x === from.x && y === from.y) return
  was.wanted = Math.atan2(x - from.x, y - from.y)
}

export const createMoving = (here: Here, config: Config) => {
  const tilesBetween = (from: Point, to: Point) =>
    Math.hypot(to.x - from.x, to.y - from.y) / config.unitsPerTile

  /** Whoever comes in through a door faces away from it, into the room. */
  const headingFrom = (before: string, room: string) => {
    const door = here.world.rooms[room].doors.find(
      (each) => each.to.room === before,
    )
    return HEADINGS[door?.facing ?? "south"]
  }

  return {
    tilesBetween,
    /** How many tiles it is from here to the nearest door of the room. */
    toDoor: (room: string, from: Point) =>
      Math.min(
        ...here.world.rooms[room].doors.map((door) =>
          tilesBetween(middleOf(door), from),
        ),
      ),
    /** The speed someone goes at who came so far in a step: walls can stop them. */
    speedOf({ kind }: Who, person: Player | Guest, came: number) {
      if (kind === "maid") {
        const { speed, extras } = config.maid
        const { percentFaster } = extras.coffeeBreaks
        const quick = (speed * (100 + percentFaster)) / 100
        return came > (speed + quick) / 2 ? quick : speed
      }
      if (kind === "handyman") return config.handyman.speed
      if (kind === "cleaner")
        return config.cleaners[person.id as CleanerId].speed
      if (kind === "chef") return config.chef.speed
      if (kind === "inspector") return config.inspector.speed
      if (kind === "visitor" || kind === "valuer" || kind === "fighter")
        return came
      if (kind === "rider") return config.troubles.bus.speed
      const { playerSpeed, running } = config
      if ("plan" in person) return paceOf(person, config)
      const [walks, runs] = [playerSpeed, running.speed].map((speed) =>
        speedInShoes(person, speed, config),
      )
      return came > (walks + runs) / 2 ? runs : walks
    },
    /**
     * Has someone go to where they are now by the rules, and look that way. It answers
     * whether they have come into another room by that.
     */
    goTo(
      was: Moving,
      reached: Moving["seen"],
      place: Point,
      /** Which way they face, if they have only got up there. */
      risen?: number,
      /** `reached` is on a way of their own, and not where they are. */
      isOwnWay = false,
    ): boolean {
      const before = was.seen
      const apart = apartOnStairs(here.world, before.room, reached.room)
      // Past the middle of stairs they go on from the same step in the next room.
      if (apart) {
        const over = <T extends Point>(at: T): T => ({
          ...{ ...at, x: at.x + apart.x, y: at.y + apart.y },
        })
        was.own = over(was.own)
        was.at = over(was.at)
        const { room } = reached
        // A way of their own goes on by itself: see `ownWay` of a frame.
        was.seen = { ...(isOwnWay ? before : over(before)), room }
      }
      const { seen } = was
      was.seen = reached
      if (risen !== undefined) {
        was.heading = was.wanted = risen
        return false
      }
      if (seen.room !== reached.room) {
        was.heading = was.wanted = headingFrom(seen.room, reached.room)
        // And nothing goes on from the room before, like a key changing hands.
        was.last = -Infinity
        return true
      }
      was.walked += tilesBetween(seen, reached)
      const ahead = {
        x: place.x + reached.x - seen.x,
        y: place.y + reached.y - seen.y,
      }
      face(was, ahead, place)
      return false
    },
    /** Has them go on from the picture before to that of this time. */
    goOn(
      was: Moving,
      {
        own,
        beside,
        isWalking,
        isReaching,
        seconds,
      }: Readonly<{
        /** Where they are by the rules. */
        own: Point
        /** Where they are drawn for what they do, if not there. */
        beside: Point | undefined
        isWalking: boolean
        isReaching: boolean
        seconds: number
      }>,
    ) {
      const passed = Math.max(0, seconds - was.last)
      was.last = seconds
      const to = isWalking ? own : (beside ?? own)
      // They walk up to it and back, as fast as they can beside what they walk anyway.
      const gone = distance(was.own, own)
      const most = passed * config.stepsPerSecond * config.playerSpeed + gone
      const wasBeside = distance(was.own, was.at) > 0
      const at =
        wasBeside || beside
          ? goRound(here.world, was.at, to, most, config)
          : own
      // They turn that way, and have nothing in hand until they are there.
      const isStepping = !isWalking && !isReaching && distance(at, to) > 0
      if (isStepping) {
        face(was, at, was.at)
        was.walked += tilesBetween(was.at, at)
      }
      was.own = own
      was.at = at
      was.heading = turnTowards(was.heading, was.wanted, passed)
      return {
        /** How many seconds have passed since then. */
        passed,
        /** They step up to what they do, or back. */
        isStepping,
      }
    },
  }
}
