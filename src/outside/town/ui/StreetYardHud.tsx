import { useMemo, useSyncExternalStore, type ComponentProps } from "react"
import type { StreetPicture } from "@/src/outside/town/render/yardView"
import type { Pocket } from "@/src/outside/town/session/pocket"
import type { Locale } from "@/src/shared/ui/locale"
import type { PicturesSeen } from "@/src/shared/ui/pictures"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { Bar, Over } from "@/src/outside/combat/ui/yard/Over"
import { YardHud, type YardPlaying } from "@/src/outside/combat/ui/yard/YardHud"
import {
  Carried,
  freedShare,
  pumpedShare,
  siphonedShare,
  StreetHud,
} from "./StreetHud"
import {
  streetHudOf,
  tipOf,
  type Call,
  type StreetHud as StreetHudState,
  type Tip,
} from "./townHud"
import { TOWN_WORDS, type TripWords } from "./townWords"

/** The street, or any other fight, as one player sees it. */
export type StreetPlaying = Omit<YardPlaying, "pictures"> &
  Readonly<{
    pictures: PicturesSeen<StreetPicture>
    /** What one does with what one finds, in the street: see pocket.ts. */
    pocket?: Pocket
    /** What is to be seen to at the inn meanwhile, if there is anything. */
    calledFor?: () => Call | null
    /** Nothing points home: one has to find it, or be told. */
    isHomeUnmarked?: true
    /** One isn't out there for the inn. */
    trip?: TripWords
  }>

type Shown = Readonly<{
  hud: StreetHudState
  tip: Tip | null
  minute: number
  call: Call | null
}>

/** What is shown, which stays the same thing for as long as nothing of it changes. */
const createShown = (
  pictures: PicturesSeen<StreetPicture>,
  id: string,
  calledFor: StreetPlaying["calledFor"],
  hasTips: boolean,
) => {
  let last: Shown | null = null
  let text = ""
  return () => {
    const picture = pictures.latest()
    const night = picture?.town?.night
    if (!picture || !night) return null
    const { yard, placeOf } = picture
    const town = { ...picture.town!, night }
    const isSeen = (foe: string) => placeOf(foe) !== undefined
    const step = Math.floor(picture.now)
    const minute = Math.floor(picture.minute / 5) * 5
    const next = {
      hud: streetHudOf(mapOf(yard.map), yard, town, { step, minute }, id),
      tip: hasTips ? tipOf(yard, town, step, id, isSeen) : null,
      minute,
      call: calledFor?.() ?? null,
    }
    const nextText = JSON.stringify(next)
    if (nextText === text) return last
    text = nextText
    return (last = next)
  }
}

const SHARES = {
  captive: freedShare("captive"),
  stray: freedShare("stray"),
}

/** Over the head of who goes with one: what they say, and how far they are freed. */
const FreedSays = ({
  who,
  locale,
  pictures,
  says,
}: Readonly<{
  who: keyof typeof SHARES
  locale: Locale
  pictures: PicturesSeen<StreetPicture>
  says: StreetHudState["captive"] | StreetHudState["stray"]
}>) => {
  const { stray, walked, people } = TOWN_WORDS[locale]
  const linesOf = (said: NonNullable<typeof says>) => {
    if ("who" in said) return people[said.who].says[said.does]
    return said.walked ? walked[said.walked] : stray[said.does]
  }
  const lines = says && linesOf(says)
  return (
    <Over {...{ pictures, id: who }} up={1.85}>
      {says && lines && (
        <p className="yard-line">{lines[says.line % lines.length]}</p>
      )}
      <Bar {...{ pictures, kind: "helps", share: SHARES[who] }} />
    </Over>
  )
}

/** Everything over a fight, and over the street in which it is, if it is out there. */
export const StreetYardHud = ({
  playing,
  ...more
}: Omit<ComponentProps<typeof YardHud>, "playing" | "street" | "carried"> &
  Readonly<{ playing: StreetPlaying }>) => {
  const { pictures, playerId, pocket, calledFor, isHomeUnmarked, trip } =
    playing
  const { locale } = more
  const getShown = useMemo(
    () => createShown(pictures, playerId, calledFor, trip !== undefined),
    [pictures, playerId, calledFor, trip],
  )
  const pumped = useMemo(() => pumpedShare(playerId), [playerId])
  const siphoned = useMemo(() => siphonedShare(playerId), [playerId])
  const shown = useSyncExternalStore(pictures.watch, getShown)
  return (
    <YardHud
      {...{ playing, ...more }}
      carried={
        shown && (
          <>
            <Carried {...{ locale, trip, ...shown }} />
            {shown.call && (
              <p className="town-calls framed-sign" role="status">
                {TOWN_WORDS[locale].calls[shown.call]}
              </p>
            )}
          </>
        )
      }
      street={
        shown &&
        (() => (
          <>
            <StreetHud
              {...{ locale, pictures, playerId, pocket, hud: shown.hud }}
              {...{ isHomeUnmarked, trip, tip: shown.tip }}
            />
            <Over {...{ pictures, id: playerId }} up={2}>
              <Bar {...{ pictures, kind: "helps", share: pumped }} />
              <Bar {...{ pictures, kind: "helps", share: siphoned }} />
            </Over>
            {(["captive", "stray"] as const).map((who) => (
              <FreedSays
                key={who}
                {...{ who, locale, pictures }}
                says={shown.hud[who]}
              />
            ))}
          </>
        ))
      }
    />
  )
}
