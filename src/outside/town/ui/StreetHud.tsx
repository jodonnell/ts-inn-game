import { useLayoutEffect, useRef, type RefObject } from "react"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { doesAtPump } from "@/src/outside/town/sim/pumping"
import { carBeside } from "@/src/outside/town/sim/siphoning"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { PicturesSeen } from "@/src/shared/ui/pictures"
import { useEachPicture } from "@/src/shared/ui/pictures"
import type { Locale } from "@/src/shared/ui/locale"
import { atEdge, type Box } from "./edge"
import { Loud } from "./Loud"
import { SearchWindow } from "./SearchWindow"
import {
  clockText,
  NO_KEY,
  type Clock,
  type Hint,
  type StreetHud as StreetHudState,
  type Tip,
} from "./townHud"
import {
  TOWN_WORDS,
  townWordsOf,
  type TownWords,
  type TripWords,
} from "./townWords"
import "./town.css"

type Shown = PicturesSeen<StreetPicture>

const UNITS = 3200
/** All that is written over the street and stays where it is: marks keep clear of it. */
const WRITTEN = [
  ...[".yard-own", ".open-menu", ".yard-last", ".yard-says > *"],
  ...[".town-says > *", ".town-prompt", ".town-search"],
  ...[".town-new > *", ".town-tip", ".raid-hotbar", ".town-clock"],
].join()

/**
 * Measures where all that is, whenever any of it may have changed. It stands before the marks,
 * so that it does so first.
 */
const Measure = ({
  pictures,
  writtenRef,
}: Readonly<{ pictures: Shown; writtenRef: RefObject<readonly Box[]> }>) => {
  const ref = useRef<HTMLDivElement>(null)
  const size = pictures.latest()?.size
  const measure = () => {
    const all = ref.current?.parentElement?.querySelectorAll(WRITTEN) ?? []
    writtenRef.current = [...all].map((each) => each.getBoundingClientRect())
  }
  useLayoutEffect(measure)
  const lastRef = useRef(size)
  useEachPicture(pictures, ({ size: now }) => {
    const was = lastRef.current
    if (was?.width === now.width && was.height === now.height) return
    lastRef.current = now
    measure()
  })
  return <div ref={ref} hidden />
}

/** Something to go to: over it if it is seen, or else at the edge of the window on that side. */
export const EdgeMark = ({
  pictures,
  kind,
  label,
  at,
  writtenRef,
}: Readonly<{
  pictures: Shown
  writtenRef: RefObject<readonly Box[]>
  kind: "home" | "bag" | "fuel"
  label: string
  at: (picture: StreetPicture) => Readonly<{ x: number; y: number }> | null
}>) => {
  const ref = useRef<HTMLDivElement>(null)
  const arrow = useRef<HTMLElement>(null)
  useEachPicture(pictures, (picture) => {
    const element = ref.current
    if (!element) return
    const place = at(picture)
    const { width, height } = picture.size
    const spot =
      place &&
      picture.toScreen({ x: place.x / UNITS, y: 0.6, z: place.y / UNITS })
    const edge = spot && atEdge(spot, picture.size, writtenRef.current)
    element.hidden = !edge
    if (!edge) return
    const [dx, dy] = [spot.x - width / 2, spot.y - height / 2]
    element.style.transform = `translate(${edge.x}px, ${edge.y}px) translate(-50%, -50%)`
    if (arrow.current)
      arrow.current.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`
  })
  return (
    <div ref={ref} className={`town-edge ${kind}`} hidden>
      <i ref={arrow} />
      <span className="paper-tag">{label}</span>
    </div>
  )
}

/** How full the backpack is, by its places. */
const Places = ({
  used,
  most,
  label,
}: Readonly<{ used: number; most: number; label: string }>) => (
  <span className="town-places" role="img" aria-label={label}>
    {Array.from({ length: most }, (_, i) => (
      <i key={i} data-is-full={i < used} />
    ))}
  </span>
)

/** As the clock of the inn has it, but only every five minutes. */
const timeOf = (minute: number) => {
  const now = (Math.floor(minute / 5) * 5) % (24 * 60)
  return [Math.floor(now / 60), now % 60]
    .map((each) => `${each}`.padStart(2, "0"))
    .join(":")
}

/** How long one can still be outdoors. */
const OutdoorClock = ({
  clock: { seconds, state },
  label,
}: Readonly<{ clock: Clock; label: string }>) => (
  <div
    className="town-clock framed-sign"
    role="timer"
    aria-label={label}
    data-state={state}
  >
    {clockText(seconds)}
  </div>
)

const homeAt = ({ yard }: StreetPicture) => {
  const { x, y, width, height } = mapOf(yard.map).home.door
  return { x: x + width / 2, y: y + height / 2 }
}

/** What time it is, how full the backpack is and what that is worth, under the hearts. */
export const Carried = ({
  locale,
  hud: { used, most, worth, loud },
  minute,
  trip,
}: Readonly<{
  locale: Locale
  hud: StreetHudState
  minute: number
  trip?: TripWords
}>) => {
  const text = TOWN_WORDS[locale]
  return (
    <div className="town-carried framed-sign">
      {!trip && <time>{timeOf(minute)}</time>}
      <Places
        {...{ used, most }}
        label={`${text.pack} ${text.places_(used, most)}`}
      />
      <Loud {...{ loud, text }} />
      {!trip && worth > 0 && <b>{text.worth(worth)}</b>}
    </div>
  )
}

/** With what something is done: keys, or a gamepad if one has that in hand. */
const Keys = ({ keys, pad }: Readonly<{ keys?: string; pad?: string }>) => (
  <>
    {keys && <kbd className="by-keys">{keys}</kbd>}
    {pad && <kbd className="by-pad">{pad}</kbd>}
  </>
)

/** What to do now, and with what. */
const HintLine = ({ keys, pad, does }: TownWords["hints"][Hint]) => (
  <p className="town-hint">
    <Keys {...{ keys, pad }} /> {does}
  </p>
)

const carAt = ({ yard, town }: StreetPicture) => {
  const { cars = {} } = town?.night ?? {}
  return mapOf(yard.map).cars?.find(({ id }) => id in cars)?.cap ?? null
}

/** What there is over the street besides the fight. */
export const StreetHud = ({
  locale,
  hud,
  pictures,
  playerId,
  pocket,
  isHomeUnmarked,
  trip,
  tip = null,
}: Readonly<{
  locale: Locale
  hud: StreetHudState
  pictures: Shown
  playerId: string
  pocket: Pocket | undefined
  isHomeUnmarked?: boolean
  trip?: TripWords
  tip?: Tip | null
}>) => {
  const text = townWordsOf(locale, pictures.latest()?.town?.map)
  const writtenRef = useRef<readonly Box[]>([])
  const bags = pictures.latest()?.town?.night?.bags ?? []
  return (
    <>
      <Measure {...{ pictures, writtenRef }} />
      {hud.clock && <OutdoorClock clock={hud.clock} label={text.outdoors} />}
      {!isHomeUnmarked && (
        <EdgeMark
          {...{ pictures, writtenRef, kind: "home", at: homeAt }}
          label={text.home}
        />
      )}
      {hud.hint === "fuel" && (
        <EdgeMark
          {...{ pictures, writtenRef, kind: "fuel", at: carAt }}
          label={text.fuel}
        />
      )}
      {bags.map(({ owner }, i) => (
        <EdgeMark
          key={owner}
          {...{ pictures, writtenRef, kind: "bag" }}
          label={owner === playerId ? text.yourSuitcase : text.friendsSuitcase}
          at={({ town }) => town?.night?.bags[i] ?? null}
        />
      ))}
      <div className="town-says" aria-live="polite">
        {hud.clock?.seconds === 0 && <p className="warns">{text.outOfTime}</p>}
        {hud.hint && <HintLine {...text.hints[hud.hint]} />}
        {hud.left && <p>{text.errands[hud.left].after}</p>}
        {hud.isDawnNear && <p className="warns">{text.dawn}</p>}
        {hud.leaves && (
          <p>{hud.leaves === "in" ? text.leaving : text.leavingSomebody}</p>
        )}
      </div>
      {hud.prompt && (
        <p className="town-prompt framed-sign" aria-live="polite">
          {!NO_KEY.includes(hud.prompt) && <Keys keys="E" pad="A" />}{" "}
          {hud.prompt !== "leave"
            ? text.does[hud.prompt]
            : hud.errand && text.errands[hud.errand].leave}
        </p>
      )}
      {hud.open && pocket && (
        <SearchWindow {...{ open: hud.open, text, pocket, trip }} />
      )}
      {trip && tip && !hud.open && !hud.prompt && (
        <p className="town-tip" aria-live="polite">
          {trip.tips[tip].map(({ does, ...keys }) => (
            <span key={does}>
              <Keys {...keys} /> {does}
            </span>
          ))}
        </p>
      )}
      {!trip && hud.isNew && !hud.open && !hud.prompt && (
        <div className="town-new">
          <p>{text.goHome}</p>
          <dl className="yard-keys">
            {text.keys.map(([key, does]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{does}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  )
}

/** For how full the can at the pump is, from 0 to 1, for who is beside it. */
export const pumpedShare =
  (playerId: string) =>
  ({ yard, town }: StreetPicture): number | null => {
    const night = town?.night
    const own = yard.fighters[playerId]
    if (!night?.pump) return null
    const does = doesAtPump(mapOf(yard.map), night, playerId, own)
    return does === "pumping" ? night.pump.ran / NIGHT.pump.takes : null
  }

/** For how much of its fuel is out of the car whose filler one is beside, from 0 to 1. */
export const siphonedShare =
  (playerId: string) =>
  ({ yard, town }: Pick<StreetPicture, "yard" | "town">): number | null => {
    const night = town?.night
    const own = yard.fighters[playerId]
    const car = night && carBeside(mapOf(yard.map), night, own)
    const ran = (car && night.cars?.[car.id]) || 0
    return ran > 0 ? ran / NIGHT.siphon.takes : null
  }

/** For how far somebody is out of what they are shut into, or on their feet, from 0 to 1. */
export const freedShare =
  (who: "captive" | "stray") =>
  ({ town }: StreetPicture): number | null => {
    const each = town?.night?.[who]
    return each?.does === "waits" && each.helped > 0
      ? each.helped / NIGHT.freed.helped
      : null
  }
