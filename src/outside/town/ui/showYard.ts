import { Howler } from "howler"
import type { Material } from "three"
import {
  createYardView,
  type Extra,
  type Hearth,
  type MinuteOf,
  type NowOf,
  type Postcard,
  type StrikesOf,
  type StreetPicture,
  type YardScreen,
} from "@/src/outside/town/render/yardView"
import type { HomeLook } from "@/src/outside/town/render/homeLook"
import type { Folk, Looks } from "@/src/outside/combat/render/yard/looks"
import type { Point } from "@/src/shared/sim/places"
import type { MenuControls } from "@/src/shared/session/devices"
import type { Game } from "@/src/shared/session/localGame"
import type { StreetState } from "@/src/outside/town/sim/state"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { StreetControls } from "@/src/outside/town/session/streetControls"
import { createPictures } from "@/src/shared/ui/pictures"
import { arenaIn, arenaOf } from "@/src/outside/town/sim/arenaOf"
import {
  createRaidAudio,
  type RaidAudio,
} from "@/src/outside/combat/ui/raid/raidAudio"
import type { Locale } from "@/src/shared/ui/locale"
import { MUSIC_VOLUMES, type MusicSetting } from "@/src/shared/session/memory"
import { hummingIn } from "./humming"
import { createPlaceAudio } from "./placeAudio"
import { createLiveKey } from "./liveKey"
import { momentOf } from "./stakes"
import { TURNS } from "./musicians"
import { createStreetMusic, type StreetMusic } from "./streetMusic"
import { inTurns, together } from "./turns"
import type { Call } from "./townHud"
import { createTownAudio, type TownAudio } from "./townAudio"
import { createYardAudio } from "@/src/outside/combat/ui/yard/yardAudio"

type YardOptions = Readonly<{
  /** What all who are out there look like. */
  looks: Looks
  /** What the inn looks like from outside. */
  home?: HomeLook
  game: Game<StreetState>
  /** What time it is in the town: see yardView.ts. */
  minuteOf?: MinuteOf
  nowOf?: NowOf
  strikesOf?: StrikesOf
  postcardOf?: (state: StreetState, alpha: number) => Postcard | null
  /** Who else is there, and whether one is at home with them: see yardView.ts. */
  folkOf?: (state: StreetState) => readonly (Folk & Point)[]
  isCalm?: (state: StreetState) => boolean
  hearths?: (state: StreetState) => readonly Hearth[]
  hasTorch?: (state: StreetState) => boolean
  extra?: (material: Material) => Extra
  playerId: string
  /** What the player does in a fight, and their controls for all else. */
  fight: StreetControls
  controls: MenuControls
  container: HTMLElement
  /** In which language what is written in a town is. */
  locale: Locale
  /**
   * It is got ready for these players in the street, and shown only once they are out
   * there: see `setShown`. Without it there is a fight already.
   */
  forStreet?: readonly string[]
  /** What is to be seen to at the inn meanwhile. */
  calledFor?: () => Call | null
  /** How loud the music out there is at first. */
  musicSetting?: MusicSetting
}>

/** On the whole page, for the cross that the mouse is. */
const AIMS = "aims-in-yard"
const BY_STICK = "by-stick"

/** Draws a fight, or is null where the browser can't. */
export const showYard = ({
  looks,
  home,
  game,
  playerId,
  fight,
  controls,
  container,
  locale,
  minuteOf,
  nowOf,
  strikesOf,
  postcardOf,
  folkOf,
  isCalm,
  hearths,
  hasTorch,
  extra,
  forStreet,
  calledFor,
  musicSetting = "on",
}: YardOptions) => {
  const pictures = createPictures<StreetPicture>()
  const begun = game.getFrame().current
  const map = begun.yard?.map ?? begun.town?.map
  const { classList } = document.documentElement
  let isByStick = false
  let audio: ReturnType<typeof createYardAudio> | null = null
  let raidAudio: RaidAudio | null = null
  let placeAudio: ReturnType<typeof createPlaceAudio> | null = null
  let townAudio: TownAudio | null = null
  let music: StreetMusic | null = null
  /** Nobody is out there, or the game stands still, which is still drawn then. */
  let isQuiet = true
  const view: YardScreen | null = createYardView({
    ...{ looks, home },
    ...{ playerId, container, locale, getFrame: game.getFrame },
    ...{
      ...{
        minuteOf,
        nowOf,
        strikesOf,
        postcardOf,
        folkOf,
        isCalm,
        hearths,
        hasTorch,
        extra,
      },
      live: fight.live,
      aimsBy: fight.aimsBy,
      stillHere: game.stillHere,
    },
    ...(forStreet && { first: { arena: "street", players: forStreet, map } }),
    onDraw(picture) {
      const next = fight.aimsBy() === "stick"
      if (next !== isByStick) classList.toggle(BY_STICK, (isByStick = next))
      pictures.show(picture)
      const ear = picture.yard.fighters[playerId]
      if (ear) raidAudio?.hear(picture.yard, Math.floor(picture.now), ear)
      townAudio?.follow(
        picture?.town?.night,
        ear && { map: mapOf(picture.yard.map), at: ear },
      )
      const night = picture.town?.night
      if (!isQuiet && ear && night)
        music?.follow(
          momentOf(
            arenaOf("street", 0, picture.yard.map),
            { yard: picture.yard, night },
            Math.floor(picture.now),
            playerId,
          ),
        )
      if (!night) music?.follow(null)
      const { current } = game.getFrame()
      placeAudio?.follow(
        ...([current.weather, picture.weatherTime] as const),
        strikesOf?.(current),
      )
      if (ear && placeAudio)
        placeAudio.stay(hummingIn(picture.yard.map, picture.town?.night), ear)
    },
    onHappening(what) {
      const own = game.getFrame().current.yard?.fighters[playerId]
      if (own) audio?.hear(what, own)
    },
    onHeard(what) {
      const own = game.getFrame().current.yard?.fighters[playerId]
      if (own) placeAudio?.hear(what, own)
    },
  })
  // A fight that can't be drawn isn't heard either.
  if (!view) return null
  // Only out in the street things are heard from their side.
  const hasSides =
    Boolean(forStreet) || game.getFrame().current.yard?.arena === "street"
  audio = createYardAudio({ playerId, hasSides })
  if (hasSides) raidAudio = createRaidAudio(arenaOf("street", 0, map))
  if (forStreet) townAudio = createTownAudio(playerId)
  // After the sounds, as Howler only then has the context that it stays with.
  const context = Howler.ctx as AudioContext | null
  if (forStreet && context)
    music = inTurns(
      TURNS.map(({ piece, by }) => {
        const key = createLiveKey({ context, piece, musician: by })
        return piece
          ? together(createStreetMusic({ context, piece }), key)
          : key
      }),
    )
  const setMusic = (setting: MusicSetting) =>
    music?.setVolume(MUSIC_VOLUMES[setting])
  setMusic(musicSetting)
  const setQuiet = (isNow: boolean) => {
    isQuiet = isNow
    audio?.setQuiet(isNow)
    if (isNow) music?.pause()
  }
  /** Ends what the mouse and the keys do in a fight, while there is one. */
  let stop: (() => void) | null = null
  const setShown = (isShown: boolean) => {
    if (isShown === (stop !== null)) return
    setQuiet(!isShown)
    if (!isShown) music?.follow(null)
    classList.toggle(AIMS, isShown)
    if (!isShown) classList.remove(BY_STICK)
    isByStick = false
    stop?.()
    placeAudio?.dispose()
    const { yard, town } = game.getFrame().current
    const night = yard?.stroll?.night ?? town?.nights
    placeAudio = isShown && night !== undefined ? createPlaceAudio() : null
    stop = isShown
      ? fight.begin({
          aimAt: view.aimAt,
          look() {
            const { yard, town } = game.getFrame().current
            if (!yard) return null
            const arena = arenaIn(yard)
            return { arena, yard, id: playerId, night: town?.night }
          },
        })
      : null
  }
  if (forStreet) setQuiet(true)
  else setShown(true)
  return {
    /** Whether somebody is out there now. */
    setShown,
    playing: { playerId, pictures, controls, pocket: fight.pocket, calledFor },
    setQuiet,
    setMusic,
    /** Has what was brought home heard as it is counted up. */
    onCount: townAudio?.count,
    dispose() {
      stop?.()
      audio?.dispose()
      raidAudio?.dispose()
      townAudio?.dispose()
      placeAudio?.dispose()
      music?.dispose()
      classList.remove(AIMS, BY_STICK)
      view.dispose()
    },
  }
}
