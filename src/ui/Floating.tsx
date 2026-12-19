import { useRef, type ReactNode } from "react"
import {
  toScreen,
  type ScreenPoint,
  type WindowSize,
} from "@/src/render/camera"
import type { Picture } from "@/src/render/gameView"
import { bedsIn, headOf, inBedAt } from "@/src/render/inBed"
import { placeBetween } from "@/src/render/smoothing"
import { toSpace } from "@/src/render/space"
import type { GameState } from "@/src/sim/state"
import type { Rect, World } from "@/src/sim/world"
import type { Person } from "./hud"
import { useEachPicture, type Pictures } from "./pictures"

/** The point in the window that something is by, or null to hide it. */
export type Anchor = (picture: Picture) => ScreenPoint | null

/** Just above someone's head, in tiles. */
export const HEAD_HEIGHT = 1.6

/** How far things stay from the window's edges, in CSS pixels. */
const MARGIN = 8

/** Over someone's head, right where they are drawn. */
export const overPerson =
  ({ kind, id }: Person): Anchor =>
  ({ frame: { previous, current, alpha }, view }) => {
    const placeIn = ({ players, guests }: GameState) =>
      (kind === "player" ? players : guests).find((each) => each.id === id)
        ?.place
    const place = placeIn(current)
    if (!place) return null
    const drawn = placeBetween(placeIn(previous), place, alpha)
    return toScreen(view, toSpace(drawn, HEAD_HEIGHT))
  }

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
  ({ view }) => {
    const ahead = (width + height) / 4
    const front = { x: x + width / 2 + ahead, y: y + height / 2 + ahead }
    return toScreen(view, toSpace(front))
  }

/**
 * The top left corner of something of this size: over or under the point, in
 * the middle, or as near to there as it can be inside the window.
 */
export const placeBy = (
  side: "over" | "under",
  { x, y }: ScreenPoint,
  size: WindowSize,
  window: WindowSize,
): ScreenPoint => {
  const inside = (start: number, length: number, end: number) =>
    Math.round(Math.max(MARGIN, Math.min(start, end - MARGIN - length)))
  const top = side === "over" ? y - size.height : y
  return {
    x: inside(x - size.width / 2, size.width, window.width),
    y: inside(top, size.height, window.height),
  }
}

type FloatingProps = Readonly<{
  pictures: Pictures
  by: Anchor
  side?: "over" | "under"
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
    const { x, y } = placeBy(side, point, size, picture.view)
    element.style.transform = `translate(${x}px, ${y}px)`
  })
  return (
    <div ref={ref} className="floating">
      {children}
    </div>
  )
}
