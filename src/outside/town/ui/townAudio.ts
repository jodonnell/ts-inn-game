import { Howl } from "howler"
import bell from "@/assets/sfx/bell.mp3"
import clink from "@/assets/sfx/clink.wav"
import clunk from "@/assets/sfx/clunk.wav"
import latch from "@/assets/sfx/latch.wav"
import register from "@/assets/sfx/register.wav"
import rustle from "@/assets/sfx/rustle.wav"
import siphon from "@/assets/sfx/siphon.wav"
import up from "@/assets/sfx/yard-up.wav"
import { FOUND, type Rarity } from "@/src/outside/town/sim/gives"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Point } from "@/src/shared/sim/places"
import type { TownMap } from "@/src/outside/town/sim/place"
import type { Night } from "@/src/outside/town/sim/state"

/* What is heard of searching, and of what one has for it: nothing else says so without looking. */

type Noise = Readonly<{ src: string; volume: number; rate?: number }>
const NOISES = {
  opens: { src: latch, volume: 0.5 },
  common: { src: clunk, volume: 0.35 },
  uncommon: { src: clink, volume: 0.45 },
  rare: { src: bell, volume: 0.28, rate: 1.35 },
  odd: { src: bell, volume: 0.45, rate: 0.9 },
  takes: { src: rustle, volume: 0.5 },
  /** Another stroke of the pump that gets fuel out of a car. */
  siphons: { src: siphon, volume: 0.7 },
  /** Somebody or something is with one again. */
  joins: { src: up, volume: 0.6 },
  /** A second less of the little time that one has left outdoors. */
  ticks: { src: clunk, volume: 0.5, rate: 2.2 },
  counts: { src: clink, volume: 0.4 },
  total: { src: register, volume: 0.5 },
} as const satisfies Readonly<Record<Rarity | string, Noise>>
type NoiseName = keyof typeof NOISES

const secondsLeft = (night: Night, id: string) =>
  Math.ceil(outdoorsLeft(night, id) / 20)

/** Where one is, for what is only heard from close by. */
type Ear = Readonly<{ map: TownMap; at: Point }>
const { stroke } = NIGHT.siphon
/** A siphon is heard from so far. */
const NEAR = 2 * NIGHT.siphon.reach

const siphonsIn = (before: Night, now: Night, { map, at }: Ear): boolean =>
  (map.cars ?? []).some(({ id, cap }) => {
    const [had, ran] = [before.cars?.[id], now.cars?.[id]]
    if (had === undefined || ran === undefined) return false
    // Not each step is seen, if a window is slow.
    const [was, is] = [had, ran].map((each) => Math.ceil(each / stroke))
    return is > was && farBetween(cap, at) < NEAR
  })

/** What a player hears as one night becomes the next step of it. */
const heardIn = (
  before: Night,
  now: Night,
  id: string,
  ear?: Ear,
): NoiseName[] => {
  const heard: NoiseName[] = []
  if (ear && siphonsIn(before, now, ear)) heard.push("siphons")
  const [had, left] = [before, now].map((night) => secondsLeft(night, id))
  if (left < had && left * 20 < NIGHT.clock.warns) heard.push("ticks")
  const spot = now.searches[id]?.spot
  if (spot !== undefined) {
    if (before.searches[id]?.spot !== spot) heard.push("opens")
    const was = before.uncovered[spot]?.shown ?? 0
    const what = now.lies[spot]?.[was]
    if ((now.uncovered[spot]?.shown ?? 0) > was && what)
      heard.push(FOUND[what].rarity)
  }
  const isFetched = now.bags.length < before.bags.length
  const isFree = (["captive", "stray"] as const).some(
    (who) => before[who]?.does === "waits" && now[who]?.does === "follows",
  )
  // What goes into one's pockets isn't seen in a backpack.
  const isPicked = Object.keys(before.drops ?? {}).some(
    (each) => !now.drops?.[each],
  )
  if (isFetched || isFree) heard.push("joins")
  else if (isPicked || now.packs[id]?.length !== before.packs[id]?.length)
    heard.push("takes")
  return heard
}

export const createTownAudio = (playerId: string) => {
  const howls = Object.fromEntries(
    Object.entries(NOISES).map(([name, { src, volume }]) => [
      name,
      new Howl({ src: [src], volume }),
    ]),
  ) as Record<NoiseName, Howl>
  const play = (name: NoiseName) => {
    const howl = howls[name]
    if (howl.state() !== "loaded") return
    const id = howl.play()
    const noise: Noise = NOISES[name]
    if (noise.rate !== undefined) howl.rate(noise.rate, id)
  }
  let last: Night | undefined
  return {
    /** To be told of the night in every picture, or that there is none. */
    follow(night: Night | undefined, ear?: Ear) {
      if (night === last) return
      if (night && last) heardIn(last, night, playerId, ear).forEach(play)
      last = night
    },
    /** What was brought home is counted up. */
    count: (piece: "piece" | "all") =>
      play(piece === "piece" ? "counts" : "total"),
    dispose: () => Object.values(howls).forEach((howl) => howl.unload()),
  }
}
export type TownAudio = ReturnType<typeof createTownAudio>
