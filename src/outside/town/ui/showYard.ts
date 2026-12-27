import {
  createYardView,
  type MinuteOf,
  type StreetPicture,
  type YardScreen,
} from "@/src/outside/town/render/yardView"
import type { HomeLook } from "@/src/outside/town/render/homeLook"
import type { Looks } from "@/src/outside/combat/render/yard/looks"
import { rainOn } from "@/src/outside/town/render/sky"
import type { MenuControls } from "@/src/shared/session/devices"
import type { Game } from "@/src/shared/session/localGame"
import type { StreetState } from "@/src/outside/town/sim/state"
import type { StreetControls } from "@/src/outside/town/session/streetControls"
import { createPictures } from "@/src/shared/ui/pictures"
import { arenaIn, arenaOf } from "@/src/outside/town/sim/arenaOf"
import {
  createRaidAudio,
  type RaidAudio,
} from "@/src/outside/combat/ui/raid/raidAudio"
import type { Locale } from "@/src/shared/ui/locale"
import { createDampTrial } from "./dampTrial"
import { hummingIn } from "./humming"
import { createPlaceAudio } from "./placeAudio"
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
  /** Which fog to try out, if that was asked for: see dampTrial.ts. */
  fog?: string | null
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
  forStreet,
  fog = null,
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
  const trial = createDampTrial(fog, container)
  const view: YardScreen | null = createYardView({
    ...{ looks, home },
    ...{ playerId, container, locale, getFrame: game.getFrame },
    ...(trial && { damp: trial.now }),
    ...{
      minuteOf,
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
      townAudio?.follow(picture?.town?.night)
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
  if (!view) {
    trial?.dispose()
    return null
  }
  // Only out in the street things are heard from their side.
  const hasSides =
    Boolean(forStreet) || game.getFrame().current.yard?.arena === "street"
  audio = createYardAudio({ playerId, hasSides })
  if (hasSides) raidAudio = createRaidAudio(arenaOf("street", 0, map))
  if (forStreet) townAudio = createTownAudio(playerId)
  /** Ends what the mouse and the keys do in a fight, while there is one. */
  let stop: (() => void) | null = null
  const setShown = (isShown: boolean) => {
    if (isShown === (stop !== null)) return
    audio?.setQuiet(!isShown)
    classList.toggle(AIMS, isShown)
    if (!isShown) classList.remove(BY_STICK)
    isByStick = false
    stop?.()
    placeAudio?.dispose()
    const { yard, town } = game.getFrame().current
    const night = yard?.stroll?.night ?? town?.nights
    placeAudio =
      isShown && night !== undefined
        ? createPlaceAudio({ rain: rainOn(night) })
        : null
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
  if (forStreet) audio.setQuiet(true)
  else setShown(true)
  return {
    /** Whether somebody is out there now. */
    setShown,
    playing: { playerId, pictures, controls, pocket: fight.pocket },
    setQuiet: audio.setQuiet,
    /** Has what was brought home heard as it is counted up. */
    onCount: townAudio?.count,
    dispose() {
      stop?.()
      trial?.dispose()
      audio?.dispose()
      raidAudio?.dispose()
      townAudio?.dispose()
      placeAudio?.dispose()
      classList.remove(AIMS, BY_STICK)
      view.dispose()
    },
  }
}
