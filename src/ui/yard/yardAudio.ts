import { Howl } from "howler"
import crickets from "@/assets/sfx/crickets.wav"
import type { Point } from "@/src/sim/world"
import type { Happening } from "@/src/sim/yard/happenings"
import { panOf } from "../raid/signs"
import { NOISES, type NoiseName } from "./noises"

const TILE = 3200
/** From so many tiles away something is half as loud. */
const HALF = 9
/** So many of the same within so many ms, or it only gets loud. */
const MOST = { many: 3, within: 90 }
/** How loud what the other player does is. */
const OTHERS = 0.5

type AudioOptions = Readonly<{
  playerId: string
  /** What is on a side is heard from there. */
  hasSides?: boolean
  /** The time in ms. */
  now?: () => number
}>

const noiseOf = (what: Happening): NoiseName | null => {
  switch (what.kind) {
    case "burst":
      return what.what === "last" ? "crash" : "burst"
    case "warns":
      return what.what === "spitter" ? "gargle" : "shout"
    case "down":
      return "hurt"
    case "comes":
    case "runs":
    case "again":
      return null
    default:
      return what.kind
  }
}

/** What is heard of a fight. */
export const createYardAudio = ({
  playerId,
  hasSides = false,
  now = () => performance.now(),
}: AudioOptions) => {
  const howls = Object.fromEntries(
    Object.entries(NOISES).map(([name, { src, volume }]) => [
      name,
      new Howl({ src: [src], volume }),
    ]),
  ) as Record<NoiseName, Howl>
  const night = new Howl({ src: [crickets], volume: 0.16, loop: true })
  night.play()
  const playedAt = new Map<NoiseName, number[]>()

  return {
    /** Plays what has happened, as heard from where the player is. */
    hear(what: Happening, from: Point) {
      const name = noiseOf(what)
      if (!name) return
      const at = now()
      const lately = (playedAt.get(name) ?? []).filter(
        (each) => at - each < MOST.within,
      )
      if (lately.length >= MOST.many) return
      playedAt.set(name, [...lately, at])
      const by = "by" in what ? what.by : "id" in what ? what.id : null
      // Guests have ids too, which are no player's.
      const isOthers =
        by !== null && by !== playerId && !("what" in what) ? OTHERS : 1
      const far =
        "x" in what ? Math.hypot(what.x - from.x, what.y - from.y) / TILE : 0
      const { volume, ...more } = NOISES[name]
      const varies = "varies" in more ? more.varies : 0
      const howl = howls[name]
      if (howl.state() !== "loaded") return
      const id = howl.play()
      howl.volume((volume * isOthers * HALF) / (HALF + far), id)
      if (hasSides && "x" in what) howl.stereo(panOf(from, what), id)
      howl.rate(1 + (Math.random() * 2 - 1) * varies, id)
    },
    /** For a game that stands still. */
    setQuiet(isQuiet: boolean) {
      if (isQuiet) night.pause()
      else if (!night.playing()) night.play()
    },
    dispose() {
      for (const howl of [...Object.values(howls), night]) howl.unload()
    },
  }
}
export type YardAudio = ReturnType<typeof createYardAudio>
