import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type RefObject,
} from "react"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import type { Mark } from "@/src/outside/town/session/places"
import type { Pocket } from "@/src/outside/town/session/pocket"
import { FOUND } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { LootId } from "@/src/outside/town/sim/place"
import { doesAtPump } from "@/src/outside/town/sim/pumping"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { PicturesSeen } from "@/src/shared/ui/pictures"
import { useEachPicture } from "@/src/shared/ui/pictures"
import type { Locale } from "@/src/shared/ui/locale"
import { atEdge, type Box } from "./edge"
import { RARITY_COLORS } from "./rarity"
import { NO_KEY, type Open, type StreetHud as StreetHudState } from "./townHud"
import { TOWN_WORDS, type TownWords } from "./townWords"
import "./town.css"

type Shown = PicturesSeen<StreetPicture>

const UNITS = 3200
/** All that is written over the street and stays where it is: marks keep clear of it. */
const WRITTEN = [
  ...[".yard-own", ".open-menu", ".yard-last", ".yard-says > *"],
  ...[".town-carried", ".town-says > *", ".town-prompt", ".town-search"],
  ...[".town-new > *", ".raid-hands"],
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
const EdgeMark = ({
  pictures,
  kind,
  label,
  at,
  writtenRef,
}: Readonly<{
  pictures: Shown
  writtenRef: RefObject<readonly Box[]>
  kind: "home" | "bag"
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
      <span>{label}</span>
    </div>
  )
}

const styleOf = (what: LootId) =>
  ({ "--rarity": RARITY_COLORS[FOUND[what].rarity] }) as CSSProperties

const Thing = ({
  what,
  text,
  number,
  isMarked,
  fits = true,
  onPoint,
  onPick,
}: Readonly<{
  what: LootId
  text: TownWords
  number?: number
  isMarked: boolean
  fits?: boolean
  onPoint: () => void
  onPick: () => void
}>) => {
  const { size, worth } = FOUND[what]
  return (
    <button
      type="button"
      className="town-thing"
      style={styleOf(what)}
      data-is-marked={isMarked}
      data-fits={fits}
      title={text.uses[what]}
      // So that a click never gives it focus.
      onMouseDown={(event) => event.preventDefault()}
      onMouseEnter={onPoint}
      onClick={onPick}
    >
      {number !== undefined && <kbd>{number}</kbd>}
      <b>{text.loot[what]}</b>
      <span className="pips" aria-hidden="true">
        {Array.from({ length: size }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      <small>{text.worth(worth)}</small>
    </button>
  )
}

/** What lies in a cupboard, beside what is in the backpack. */
const SearchWindow = ({
  open,
  text,
  pocket,
}: Readonly<{ open: Open; text: TownWords; pocket: Pocket }>) => {
  const mark = useSyncExternalStore(pocket.watch, pocket.mark)
  const isOn = (side: Mark["side"], i: number) =>
    mark?.side === side && mark.i === i
  const next = open.there.findIndex((each) => "isCovered" in each)
  const marked =
    mark &&
    (mark.side === "pack"
      ? open.pack[mark.i]
      : (open.there[mark.i] as { what?: LootId | null } | undefined)?.what)
  const isEmpty = open.there.every((each) => "what" in each && !each.what)
  return (
    <div className="town-search" role="dialog" aria-label={text.does.search}>
      <div className="town-there">
        {isEmpty && <p>{text.empty}</p>}
        {open.there.map((each, i) => {
          if ("isCovered" in each)
            return (
              <div
                key={i}
                className="town-covered"
                aria-label={text.unknown}
                data-is-next={i === next}
                style={
                  i === next
                    ? ({ "--share": open.share } as CSSProperties)
                    : undefined
                }
              />
            )
          if (each.what === null) return <div key={i} className="town-taken" />
          return (
            <Thing
              key={i}
              {...{ what: each.what, text, fits: each.fits }}
              number={i < 9 ? i + 1 : undefined}
              isMarked={isOn("there", i)}
              onPoint={() => pocket.pointAt({ side: "there", i })}
              onPick={() => pocket.choose(`take ${i}`)}
            />
          )
        })}
      </div>
      <div className="town-pack">
        <h3>
          {text.pack} <small>{text.places_(open.used, open.most)}</small>
        </h3>
        {open.pack.map((what, i) => (
          <Thing
            key={i}
            {...{ what, text }}
            isMarked={isOn("pack", i)}
            onPoint={() => pocket.pointAt({ side: "pack", i })}
            onPick={() => pocket.choose(`drop ${i}`)}
          />
        ))}
        <Places used={open.used} most={open.most} />
      </div>
      <p className="town-use">{marked ? text.uses[marked] : ""}</p>
      <p className="town-how">
        <kbd>E</kbd> {text.take} <kbd>F</kbd> {text.takeAll} <kbd>Q</kbd>{" "}
        {text.leave}
      </p>
    </div>
  )
}

/** How full the backpack is, by its places. */
const Places = ({ used, most }: Readonly<{ used: number; most: number }>) => (
  <span className="town-places" aria-hidden="true">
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

const homeAt = ({ yard }: StreetPicture) => {
  const { x, y, width, height } = mapOf(yard.map).home.door
  return { x: x + width / 2, y: y + height / 2 }
}

/** What there is over the street besides the fight. */
export const StreetHud = ({
  locale,
  hud,
  minute,
  pictures,
  playerId,
  pocket,
}: Readonly<{
  locale: Locale
  hud: StreetHudState
  minute: number
  pictures: Shown
  playerId: string
  pocket: Pocket | undefined
}>) => {
  const text = TOWN_WORDS[locale]
  const writtenRef = useRef<readonly Box[]>([])
  const bags = pictures.latest()?.town?.night?.bags ?? []
  return (
    <>
      <div className="town-carried">
        <time>{timeOf(minute)}</time>
        <span>
          {text.pack} <Places used={hud.used} most={hud.most} />{" "}
          {hud.worth > 0 && <b>{text.worth(hud.worth)}</b>}
        </span>
      </div>
      <Measure {...{ pictures, writtenRef }} />
      <EdgeMark
        {...{ pictures, writtenRef, kind: "home", at: homeAt }}
        label={text.home}
      />
      {bags.map(({ owner }, i) => (
        <EdgeMark
          key={owner}
          {...{ pictures, writtenRef, kind: "bag" }}
          label={owner === playerId ? text.yourSuitcase : text.friendsSuitcase}
          at={({ town }) => town?.night?.bags[i] ?? null}
        />
      ))}
      <div className="town-says" aria-live="polite">
        {hud.isDawnNear && <p className="warns">{text.dawn}</p>}
        {hud.leaves && (
          <p>{hud.leaves === "in" ? text.leaving : text.leavingSomebody}</p>
        )}
      </div>
      {hud.prompt && (
        <p className="town-prompt" aria-live="polite">
          {!NO_KEY.includes(hud.prompt) && <kbd>E</kbd>} {text.does[hud.prompt]}
        </p>
      )}
      {hud.open && pocket && (
        <SearchWindow {...{ open: hud.open, text, pocket }} />
      )}
      {hud.isNew && !hud.open && !hud.prompt && (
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

/** For how far the baker is out of what they are shut into, from 0 to 1. */
export const freedShare = ({ town }: StreetPicture): number | null => {
  const baker = town?.night?.baker
  return baker?.does === "waits" && baker.helped > 0
    ? baker.helped / NIGHT.baker.helped
    : null
}
