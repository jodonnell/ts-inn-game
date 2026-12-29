import { useRef } from "react"
import { DRONE, phoneBy, type Drone } from "@/src/game/sim/spotter/drone"
import { layoutOf } from "@/src/game/sim/spotter/layouts"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { REFUGE_TOWN } from "@/src/outside/town/sim/map/refuge"
import type { PlaceId } from "@/src/outside/town/sim/map/kinds"
import type { StreetPlaying } from "@/src/outside/town/ui/StreetYardHud"
import type { ScreenPoint } from "@/src/shared/render/camera"
import { useEachPicture } from "@/src/shared/ui/pictures"

/* What who flies the drone has over its picture: names of places, their friend, and how high it is. */

const NAMES = {
  ...{ dinerLot: "HOME", ambulance: "CLEARING", loggers: "BUNKS" },
  ...{ workshop: "SHED", camp: "TENT", pumps: "PUMPS" },
  ...{ gasStation: "SHOP", scrapyard: "SCRAP" },
} satisfies Partial<Record<PlaceId, string>>
const PLACES = REFUGE_TOWN.places.flatMap(({ id, at }) =>
  id in NAMES
    ? [{ id, name: NAMES[id as keyof typeof NAMES], x: at.x, z: at.y }]
    : [],
)
const RINGING: ReadonlySet<string> = new Set(
  layoutOf(0).phones.map(({ id }) => id),
)
const WALKER = "p1"
/** So near to the edge of the window the friend is shown who is beyond it, in pixels. */
const EDGE = 34

/** At the top it is so many meters up. */
const METERS = 120
export const heightOf = ({ up }: Drone) =>
  Math.round((3 + (up / DRONE.top) * (METERS - 3)) / 3) * 3

const put = (element: HTMLElement | null, { x, y }: ScreenPoint) => {
  if (element)
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
}

export type DeskProps = Readonly<{
  pictures: StreetPlaying["pictures"]
  now: () => SpotterState
  /** How high it is, in meters. */
  high: number
  /** For how many seconds no phone rings. */
  wait: number
  ring: () => void
}>

export const Desk = ({ pictures, now, high, wait, ring }: DeskProps) => {
  const names = useRef(new Map<string, HTMLElement | null>())
  const friend = useRef<HTMLElement>(null)
  useEachPicture(pictures, ({ toScreen, placeOf, size }) => {
    for (const { id, x, z } of PLACES)
      put(names.current.get(id) ?? null, toScreen({ x, y: 0, z }))
    const at = placeOf(WALKER)
    if (!at) return
    const { x, y } = toScreen({ ...at, y: 2.4 })
    const within = (value: number, most: number) =>
      Math.max(EDGE, Math.min(most - EDGE, value))
    put(friend.current, {
      ...{ x: within(x, size.width), y: within(y, size.height) },
    })
  })
  const phone = phoneBy(now().hunt.drone)
  return (
    <div className="spotter-desk">
      <i className="lines" />
      <i className="cross" />
      {PLACES.map(({ id, name }) => (
        <b
          className="place"
          key={id}
          ref={(element) => void names.current.set(id, element)}
        >
          {name}
          {RINGING.has(id) && " ☎"}
        </b>
      ))}
      <b className="friend" ref={friend}>
        ▼
      </b>
      <h1>
        <b>● REC</b> DRONE {high} m
      </h1>
      <p className="keys">
        <kbd>WASD</kbd> fly <kbd>Space</kbd> up <kbd>Shift</kbd> down
      </p>
      {phone && (
        <button
          type="button"
          className="ring"
          disabled={wait > 0}
          // It mustn't keep the focus, or the keys that fly would press it.
          onMouseDown={(event) => event.preventDefault()}
          onClick={ring}
        >
          {wait > 0 ? `Line dead for ${wait} s` : "Ring the phone here (E)"}
        </button>
      )}
    </div>
  )
}
