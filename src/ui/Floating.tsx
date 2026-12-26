import { useRef, type ReactNode } from "react"
import {
  toScreen,
  type ScreenPoint,
  type WindowSize,
} from "@/src/shared/render/camera"
import type { Picture } from "@/src/render/gameView"
import { hookOf } from "@/src/render/handing"
import { bedsIn, inBedAt } from "@/src/render/inBed"
import { headOf } from "@/src/render/lying"
import { placeBetween } from "@/src/render/smoothing"
import { toSpace } from "@/src/shared/render/space"
import type { Place, Rect, World } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import { CONFIG } from "@/src/sim/config"
import { placeOf, type Person, type Somebody } from "./hud/places"
import type { Mark } from "./hud/taps"
import type { Pictures } from "./pictures"
import { useEachPicture } from "@/src/shared/ui/pictures"

/** The point in the window that something is by, or null to hide it. */
export type Anchor = (picture: Picture) => ScreenPoint | null

/** Where there are no stairs */
const FLAT = () => 0

/** Just above someone's head, in tiles. */
export const HEAD_HEIGHT = 1.6

/** How far things stay from the window's edges, in CSS pixels. */
const MARGIN = 8

/** About where the goose bites, in tiles. */
const BITE_HEIGHT = 0.6

/** Over someone's head, right where they are drawn, or at another height of them. */
export const overPerson =
  (person: Somebody, height = HEAD_HEIGHT): Anchor =>
  ({ frame: { previous, current, alpha }, view, groundAt = FLAT }) => {
    const place = placeOf(current, person)
    if (!place) return null
    const drawn = placeBetween(placeOf(previous, person), place, alpha)
    return toScreen(view, toSpace(drawn, height + groundAt(drawn)))
  }

/** Where the goose has bitten somebody. */
export const atBite = (person: Person): Anchor =>
  overPerson(person, BITE_HEIGHT)

/** Over the head of who stands in a place. */
export const overPlace =
  (place: Place): Anchor =>
  ({ view, groundAt = FLAT }) =>
    toScreen(view, toSpace(place, HEAD_HEIGHT + groundAt(place)))

/** From the middle of the manager's head to just above it, in tiles. */
const OVER_HEAD = 0.42

/** Over the manager's head while they are in bed, or get out of it. */
export const overManager = (world: World): Anchor => {
  const bed = bedsIn(world).find(({ kind }) => kind === "bed")
  return ({ frame: { current, alpha }, view }) => {
    // Their breaths would only make it tremble.
    const now = bed && inBedAt(bed, current, alpha, true)
    if (!now) return null
    const { x, y, z } = headOf(now.lying)
    return toScreen(view, { x, y: y + OVER_HEAD, z })
  }
}

/**
 * Under a job, as the camera sees it: by the corner of its floor that is nearest
 * the camera, but in the middle. So it never hides the head of anyone who works
 * on the job, or what is over it.
 */
export const underJob =
  ({ x, y, width, height }: Rect): Anchor =>
  ({ view, groundAt = FLAT }) => {
    const ahead = (width + height) / 4
    const middle = { x: x + width / 2, y: y + height / 2 }
    const front = { x: middle.x + ahead, y: middle.y + ahead }
    return toScreen(view, toSpace(front, groundAt(middle)))
  }

/**
 * How high marks are over the floor, in tiles: about the top of each thing. Over
 * a hook it is how far above the hook.
 */
export const MARK_HEIGHTS: Readonly<
  Record<
    Exclude<
      Mark["kind"],
      | "guest"
      | "maid"
      | "handyman"
      | "valuer"
      | "inspector"
      | "fighter"
      | "visitor"
      | "dog"
    >,
    number
  >
> = {
  ...{ door: 1.3, hook: 0.2, litter: 0.35, bin: 0.6, rail: 1.05, bed: 0.75 },
  ...{
    coffee: 1.15,
    mud: 0.1,
    puddle: 0.1,
    phone: 1.25,
    lamp: 1.6,
    switch: 1.6,
  },
  ...{
    linens: 1.7,
    towels: 1.7,
    toilet: 0.8,
    fire: 1,
    douse: 1,
    flue: 1,
    fuses: 1.75,
    ring: 1.2,
    plug: 1.05,
    cord: 1.05,
    looseFuses: 1.75,
    can: 1.3,
    web: 1.5,
    board: 0.1,
    clock: 0.75,
    bell: 1.3,
    wash: 0.75,
    foam: 0.5,
    junk: 0.9,
  },
  ...{ washer: 1.05, dryer: 1.05, cart: 1.35 },
  ...{ juicer: 1.5, trays: 1.35, toaster: 1.4, cooker: 1.25 },
  griddle: 1.4,
  pot: 1.6,
  pass: 1.7,
  ...{ ham: 1.4, cheese: 1.4, tomato: 1.4 },
  ...{ juice: 1.4, sink: 1.35, dishes: 1.35, rack: 1.5, trash: 0.95 },
  ...{ whiskey: 1.5, beer: 1.55, cocktail: 1.5, glasses: 1.3, glass: 1.25 },
  ...{ wardrobe: 1.75, "writing-desk": 0.95, desk: 1.25, hideout: 1.2 },
}

/** Over what E would act on: a guest's head, or the middle of a thing. */
export const overMark = (mark: Mark): Anchor => {
  if ("at" in mark) return overPlace(mark.at)
  if (!("area" in mark)) return overPerson(mark)
  const { kind, area } = mark
  if (kind === "hook") {
    const hook = hookOf(area, CONFIG)
    const over = { ...hook, y: hook.y + MARK_HEIGHTS.hook }
    return ({ view }) => toScreen(view, over)
  }
  const { x, y, width, height } = area
  const middle = { x: x + width / 2, y: y + height / 2 }
  const up = MARK_HEIGHTS[kind]
  return ({ view, groundAt = FLAT }) =>
    toScreen(view, toSpace(middle, up + groundAt(middle)))
}

/** Just above a door, clear of the mark on it, in tiles. */
const OVER_DOOR = 2.1

/** Over a door, for what is heard through it. */
export const overDoor = (door: Rect): Anchor => {
  const over = toSpace(middleOf(door), OVER_DOOR)
  return ({ view }) => toScreen(view, over)
}

/**
 * So high over the phone that what is said there is clear of the head of who
 * stands by it, and of what they answer over that, in tiles.
 */
const OVER_PHONE = 2.75

/** Over the phone at the front desk, for what comes out of it. */
export const overPhone = (phone: Rect): Anchor => {
  const over = toSpace(middleOf(phone), OVER_PHONE)
  return ({ view }) => toScreen(view, over)
}

/** Which way from its point something goes. */
export type Side = "over" | "under" | "left" | "right"

/** How far something beside a point is from it, in CSS pixels. */
export const BESIDE = 24

/**
 * The side of someone at one point that is away from another, beside them, so
 * as not to cover what is over the other's head. Right if there is none.
 */
export const sideAwayFrom = (
  from: ScreenPoint,
  other: ScreenPoint | null,
): "left" | "right" => (other && other.x > from.x ? "left" : "right")

/** What is in the top left corner of the window: how far it reaches, in CSS pixels. */
type Sign = Readonly<{ right: number; bottom: number }>

/** The sign with the clock and the money, unless there is none now. */
const clockSign = (): Sign | null =>
  document.querySelector<HTMLElement>(".clock")?.getBoundingClientRect() ?? null

/**
 * The top left corner of something of this size: over or under the point, in
 * the middle, or beside it and as high as it is, or as near to there as it can
 * be inside the window. Beside it, it goes lower if it must, to start under a
 * height: what is over someone else's head ends there. It also keeps clear of a sign in
 * the top left corner: to the right of it or under it, whichever is less far.
 */
export const placeBy = (
  side: Side,
  { x, y }: ScreenPoint,
  size: WindowSize,
  window: WindowSize,
  below = -Infinity,
  sign: Sign | null = null,
): ScreenPoint => {
  const inside = (start: number, length: number, end: number) =>
    Math.round(Math.max(MARGIN, Math.min(start, end - MARGIN - length)))
  const isBeside = side === "left" || side === "right"
  const left = {
    over: x - size.width / 2,
    under: x - size.width / 2,
    left: x - BESIDE - size.width,
    right: x + BESIDE,
  }[side]
  const top = isBeside
    ? Math.max(y - size.height / 2, below)
    : side === "over"
      ? y - size.height
      : y
  const spot = {
    x: inside(left, size.width, window.width),
    y: inside(top, size.height, window.height),
  }
  if (!sign) return spot
  const [right, under] = [sign.right + MARGIN, sign.bottom + MARGIN].map(
    Math.ceil,
  )
  if (spot.x >= right || spot.y >= under) return spot
  const isRoomBeside = right + size.width <= window.width - MARGIN
  return isRoomBeside && right - spot.x <= under - spot.y
    ? { ...spot, x: right }
    : { ...spot, y: inside(under, size.height, window.height) }
}

type FloatingProps = Readonly<{
  pictures: Pictures
  by: Anchor
  /** Where it goes from its point, or what decides that in each picture. */
  side?: Side | ((picture: Picture) => Side)
  /** What it stays under if it is beside its point, or nothing. */
  below?: Anchor
  /** Whether it keeps clear of the sign with the clock and the money. */
  clearOfClock?: boolean
  children: ReactNode
}>

/**
 * Keeps what is in it by a point of the game, in step with every picture.
 * React has no part in that, or it would have to render for each of them.
 */
export const Floating = ({
  pictures,
  by,
  side = "over",
  below,
  clearOfClock = false,
  children,
}: FloatingProps) => {
  const ref = useRef<HTMLDivElement>(null)
  useEachPicture(pictures, (picture) => {
    const element = ref.current
    if (!element) return
    const point = by(picture)
    element.style.visibility = point ? "visible" : "hidden"
    if (!point) return
    // Moving it doesn't change its size, so asking for that costs nothing.
    const size = { width: element.offsetWidth, height: element.offsetHeight }
    const way = typeof side === "function" ? side(picture) : side
    const { x, y } = placeBy(
      way,
      point,
      size,
      picture.view,
      below?.(picture)?.y,
      clearOfClock ? clockSign() : null,
    )
    element.style.transform = `translate(${x}px, ${y}px)`
  })
  return (
    <div ref={ref} className="floating">
      {children}
    </div>
  )
}
