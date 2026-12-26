import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import type { YardPicture } from "@/src/render/yard/yardView"
import type { Controls } from "@/src/session/controls"
import type { Pocket } from "@/src/session/yard/pocket"
import type { FriendNews } from "@/src/session/room"
import { YARD } from "@/src/sim/yard/numbers"
import { GameMenu, useGameMenu, type GameMenuOptions } from "../GameMenu"
import { freedShare, StreetHud } from "../town/StreetHud"
import { streetHudOf, type StreetHud as StreetHudState } from "../town/townHud"
import { TOWN_WORDS } from "../town/townWords"
import { TOWN } from "@/src/sim/town/theMap"
import { useEachPicture, type Pictures } from "../pictures"
import type { Locale, Words } from "../words"
import { sayingIn, yardHudOf, type Saying, type YardHudState } from "./hud"
import { LINES, YARD_WORDS } from "./yardWords"
import "./yard.css"

export type YardPictures = Pictures<YardPicture>

/** A fight as one player sees it. */
export type YardPlaying = Readonly<{
  playerId: string
  pictures: YardPictures
  controls: Controls
  friend?: string | null
  news?: FriendNews | null
  menu?: GameMenuOptions
  /** What one does with what one finds, in the street: see pocket.ts. */
  pocket?: Pocket
}>

type Shown = Readonly<{
  hud: YardHudState
  saying: readonly Saying[]
  /** What there is besides the fight, in the street. */
  street: StreetHudState | null
  minute: number
}>

/** What is shown, which stays the same thing for as long as nothing of it changes. */
const createShown = (pictures: YardPictures, id: string) => {
  let last: Shown | null = null
  let text = ""
  return () => {
    const picture = pictures.latest()
    if (!picture) return null
    const now = Math.floor(picture.now)
    const { yard, town } = picture
    const hud = yardHudOf(yard, now, id)
    const minute = Math.floor(picture.minute / 5) * 5
    const next = hud && {
      ...{ hud, saying: sayingIn(yard, now, id), minute },
      street: town?.night
        ? streetHudOf(TOWN, yard, town, { step: now, minute }, id)
        : null,
    }
    const nextText = JSON.stringify(next)
    if (nextText === text) return last
    text = nextText
    return (last = next)
  }
}

/** Keeps what is in it over somebody's head, without React in each picture. */
const Over = ({
  pictures,
  id,
  up,
  children,
}: Readonly<{
  pictures: YardPictures
  id: string
  /** How high over the ground, in tiles. */
  up: number
  children: ReactNode
}>) => {
  const ref = useRef<HTMLDivElement>(null)
  useEachPicture(pictures, ({ placeOf, toScreen }) => {
    const element = ref.current
    if (!element) return
    const place = placeOf(id)
    element.style.visibility = place ? "visible" : "hidden"
    if (!place) return
    const { x, y } = toScreen({ ...place, y: up })
    element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
  })
  return (
    <div ref={ref} className="yard-over">
      {children}
    </div>
  )
}

/** A bar that fills up: how far, from 0 to 1, or null for none. */
const Bar = ({
  pictures,
  kind,
  share,
}: Readonly<{
  pictures: YardPictures
  kind: string
  share: (picture: YardPicture) => number | null
}>) => {
  const ref = useRef<HTMLDivElement>(null)
  useEachPicture(pictures, (picture) => {
    const element = ref.current
    if (!element) return
    const now = share(picture)
    element.hidden = now === null
    if (now !== null) element.style.setProperty("--share", `${now}`)
  })
  return <div ref={ref} className={`yard-bar ${kind}`} hidden />
}

const Hearts = ({
  left,
  most,
  label,
}: Readonly<{ left: number; most: number; label: string }>) => (
  <span className="yard-hearts" role="img" aria-label={label}>
    {Array.from({ length: most }, (_, i) => (
      <svg key={i} viewBox="0 0 24 22" className={i < left ? "full" : "gone"}>
        <path d="M12 21 2.6 11.4A5.8 5.8 0 0 1 12 4.6a5.8 5.8 0 0 1 9.4 6.8Z" />
      </svg>
    ))}
  </span>
)

/** Over the head of the baker: what they say, and how far they are freed. */
const BakerSays = ({
  locale,
  pictures,
  says,
}: Readonly<{
  locale: Locale
  pictures: YardPictures
  says: StreetHudState["baker"]
}>) => {
  const lines = says && TOWN_WORDS[locale].baker[says.does]
  return (
    <Over {...{ pictures, id: "baker" }} up={1.85}>
      {says && lines && (
        <p className="yard-line baker">{lines[says.line % lines.length]}</p>
      )}
      <Bar {...{ pictures, kind: "helps", share: freedShare }} />
    </Over>
  )
}

type YardHudProps = Readonly<{
  locale: Locale
  words: Words
  playing: YardPlaying
  isLost?: boolean
  onMenu?: (isOpen: boolean) => void
}>

/** Everything over a fight: hearts, rounds, what the guests mumble, and what to do. */
export const YardHud = ({
  locale,
  words,
  playing: { playerId, pictures, controls, friend, menu, pocket },
  isLost = false,
  onMenu,
}: YardHudProps) => {
  const text = YARD_WORDS[locale]
  const getShown = useMemo(
    () => createShown(pictures, playerId),
    [pictures, playerId],
  )
  const shown = useSyncExternalStore(pictures.watch, getShown)
  const hud = shown?.hud
  // With a friend the fight goes on under the menu. So a key pressed by mistake doesn't
  // open it in the middle of one, but only the button does.
  const canOpen = Boolean(
    menu && hud && (!hud.friend || hud.coming || hud.over),
  )
  const { isOpen, open, close } = useGameMenu(menu, controls, canOpen)
  useLayoutEffect(() => {
    if (!isOpen) return
    onMenu?.(true)
    return () => onMenu?.(false)
  }, [isOpen, onMenu])
  const hurtRef = useRef<HTMLDivElement>(null)
  const before = useRef<number | null>(null)
  const hearts = hud?.hearts ?? null
  useEffect(() => {
    const was = before.current
    before.current = hearts
    if (was === null || hearts === null || hearts >= was) return
    hurtRef.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], 420)
  }, [hearts])
  if (!hud) return null

  const rounds = (
    <span
      className={hud.isLoading ? "yard-rounds loading" : "yard-rounds"}
      role="img"
      aria-label={
        hud.isLoading ? text.loading : text.rounds(hud.rounds, hud.mostRounds)
      }
    >
      {Array.from({ length: hud.mostRounds }, (_, i) => (
        <i key={i} className={i < hud.rounds ? "full" : "gone"} />
      ))}
    </span>
  )
  return (
    <>
      <div
        className={shown.street ? "yard-hud in-street" : "yard-hud"}
        inert={isOpen}
      >
        <div ref={hurtRef} className="yard-hurt" />
        <div className="yard-own">
          <Hearts
            {...{ left: hud.hearts, most: hud.most }}
            label={text.hearts(hud.hearts, hud.most)}
          />
          {rounds}
          {hud.friend && (
            <span className="yard-friend">
              {friend || text.friend}{" "}
              <Hearts
                {...{ left: hud.friend.hearts, most: hud.friend.most }}
                label={text.hearts(hud.friend.hearts, hud.friend.most)}
              />
            </span>
          )}
        </div>
        {menu && (
          <button
            type="button"
            className="open-menu"
            // So that a click never gives it focus.
            onMouseDown={(event) => event.preventDefault()}
            onClick={open}
          >
            {words.menu("menu")}
          </button>
        )}
        {hud.last !== null && (
          <div className="yard-last">
            <p>{text.lastName}</p>
            <div>
              <i style={{ width: `${hud.last * 100}%` }} />
            </div>
          </div>
        )}
        {shown.saying.map(({ id, kind, line }) => (
          <Over
            key={`${id} ${kind} ${line}`}
            {...{ pictures, id }}
            up={kind === "last" ? 3 : 1.75}
          >
            <p className={kind === "shout" ? "yard-line shout" : "yard-line"}>
              {LINES[locale][kind][line]}
            </p>
          </Over>
        ))}
        <Over {...{ pictures, id: playerId }} up={1.6}>
          <Bar
            {...{ pictures, kind: "loads" }}
            share={({ yard, now }) => {
              const since = yard.fighters[playerId]?.loads
              if (since === undefined) return null
              return Math.min(1, (now - since) / YARD.pistol.reload)
            }}
          />
        </Over>
        {Object.keys(pictures.latest()?.yard.fighters ?? {}).map((id) => (
          <Over key={id} {...{ pictures, id }} up={0.9}>
            <Bar
              {...{ pictures, kind: "helps" }}
              share={({ yard }) => {
                const down = yard.fighters[id]?.down
                if (!down || yard.phase.kind !== "fight") return null
                return down.helped / YARD.fighter.helpSteps
              }}
            />
          </Over>
        ))}
        {shown.street && (
          <>
            <StreetHud
              {...{ locale, pictures, playerId, pocket }}
              hud={shown.street}
              minute={shown.minute}
            />
            <BakerSays {...{ locale, pictures }} says={shown.street.baker} />
          </>
        )}
        <div className="yard-says" aria-live="polite">
          {hud.coming !== null && (
            <h2 key={hud.coming}>
              {hud.coming === "last" ? text.lastWave : text.wave(hud.coming)}
            </h2>
          )}
          {hud.over && <h2>{text[hud.over]}</h2>}
          {hud.canStart && <p>{text.again}</p>}
          {hud.isDown && hud.friend && !hud.over && <p>{text.wait}</p>}
          {hud.canHelp && <p>{text.help}</p>}
        </div>
        {hud.isNew && (
          <dl className="yard-keys">
            {text.keys.map(([key, does]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{does}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {menu && isOpen && (
        <GameMenu {...{ words, controls, menu, isLost }} onClose={close} />
      )}
    </>
  )
}
