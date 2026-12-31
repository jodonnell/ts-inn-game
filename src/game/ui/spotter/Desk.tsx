import { useLayoutEffect, useRef, useState } from "react"
import { DRONE, type Drone } from "@/src/game/sim/spotter/drone"
import { GADGETS, gadgetAt, NAMES } from "@/src/game/sim/spotter/places"
import { isVital, neededIn, seenIn } from "@/src/game/sim/spotter/scouting"
import { CREW_IDS } from "@/src/game/sim/spotter/crew"
import { HUNTER_IDS } from "@/src/game/sim/spotter/hunters"
import { walkerOf } from "@/src/game/sim/spotter/seats"
import type { ShiftLight } from "@/src/game/sim/spotter/shift"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { along, farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { BLOCKS, toWorld } from "@/src/outside/town/sim/map/twisted"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { StreetPlaying } from "@/src/outside/town/ui/StreetYardHud"
import { isLocked } from "@/src/game/sim/spotter/lock"
import { clockText } from "@/src/outside/town/ui/townHud"
import type { ScreenPoint } from "@/src/shared/render/camera"
import { middleOf, type Point, type Rect } from "@/src/shared/sim/places"
import { useEachPicture } from "@/src/shared/ui/pictures"
import { laidOut, shownAt, type Label } from "./placing"
import { WalkerHearts } from "./WalkerHearts"
import { lootText, SHIFT_WORDS } from "./words"

/* What who flies the drone has over its picture: names of places, their friend, and how high it is. */

const TILE = 3200
const PLACES = BLOCKS.map(({ id, area }) => ({
  ...{ id, name: NAMES[id] },
  middle: { x: area.x + area.width / 2, y: area.y + area.depth / 2 },
}))
/** The first block is home. */
const HOME = PLACES[0].id
/** So near to the edge of the window the friend is shown who is beyond it, in pixels. */
const EDGE = 34

/** What lies over the picture, and would hide the walker. */
const COVERS =
  ".lock-pad, .pilot-notes, .refuge-needs, .helper-says, .spotter-desk :is(.tells, .keys, .orders, .ring)"
/** So much room each mark has to itself, in pixels. */
const ROOM = 26
const roomAt = ({ x, y }: ScreenPoint, height = ROOM): Rect => ({
  ...{ x: x - ROOM / 2, y: y - ROOM / 2 },
  ...{ width: ROOM, height },
})

/** With so few seconds of air left it is time to be home. */
const SHORT = 45

/** At the top it is so many meters up. */
const METERS = 120
export const heightOf = ({ up }: Drone) =>
  Math.round((3 + (up / DRONE.top) * (METERS - 3)) / 3) * 3

const put = (
  element: HTMLElement | null | undefined,
  { x, y }: ScreenPoint,
) => {
  if (element)
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
}
/** Who is there, each in a shape of their own, for who can't go by the colours. */
const SHAPES = {
  friend: "M2 4 H22 L12 21Z",
  hunter: "M12 1 L23 12 L12 23 L1 12Z",
  // From above, with its nose to the right
  car: "M1 6 H15 L23 12 L15 18 H1Z",
  slow: "M3 22 V11 A9 9 0 0 1 21 11 V22 L16.5 18 L12 22 L7.5 18Z",
}
const Shape = ({ of }: Readonly<{ of: keyof typeof SHAPES }>) => (
  <svg viewBox="-1 -1 26 26" aria-hidden="true">
    <path d={SHAPES[of]} />
  </svg>
)
/** All that hunt who are marked, wherever they come from. */
const MARKED: readonly string[] = [...HUNTER_IDS, ...CREW_IDS]
const onGround = ({ x, y }: Point) => ({ x: x / TILE, y: 0, z: y / TILE })

export type DeskProps = Readonly<{
  pictures: StreetPlaying["pictures"]
  now: () => SpotterState
  /** How high it is, in meters. */
  high: number
  /** How long the walker can still be outdoors, in seconds, while they are out. */
  air: number | null
  /** How soon the town moves. */
  light: ShiftLight
  /** What can be set off from here, if anything, and for how many seconds it still rests. */
  gadget?: string
  wait: number
  /** Whether it can't be set off for a moment, as one has just searched here. */
  isHeld?: boolean
  /** For how many seconds the drone lies there yet, or zero. */
  lies: number
  /** What could be searched from here. */
  spot?: string
  setOff: () => void
  /** Sends a helper to where the drone is, or home. It is missing with a friend, who is told. */
  send?: (to: "here" | "home") => void
  /** What who walks is called. */
  walks: string
}>

export const Desk = ({
  pictures,
  now,
  high,
  air,
  light,
  gadget,
  wait,
  isHeld = false,
  lies,
  spot,
  setOff,
  send,
  walks,
}: DeskProps) => {
  const names = useRef(new Map<string, HTMLElement | null>())
  const spots = useRef(new Map<string, HTMLElement | null>())
  const things = useRef(new Map<string, HTMLElement | null>())
  const hunters = useRef(new Map<string, HTMLElement | null>())
  const friend = useRef<HTMLElement>(null)
  const traps = useRef<(HTMLElement | null)[]>([])
  const slow = useRef<HTMLElement>(null)
  const car = useRef<HTMLElement>(null)
  const covers = useRef<readonly Rect[]>([])
  /** How large each text is, by the element that has it. */
  const sizes = useRef(new Map<HTMLElement, Omit<Label, "id" | "x" | "y">>())
  const sizeOf = (element: HTMLElement) => {
    const known = sizes.current.get(element)
    if (known) return known
    const { offsetWidth: width, offsetHeight: height } = element
    sizes.current.set(element, { width, height })
    return { width, height }
  }
  // Only when something of it is another: asking for it in each picture would be slow.
  useLayoutEffect(() => {
    sizes.current.clear()
    covers.current = [...document.querySelectorAll(COVERS)].map((each) => {
      const { x, y, width, height } = each.getBoundingClientRect()
      return { x, y, width, height }
    })
  })
  useEachPicture(pictures, ({ toScreen, placeOf, size }) => {
    const { yard: shown, hunt: goes } = now()
    const { map } = shown
    /** What none of the words may cover, or be behind. */
    const marks: Rect[] = [...covers.current]
    /** The words, with how much each matters: the least first. */
    const words: (Label &
      Readonly<{ sign: HTMLElement; rank: number; isKept?: boolean }>)[] = []
    PLACES.forEach(({ id, middle }, i) => {
      const sign = names.current.get(id)
      const at = toScreen(onGround(toWorld(map, i, middle)))
      if (sign)
        words.push({
          ...{ id, sign, rank: 1, isKept: true },
          ...at,
          ...sizeOf(sign),
        })
    })
    GADGETS.forEach(({ id }, i) => {
      const at = toScreen(onGround(gadgetAt(map, i)))
      put(spots.current.get(id), at)
      marks.push({ x: at.x - 8, y: at.y - 8, width: 16, height: 16 })
    })
    for (const each of mapOf(map).spots) {
      const sign = things.current.get(each.id)
      if (!sign) continue
      const place = middleOf(each)
      const at = toScreen(onGround(place))
      const far = farBetween(place, goes.drone)
      // All that is in there is only read from right over it.
      const under = far < DRONE.searches ? "yes" : "no"
      if (sign.dataset.under !== under) sizes.current.delete(sign)
      sign.dataset.under = under
      if (!sign.dataset.known) {
        put(sign, at)
        continue
      }
      const isKept = sign.dataset.vital !== undefined
      words.push({
        ...{ id: each.id, sign, isKept, ...at, ...sizeOf(sign) },
        rank: isKept ? 0 : 2 + far,
      })
    }
    for (const id of MARKED) {
      const sign = hunters.current.get(id)
      if (!sign) continue
      const foe = shown.foes[id]
      const place = foe && (placeOf(id) ?? onGround(foe))
      sign.hidden = !place
      if (!place) continue
      const at = toScreen({ ...place, y: 2.6 })
      put(sign, at)
      marks.push(roomAt(at))
      const isAfter = foe.mind?.mood === "chases" || foe.mind?.mood === "seeks"
      sign.dataset.after = isAfter ? "yes" : "no"
    }
    goes.traps.forEach((trap, i) =>
      put(traps.current[i], toScreen(onGround(trap))),
    )
    if (slow.current) {
      slow.current.hidden = !goes.slow
      if (goes.slow) {
        const at = toScreen({ ...onGround(goes.slow), y: 3.2 })
        put(slow.current, at)
        marks.push(roomAt(at))
      }
    }
    if (car.current) {
      car.current.hidden = !goes.car
      if (goes.car) {
        const { way, stops } = goes.car
        const by = along(way, 2 * TILE)
        const nose = { x: goes.car.x + by.x, y: goes.car.y + by.y }
        const at = toScreen(onGround(goes.car))
        const to = toScreen(onGround(nose))
        const { turn, ...seen } = shownAt(at, size, covers.current, EDGE)
        const { style, dataset } = car.current
        put(car.current, seen)
        dataset.isAway = turn === null ? "no" : "yes"
        dataset.sees = stops ? "yes" : "no"
        const drives = Math.atan2(to.y - at.y, to.x - at.x)
        style.setProperty("--drives", `${drives.toFixed(2)}rad`)
        style.setProperty("--to", `${(turn ?? 0).toFixed(2)}rad`)
        marks.push(roomAt(seen))
      }
    }
    const walker = placeOf(walkerOf(now()))
    if (walker && friend.current) {
      const at = toScreen({ ...walker, y: 2.4 })
      const { turn, ...seen } = shownAt(at, size, covers.current, EDGE)
      put(friend.current, seen)
      friend.current.dataset.isAway = turn === null ? "no" : "yes"
      // It points down by itself.
      const by = turn === null ? 0 : turn - Math.PI / 2
      friend.current.style.setProperty("--turn", `${by.toFixed(2)}rad`)
      // Down to their feet
      const feet = toScreen({ ...walker, y: 0 })
      marks.push(roomAt(seen, turn === null ? ROOM + feet.y - at.y : ROOM))
    }
    const all = words.toSorted((one, other) => one.rank - other.rank)
    const moves = laidOut(all, marks)
    for (const { id, sign, x, y, isKept } of all) {
      const by = moves.get(id) ?? null
      put(sign, { x, y: y + (by ?? 0) })
      sign.dataset.isFolded = by === null && !isKept ? "yes" : "no"
    }
  })
  const state = now()
  const { yard, hunt } = state
  const walker: Fighter | undefined = yard.fighters[walkerOf(state)]
  /** Up high there would only be too many of them. */
  const isLow = hunt.drone.up <= DRONE.reachesFrom
  const vitalIn = (id: string) => neededIn(state, id).filter(isVital)
  /** What is in there, as far as they know: first what somebody needs. */
  const foundIn = (id: string) => {
    const seen = seenIn(state, id)
    if (!seen) return "◇"
    const vital = vitalIn(id)
    const needed = neededIn(state, id).filter((each) => !vital.includes(each))
    const others = seen.what.filter(
      (each) => !vital.includes(each) && !needed.includes(each),
    )
    const goesOn = seen.isDone ? "" : hunt.scouts === id ? "searching…" : "?"
    return (
      <>
        {vital.length > 0 && <strong>{lootText(vital)}</strong>}
        {needed.length > 0 && (
          <span className="needed">{lootText(needed)}</span>
        )}
        {others.length > 0 && (
          <>
            <span className="others">{lootText(others)}</span>
            <span className="more">+{others.length}</span>
          </>
        )}
        {goesOn || (seen.what.length === 0 && "empty")}
      </>
    )
  }
  const [first] = useState(yard.map)
  const does = GADGETS.find(({ id }) => id === gadget)?.does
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
          {id === HOME && isLocked(state) && <i className="locked">LOCKED</i>}
        </b>
      ))}
      {GADGETS.map(({ id }) => (
        <b
          className={id === gadget ? "gadget near" : "gadget"}
          key={id}
          ref={(element) => void spots.current.set(id, element)}
        >
          ◉
        </b>
      ))}
      {mapOf(yard.map)
        // From up high only what is vital
        .spots.filter(({ id }) => isLow || vitalIn(id).length > 0)
        .map(({ id }) => (
          <b
            className={id === spot ? "thing near" : "thing"}
            data-known={hunt.known[id] ? true : undefined}
            data-vital={vitalIn(id).length > 0 ? true : undefined}
            data-is-high={!isLow}
            key={id}
            ref={(element) => void things.current.set(id, element)}
          >
            {foundIn(id)}
          </b>
        ))}
      {MARKED.map((id) => (
        <b
          className="hunter"
          key={id}
          hidden
          ref={(element) => void hunters.current.set(id, element)}
        >
          {/* What it hunts by is for the pilot to find out. */}
          <Shape of="hunter" />
        </b>
      ))}
      {/* The walker sees neither of these. */}
      {isLow &&
        hunt.traps.map((_, i) => (
          <b
            className="trap"
            key={i}
            ref={(element) => void (traps.current[i] = element)}
          >
            ✕
          </b>
        ))}
      <b className="slow" hidden ref={slow}>
        <Shape of="slow" />
      </b>
      <b className="car" hidden ref={car}>
        <Shape of="car" />
        <i />
      </b>
      <b className="friend" ref={friend}>
        <Shape of="friend" />
      </b>
      <div className="tells">
        <h1>
          <b>● REC</b> DRONE {high} m
        </h1>
        <div className="walker">
          {air !== null && (
            <p className="air" data-is-short={air <= SHORT}>
              {walks.toUpperCase()}: AIR <strong>{clockText(air)}</strong>
            </p>
          )}
          {walker && <WalkerHearts walker={walker} />}
        </div>
        <p className="shift-light" data-light={light} role="status">
          <i /> {SHIFT_WORDS[light]}
        </p>
      </div>
      {lies > 0 && (
        <p className="down" role="status">
          DRONE DOWN
          <small>something knocked it out of the air</small>
          <small>back up in {lies} s</small>
        </p>
      )}
      {yard.map !== first && (
        // Anew for each map, for it to come and go
        <p className="shifts" key={yard.map}>
          THE TOWN IS SHIFTING
        </p>
      )}
      <div className="keys">
        <p>
          <kbd>WASD</kbd> fly <kbd>Space</kbd> up <kbd>Shift</kbd> down
        </p>
        <p>
          {isLow ? (
            <>
              <kbd>E</kbd> search, or make noise
            </>
          ) : (
            "Fly lower to search or make noise"
          )}
        </p>
      </div>
      {send && (
        <div className="orders">
          {(["here", "home"] as const).map((to) => (
            <button
              type="button"
              key={to}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => send(to)}
            >
              {to === "here" ? "Go where I am (Q)" : "Come home (H)"}
            </button>
          ))}
        </div>
      )}
      {spot && hunt.scouts !== spot && (
        <button
          type="button"
          className="ring"
          onMouseDown={(event) => event.preventDefault()}
          onClick={setOff}
        >
          ◇ Search it (E)
        </button>
      )}
      {does && (
        <button
          type="button"
          className="ring sets-off"
          disabled={wait > 0 || isHeld}
          // It mustn't keep the focus, or the keys that fly would press it.
          onMouseDown={(event) => event.preventDefault()}
          onClick={setOff}
        >
          {wait > 0 ? `Again in ${wait} s` : `◉ ${does} (E)`}
        </button>
      )}
    </div>
  )
}
