import { Howler } from "howler"
import type { MusicSetting } from "@/src/shared/session/memory"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { recordAt } from "@/src/session/records"
import { createEars } from "@/src/session/sounds"
import type { Game } from "@/src/session/game"
import type { World } from "@/src/sim/world"
import { createJukebox } from "./jukebox"
import { createSounds } from "./sounds"

/** As shares of its usual loudness */
const MUSIC_VOLUMES = {
  ...{ on: 1, quiet: 0.4, off: 0 },
} as const satisfies Record<MusicSetting, number>

type GameAudioOptions = Readonly<{
  world: World
  /** Whose ears hear it. */
  playerId: string
  /** The game's: it is called here for what must hear its first state. */
  watch: Game["watch"]
  /** How loud the music is at first. */
  setting: MusicSetting
}>

/** All that is heard of a game: its sounds and its music. */
export const createGameAudio = ({
  world,
  playerId,
  watch,
  setting,
}: GameAudioOptions) => {
  const sounds = createSounds()
  // After the sounds, as Howler only then has the context it stays with. It has
  // none in a browser without Web Audio.
  const context = Howler.ctx as AudioContext | null
  const jukebox = context && createJukebox({ context })
  const setVolume = (setting: MusicSetting) => {
    jukebox?.setVolume(MUSIC_VOLUMES[setting])
  }
  setVolume(setting)
  watch((state) => jukebox?.follow(recordAt(state)))
  const listen = () => createEars({ world, playerId, ...sounds })
  let hear = listen()
  /** The last step that was heard. */
  let heard = 0
  let isQuiet = false
  watch((state) => {
    // They don't catch up on what went on meanwhile, all at once.
    if (isQuiet && state.step > heard + STEPS_PER_SECOND) hear = listen()
    isQuiet = false
    heard = state.step
    hear(state)
  })
  return {
    ...{ play: sounds.play, cut: sounds.cut },
    hasMusic: context !== null,
    setVolume,
    /**
     * For a game that stands still, or that nobody hears for a while. Its next state has the
     * rain and the phone back.
     */
    quiet() {
      isQuiet = true
      sounds.quiet()
      jukebox?.pause()
    },
    dispose() {
      sounds.dispose()
      jukebox?.dispose()
    },
  }
}
