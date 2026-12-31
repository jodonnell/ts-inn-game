import { useRef } from "react"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import { TILE } from "@/src/outside/town/sim/place"
import { atEdge } from "@/src/outside/town/ui/edge"
import { useEachPicture, type PicturesSeen } from "@/src/shared/ui/pictures"
import type { Point } from "@/src/shared/sim/places"
import type { With } from "@/src/game/sim/refuge/state"
import type { Next, SignId } from "./guide"
import { nextText, SIGNS } from "./words"

/* What tells somebody who has never played what to do next, and where. */

export const Guide = ({
  next,
  isHelped,
}: Readonly<{ next: Next; isHelped: boolean }>) => (
  <div className="refuge-guide" role="note">
    {next === "leave" && (
      <p>
        <kbd>WASD</kbd> walk <kbd>E</kbd> talk, use
      </p>
    )}
    <p>{nextText(next, isHelped)}</p>
  </div>
)

/** So high over the ground it hangs, in tiles. */
const HIGH = 2.3
/** What a sign at the edge keeps clear of. */
const WRITTEN = ".refuge-needs, .open-menu, .refuge-open, .refuge-guide"

/** Over a place, or at the edge of the window on that side while it is out of sight. */
const Sign = ({
  id,
  x,
  y,
  pictures,
}: Point & Readonly<{ id: SignId; pictures: PicturesSeen<StreetPicture> }>) => {
  const ref = useRef<HTMLDivElement>(null)
  const arrow = useRef<HTMLElement>(null)
  useEachPicture(pictures, ({ toScreen, size }) => {
    const element = ref.current
    if (!element || !arrow.current) return
    const spot = toScreen({ x: x / TILE, y: HIGH, z: y / TILE })
    const written = [...document.querySelectorAll(WRITTEN)].map((each) =>
      each.getBoundingClientRect(),
    )
    const edge = atEdge(spot, size, written)
    const at = edge ?? spot
    const way = edge
      ? Math.atan2(spot.y - size.height / 2, spot.x - size.width / 2)
      : Math.PI / 2
    element.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`
    arrow.current.style.transform = `rotate(${way}rad)`
  })
  return (
    <div ref={ref} className="refuge-sign">
      <span>{SIGNS[id]}</span>
      <i ref={arrow} />
    </div>
  )
}

export const Signs = ({
  signs,
  near,
  pictures,
}: Readonly<{
  signs: readonly (Point & Readonly<{ id: SignId }>)[]
  /** What one is at already, and has the key for. */
  near: With | null
  pictures: PicturesSeen<StreetPicture>
}>) =>
  signs
    .filter(({ id }) => id !== near)
    .map((each) => <Sign key={each.id} {...{ ...each, pictures }} />)
