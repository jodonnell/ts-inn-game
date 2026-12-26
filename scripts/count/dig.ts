import type { Config } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import type { Interactions } from "@/src/sim/interaction"
import { junkOf } from "@/src/sim/junk"
import { isClosed } from "@/src/sim/openRooms"
import { isInReach } from "@/src/sim/reach"
import { innWorld as inn } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import { findRoom, roomAt, type Place, type Rect } from "@/src/sim/world"
import { OPEN } from "@/test/sim/bots"

/*
 * How the players of the count get about in the cellar, which is no floor for mice, and so
 * is none of ways.ts: around what is left of the junk, from and to its door.
 */

const CELLAR = inn.cellar!
const [door] = inn.rooms[CELLAR].doors
const closet = inn.rooms[door.to.room]
/** The door in the closet, with the room to stand before it. */
export const DOWN = {
  room: door.to.room,
  at: closet.doors.find(({ id }) => id === door.id) as Rect,
}
export const TO_CELLAR = door.id
/** Where they stand before it. */
const BEFORE = closet.markers[door.to.marker]

export const isDown = ({ place }: Readonly<{ place: Place }>) =>
  findRoom(inn, place) === CELLAR

const leftOf = ({ junk }: Pick<GameState, "junk">) =>
  [...junkOf(inn).values()].filter(({ id }) => junk[id] !== "gone")

/** Whether there is anything to dig. */
export const isToDig = (state: GameState, config: Config) =>
  !isClosed(inn, state, CELLAR, config) && leftOf(state).length > 0

const keyOf = ({ x, y }: Place) => `${x} ${y}`
const ways = [-1, 0, 1].flatMap((x) =>
  [-1, 0, 1].flatMap((y) => (x || y ? [{ x, y }] : [])),
)

/** The places on the shortest way to one that is as it should be, half a tile apart. */
const wayTo = (
  from: Place,
  state: GameState,
  config: Config,
  isEnd: (place: Place) => boolean,
): Place[] | null => {
  const step = config.unitsPerTile / 4
  const start = {
    x: Math.round(from.x / step) * step,
    y: Math.round(from.y / step) * step,
  }
  const cameFrom = new Map<string, Place | null>([[keyOf(start), null]])
  const next = [start]
  for (const place of next) {
    if (isEnd(place)) {
      const way = [place]
      for (let at = cameFrom.get(keyOf(place)); at;)
        [at] = [cameFrom.get(keyOf(at)) ?? null, way.unshift(at)]
      return way
    }
    for (const { x, y } of ways) {
      const to = { x: place.x + x * step, y: place.y + y * step }
      if (cameFrom.has(keyOf(to))) continue
      const isOnWay =
        findRoom(inn, to) === CELLAR ||
        // Through the door, and no further
        [to.x - BEFORE.x, Math.min(0, to.y - BEFORE.y)].every(
          (far) => Math.abs(far) < 1.5 * config.unitsPerTile,
        )
      // Around no corner
      const isStuck = [
        to,
        { x: to.x, y: place.y },
        { x: place.x, y: to.y },
      ].some((at) => isStuckIn(inn, OPEN, at, config, state.junk))
      if (!isOnWay || isStuck) continue
      cameFrom.set(keyOf(to), place)
      next.push(to)
    }
  }
  return null
}

/** Somebody in the cellar, on their way there or up again. */
export class Digger {
  private way: readonly Place[] = []
  private at = 0
  private isHitting = false
  private stuck = 0
  private last = ""
  /** Where nothing could be done after all, though it looked like it. */
  private readonly given = new Set<string>()

  constructor(private readonly config: Config) {}

  /** To the nearest piece of junk, and to work on it for as long as it is there. */
  dig(
    state: GameState,
    place: Place,
    canAt: (place: Place) => Interactions,
  ): PlayerInput {
    if (canAt(place).hold?.type === "junk") {
      const interactPressed = !this.isHitting
      this.isHitting = true
      this.way = []
      return { ...NO_INPUT, interactPressed, interactHeld: true }
    }
    this.isHitting = false
    const left = leftOf(state)
    const isEnd = (at: Place) =>
      !this.given.has(keyOf(at)) &&
      isDown({ place: at }) &&
      left.some((each) => isInReach(at, each, this.config)) &&
      // Right at the door, that comes first.
      canAt(at).hold?.type === "junk"
    return this.follow(state, place, canAt(place), isEnd)
  }

  /** Up again, as something else is to do. */
  goUp(state: GameState, place: Place, can: Interactions): PlayerInput {
    if (this.isHitting) this.way = []
    this.isHitting = false
    return this.follow(state, place, can, ({ y }) => y <= BEFORE.y)
  }

  /** From one place on the way to the next, through the door if that is in it. */
  private follow(
    state: GameState,
    from: Place,
    can: Interactions,
    isEnd: (place: Place) => boolean,
  ): PlayerInput {
    const near = 380
    const now = keyOf(from)
    this.stuck = now === this.last ? this.stuck + 1 : 0
    this.last = now
    if (this.stuck > 12) this.way = []
    const isPast = ({ x, y }: Place) =>
      Math.abs(x - from.x) <= near && Math.abs(y - from.y) <= near
    while (this.at < this.way.length && isPast(this.way[this.at])) this.at += 1
    if (this.at >= this.way.length) {
      const end = this.way.at(-1)
      if (end) this.given.add(keyOf(end))
      this.way = wayTo(from, state, this.config, isEnd) ?? []
      this.at = 0
      if (this.way.length === 0) this.given.clear()
      return NO_INPUT
    }
    const isShut =
      !state.doors[TO_CELLAR] &&
      this.way.some((place) => roomAt(inn, place) !== roomAt(inn, from))
    if (isShut && can.tap?.kind === "door" && can.tap.door === TO_CELLAR)
      return { ...NO_INPUT, interactPressed: state.step % 6 === 0 }
    const to = this.way[this.at]
    const side = (by: number) =>
      (Math.abs(by) > near ? Math.sign(by) : 0) as -1 | 0 | 1
    return {
      ...NO_INPUT,
      moveX: side(to.x - from.x),
      moveY: side(to.y - from.y),
    }
  }
}
