import {
  createYardView,
  type YardPicture,
  type YardScreen,
} from "@/src/render/yard/yardView"
import { rainOn } from "@/src/render/town/sky"
import type { Controls } from "@/src/session/controls"
import type { Game } from "@/src/session/localGame"
import type { FightControls } from "@/src/session/yard/fightControls"
import { createPictures } from "../pictures"
import type { Locale } from "../words"
import { createTownAudio } from "../town/townAudio"
import { createYardAudio } from "./yardAudio"

type YardOptions = Readonly<{
  game: Game
  playerId: string
  /** What the player does in a fight, and their controls for all else. */
  fight: FightControls
  controls: Controls
  container: HTMLElement
  /** In which language what is written in a town is. */
  locale: Locale
}>

/** On the whole page, for the cross that the mouse is. */
const AIMS = "aims-in-yard"
const BY_STICK = "by-stick"

/** Draws a fight, or is null where the browser can't. */
export const showYard = ({
  game,
  playerId,
  fight,
  controls,
  container,
  locale,
}: YardOptions) => {
  const pictures = createPictures<YardPicture>()
  const { classList } = document.documentElement
  let isByStick = false
  let audio: ReturnType<typeof createYardAudio> | null = null
  let townAudio: ReturnType<typeof createTownAudio> | null = null
  const view: YardScreen | null = createYardView({
    ...{ playerId, container, locale, getFrame: game.getFrame },
    ...{ live: fight.live, aimsBy: fight.aimsBy, stillHere: game.stillHere },
    onDraw(picture) {
      const next = fight.aimsBy() === "stick"
      if (next !== isByStick) classList.toggle(BY_STICK, (isByStick = next))
      pictures.show(picture)
    },
    onHappening(what) {
      const own = game.getFrame().current.yard?.fighters[playerId]
      if (own) audio?.hear(what, own)
    },
    onHeard(what) {
      const own = game.getFrame().current.yard?.fighters[playerId]
      if (own) townAudio?.hear(what, own)
    },
  })
  // A fight that can't be drawn isn't heard either.
  if (!view) return null
  audio = createYardAudio({ playerId })
  const stroll = game.getFrame().current.yard?.stroll
  if (stroll) townAudio = createTownAudio({ rain: rainOn(stroll.night) })
  classList.add(AIMS)
  const stop = fight.begin({
    aimAt: view.aimAt,
    look() {
      const { yard } = game.getFrame().current
      return yard ? { yard, id: playerId } : null
    },
  })
  return {
    playing: { playerId, pictures, controls },
    setQuiet: audio.setQuiet,
    dispose() {
      stop()
      audio?.dispose()
      townAudio?.dispose()
      classList.remove(AIMS, BY_STICK)
      view.dispose()
    },
  }
}
