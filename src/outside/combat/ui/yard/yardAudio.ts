import { Howl } from "howler"
import crickets from "@/assets/sfx/crickets.wav"
import type { Point } from "@/src/shared/sim/places"
import type { Happening } from "@/src/outside/combat/sim/yard/happenings"
import { panOf } from "../raid/signs"
import { BETTERED, RAID_NOISES, type RaidNoiseName } from "../raid/raidNoises"
import { NOISES, type NoiseName, type Noise } from "./noises"

type Name = NoiseName | RaidNoiseName
const ALL: Readonly<Record<Name, Noise>> = { ...NOISES, ...RAID_NOISES }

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

const noiseOf = (what: Happening): Name | null => {
  const name = plainNoiseOf(what)
  const better = name && BETTERED[name]
  const steps = ("steps" in what && what.steps) || 0
  return better && steps >= better.from ? better.name : name
}
const plainNoiseOf = (what: Happening): Name | null => {
  switch (what.kind) {
    case "burst":
      if (what.what === "clay") return "lumps"
      if (what.what === "glazed") return "shatters"
      return what.what === "last" ? "crash" : "burst"
    case "warns":
      if (what.what === "clay") return "creaks"
      if (what.what === "glazed") return "cocks"
      if (what.what === "caller") return "gasps"
      return what.what === "spitter" ? "gargle" : "shout"
    case "runs":
      return what.what === "caller" ? "calls" : null
    case "down":
      return "hurt"
    case "shot":
      return what.arm ?? "shot"
    case "comes":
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
    Object.entries(hasSides ? ALL : NOISES).map(([name, { src, volume }]) => [
      name,
      new Howl({ src: [src], volume }),
    ]),
  ) as Readonly<Partial<Record<Name, Howl>>>
  const night = new Howl({ src: [crickets], volume: 0.16, loop: true })
  night.play()
  const playedAt = new Map<Name, number[]>()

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
      const { volume, varies = 0, rate = 1 } = ALL[name]
      const howl = howls[name]
      if (howl?.state() !== "loaded") return
      const id = howl.play()
      howl.volume((volume * isOthers * HALF) / (HALF + far), id)
      if (hasSides && "x" in what) howl.stereo(panOf(from, what), id)
      howl.rate(rate * (1 + (Math.random() * 2 - 1) * varies), id)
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
