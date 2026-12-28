import type { Blue } from "@/src/outside/combat/sim/yard/state"
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import type { YardPicture } from "@/src/outside/combat/render/yard/picture"
import type { MenuControls } from "@/src/shared/session/devices"
import type { FriendNews } from "@/src/shared/session/room"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import {
  GameMenu,
  useGameMenu,
  type GameMenuOptions,
} from "@/src/shared/ui/GameMenu"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { reloadOf } from "@/src/outside/combat/sim/raid/arms"
import { inHand } from "@/src/outside/combat/sim/raid/kit"
import { handsOf, type Slot } from "../raid/hands"
import { Hotbar } from "../raid/Hotbar"
import { RaidSigns } from "../raid/RaidSigns"
import { raidSayingIn } from "../raid/saying"
import type { MenuWords } from "@/src/shared/ui/menuWords"
import type { Locale } from "@/src/shared/ui/locale"
import { Bar, Over, type YardPictures } from "./Over"
import { sayingIn, yardHudOf, type Saying, type YardHudState } from "./hud"
import { LINES, YARD_WORDS, type LineKind } from "./yardWords"
import "../frames/frames.css"
import "./yard.css"

/** A fight as one player sees it. */
export type YardPlaying = Readonly<{
  playerId: string
  pictures: YardPictures
  controls: MenuControls
  friend?: string | null
  news?: FriendNews | null
  menu?: GameMenuOptions
}>

type Shown = Readonly<{
  hud: YardHudState
  saying: readonly Saying[]
  /** Only where one goes out. */
  hands: readonly Slot[] | null
}>

/** One sees only what is before one there, and finds things to fight with. */
const isOut = ({ arena }: Yard) => arena === "street"

const sayingNow = ({ arena, yard }: YardPicture, now: number, id: string) =>
  isOut(yard) ? raidSayingIn(arena, yard, now, id) : sayingIn(yard, now, id)

/** What is shown, which stays the same thing for as long as nothing of it changes. */
const createShown = (pictures: YardPictures, id: string) => {
  let last: Shown | null = null
  let text = ""
  return () => {
    const picture = pictures.latest()
    if (!picture) return null
    const now = Math.floor(picture.now)
    const { yard } = picture
    const hud = yardHudOf(yard, now, id)
    const next = hud && {
      ...{ hud, saying: sayingNow(picture, now, id) },
      hands: isOut(yard) ? handsOf(yard.fighters[id]) : null,
    }
    const nextText = JSON.stringify(next)
    if (nextText === text) return last
    text = nextText
    return (last = next)
  }
}

const SHOUTED: Partial<Record<LineKind, string>> = {
  shout: "yard-line shout",
  calls: "yard-line shout calls",
}

/** The red ones, and then the blue ones that are worn over them. */
export const Hearts = ({
  left,
  most,
  blue = { left: 0, most: 0 },
  label,
}: Readonly<{
  left: number
  most: number
  blue?: Blue
  label: string
}>) => (
  <span className="yard-hearts" role="img" aria-label={label}>
    {Array.from({ length: most + blue.most }, (_, i) => {
      const isBlue = i >= most
      const isFull = isBlue ? i - most < blue.left : i < left
      return (
        <svg
          key={i}
          viewBox="0 0 24 22"
          className={`${isBlue ? "blue " : ""}${isFull ? "full" : "gone"}`}
        >
          <path d="M12 21 2.6 11.4A5.8 5.8 0 0 1 12 4.6a5.8 5.8 0 0 1 9.4 6.8Z" />
          {isFull && <path className="shine" d="M4.6 8.6Q5 6 7.4 5.6" />}
          {isBlue && !isFull && (
            <path className="crack" d="M12.4 5 10 9.4l4 2.2-2.6 3.6 1 4.4" />
          )}
        </svg>
      )
    })}
  </span>
)

type YardHudProps = Readonly<{
  locale: Locale
  words: MenuWords
  playing: YardPlaying
  /** Shows what there is besides the fight, in the street. */
  street?: (() => ReactNode) | null
  /** What is under the hearts, for one who carries something */
  carried?: ReactNode
  isLost?: boolean
  onMenu?: (isOpen: boolean) => void
}>

/** Everything over a fight: hearts, rounds, what the guests mumble, and what to do. */
export const YardHud = ({
  locale,
  words,
  playing: { playerId, pictures, controls, friend, menu },
  street = null,
  carried,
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
  const hearts = hud ? hud.hearts + (hud.blue?.left ?? 0) : null
  useEffect(() => {
    const was = before.current
    before.current = hearts
    if (was === null || hearts === null || hearts >= was) return
    hurtRef.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], 420)
  }, [hearts])
  if (!hud) return null
  const { hands } = shown
  const { rounds: loaded, mostRounds: holds } = hud

  const rounds = (
    <span
      className={hud.isLoading ? "yard-rounds loading" : "yard-rounds"}
      role="img"
      aria-label={hud.isLoading ? text.loading : text.rounds(loaded, holds)}
    >
      {Array.from({ length: holds }, (_, i) => (
        <i key={i} className={i < loaded ? "full" : "gone"} />
      ))}
    </span>
  )
  return (
    <>
      <div
        className={street ? "yard-hud in-street" : "yard-hud"}
        inert={isOpen}
      >
        <div ref={hurtRef} className="yard-hurt" />
        <div className="yard-own">
          <div className="yard-health framed-sign">
            <Hearts
              {...{ left: hud.hearts, most: hud.most, blue: hud.blue }}
              label={text.hearts(hud.hearts, hud.most, hud.blue)}
            />
            {!hands && rounds}
          </div>
          {carried}
          {hud.friend && (
            <span className="yard-friend framed-sign">
              {friend || text.friend}{" "}
              <Hearts
                {...{ left: hud.friend.hearts, most: hud.friend.most }}
                blue={hud.friend.blue}
                label={text.hearts(
                  ...([
                    hud.friend.hearts,
                    hud.friend.most,
                    hud.friend.blue,
                  ] as const),
                )}
              />
            </span>
          )}
        </div>
        {hands && <Hotbar {...{ locale, hands }} isLoading={hud.isLoading} />}
        {menu && (
          <button
            type="button"
            className="open-menu framed-sign"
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
        {hands && <RaidSigns {...{ pictures, playerId, locale }} />}
        {shown.saying.map(({ id, kind, line }) => (
          <Over
            key={`${id} ${kind} ${line}`}
            {...{ pictures, id }}
            // Out there the sign of what they are at is right over them.
            up={kind === "last" ? 3 : hands ? 2.6 : 1.75}
          >
            <p className={SHOUTED[kind] ?? "yard-line"}>
              {LINES[locale][kind][line]}
            </p>
          </Over>
        ))}
        <Over {...{ pictures, id: playerId }} up={1.6}>
          <Bar
            {...{ pictures, kind: "loads" }}
            share={({ yard, now }) => {
              const own = yard.fighters[playerId]
              if (own?.binds !== undefined)
                return Math.min(1, (now - own.binds) / RAID.bandage.takes)
              if (own?.loads === undefined) return null
              return Math.min(1, (now - own.loads) / reloadOf(inHand(own)))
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
        {street?.()}
        <div className="yard-says" aria-live="polite">
          {hud.coming !== null && (
            <h2 key={hud.coming}>
              {hud.coming === "last" ? text.lastWave : text.wave(hud.coming)}
            </h2>
          )}
          {hud.over && <h2>{text[hud.over]}</h2>}
          {hud.canStart && <p>{text.again}</p>}
          {hud.canGetUp && hud.friend && !hud.over && <p>{text.wait}</p>}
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
