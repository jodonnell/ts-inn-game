import { Howler } from "howler"
import { soundsIn } from "@/src/game/sim/spotter/gadgets"
import {
  GADGETS,
  gadgetAt,
  KINDS,
  type GadgetKind,
} from "@/src/game/sim/spotter/places"
import { isDown } from "@/src/game/sim/spotter/drone"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car, SpotterState } from "@/src/game/sim/spotter/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import type { Point } from "@/src/shared/sim/places"

/* What the gadgets sound like, and the ground as the town changes. All of it is made here, of plain waves. */

const TILE = 3200
/** At so many tiles it is half as loud, */
const HALF = 14
/** and from so many tiles to the side on it comes from that side alone. */
const ASIDE = 16

/** How loud it is there, and from which side of the picture, from -1 to 1. */
export const heardAt = (ear: Point, at: Point) => {
  const [dx, dy] = [(at.x - ear.x) / TILE, (at.y - ear.y) / TILE]
  const side = ((dx - dy) * Math.SQRT1_2) / ASIDE
  return {
    loud: 1 / (1 + (Math.hypot(dx, dy) / HALF) ** 2),
    side: Math.max(-1, Math.min(1, side)),
  }
}

/** How loud the car is to somebody, who hears it from well before it could see them. */
export const engineAt = (ear: Point, car: Point) => {
  const { tells } = HUNT.car
  const share = Math.max(0, 1 - farBetween(ear, car) / (1.5 * tells))
  return { loud: share ** 1.5, side: heardAt(ear, car).side }
}
/** What else is heard of it, as it goes from one state to the next. */
export const carHeard = (
  before: Car | null,
  now: Car | null,
): "brakes" | "doors" | null => {
  if (!before || !now) return null
  if (now.stops && !before.stops) return "brakes"
  const isOut = (car: Car) => car.stops?.out !== undefined
  return isOut(before) !== isOut(now) ? "doors" : null
}

/** Between two beats of the heart, in seconds: with the slow one just near enough, and right there. */
const BEATS = { far: 1.05, close: 0.34 }
/**
 * How the walker's heart beats for the slow one, which they never see: louder and faster the
 * closer it is, or null if it isn't close.
 */
export const beatOf = (
  ear: Point,
  slow: Point | null,
): Readonly<{ loud: number; every: number }> | null => {
  const { felt } = HUNT.slow
  const far = slow ? farBetween(ear, slow) : Infinity
  if (far > felt) return null
  const share = 1 - far / felt
  return {
    loud: 0.25 + 0.75 * share,
    every: BEATS.far + (BEATS.close - BEATS.far) * share,
  }
}

type Tone = Readonly<{
  wave: OscillatorType
  loud: number
  /** Each for so long, in seconds: no tone at all is a rest. They go on from the first again. */
  notes: readonly (readonly [seconds: number, ...tones: number[]])[]
}>
/** Some of them higher and some lower, each after a while of its own, for as long as it goes on. */
function bubbles(): Tone["notes"] {
  const share = (i: number, by: number) => (Math.sin(i * by) * 43758.5) % 1
  const all: [number, ...number[]][] = []
  const lasts = KINDS.stew.lasts / STEPS_PER_SECOND
  for (let i = 1, at = 0; at < lasts; i += 1) {
    const [rest, tone] = [12.9898, 78.233].map((by) => Math.abs(share(i, by)))
    const bubble = 0.05 + 0.04 * tone
    all.push([0.12 + 0.75 * rest], [bubble, Math.round(150 + 130 * tone)])
    at += 0.12 + 0.75 * rest + bubble
  }
  return all
}
const TONES: Readonly<Record<GadgetKind, Tone>> = {
  phone: {
    ...{ wave: "sine", loud: 0.3 },
    notes: [[0.4, 440, 480], [0.2], [0.4, 440, 480], [1.4]],
  },
  alarm: {
    wave: "square",
    loud: 0.12,
    notes: [
      [0.32, 880],
      [0.32, 640],
    ],
  },
  siren: {
    ...{ wave: "sawtooth", loud: 0.12 },
    notes: [620, 760, 920, 1080, 920, 760].map((tone) => [0.17, tone] as const),
  },
  horn: { wave: "sawtooth", loud: 0.26, notes: [[4, 233, 294, 349]] },
  bell: { wave: "sine", loud: 0.3, notes: [[1.1, 196, 392, 523], [0.9]] },
  // It bubbles on the fire, never twice the same: what goes on like that in a beat is a rattle.
  stew: { ...{ wave: "sine", loud: 0.13 }, notes: bubbles() },
  // An old waltz, as thin as from a tin
  radio: {
    ...{ wave: "triangle", loud: 0.2 },
    notes: [
      ...([
        [0.3, 523],
        [0.3, 659, 784],
        [0.3, 659, 784],
      ] as const),
      ...([
        [0.3, 494],
        [0.3, 698, 784],
        [0.3, 698, 784],
      ] as const),
      ...([
        [0.3, 440],
        [0.3, 523, 659],
        [0.3, 523, 659],
      ] as const),
      ...([[0.3, 392], [0.3, 587, 698], [0.3], [0.6]] as const),
    ],
  },
}

type Playing = Readonly<{
  heard: (loud: number, side: number) => void
  stop: () => void
}>

const play = (
  context: AudioContext,
  to: AudioNode,
  kind: GadgetKind,
): Playing => {
  const { wave, loud, notes } = TONES[kind]
  const volume = context.createGain()
  const pan = context.createStereoPanner()
  volume.gain.value = 0
  volume.connect(pan).connect(to)
  const end = context.currentTime + KINDS[kind].lasts / STEPS_PER_SECOND
  const all: OscillatorNode[] = []
  let at = context.currentTime
  for (let i = 0; at < end; i += 1) {
    const [seconds, ...tones] = notes[i % notes.length]
    const until = Math.min(end, at + seconds)
    for (const tone of tones) {
      const own = context.createOscillator()
      const gain = context.createGain()
      own.type = wave
      own.frequency.value = tone
      // Without a click at either end
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(loud / tones.length, at + 0.015)
      gain.gain.setValueAtTime(
        loud / tones.length,
        Math.max(at + 0.015, until - 0.03),
      )
      gain.gain.linearRampToValueAtTime(0, until)
      own.connect(gain).connect(volume)
      own.start(at)
      own.stop(until)
      all.push(own)
    }
    at = until
  }
  return {
    heard(share, side) {
      volume.gain.setTargetAtTime(share, context.currentTime, 0.08)
      pan.pan.setTargetAtTime(side, context.currentTime, 0.08)
    },
    stop() {
      for (const own of all) own.disconnect()
      volume.disconnect()
      pan.disconnect()
    },
  }
}

/** The drone, as it is hit and falls */
const crash = (context: AudioContext, to: AudioNode, loud: number) => {
  const now = context.currentTime
  for (const [wave, from, until, by] of [
    ["sawtooth", 900, 70, 0.5],
    ["square", 140, 40, 0.18],
  ] as const) {
    const own = context.createOscillator()
    const gain = context.createGain()
    own.type = wave
    own.frequency.setValueAtTime(from, now)
    own.frequency.exponentialRampToValueAtTime(until, now + by)
    gain.gain.setValueAtTime(0.25 * loud, now)
    gain.gain.linearRampToValueAtTime(0, now + by)
    own.connect(gain).connect(to)
    own.start()
    own.stop(now + by)
  }
}

/** A second of what sounds like nothing in particular, to cut other sounds out of. */
const noiseIn = (context: AudioContext) => {
  const many = context.sampleRate
  const buffer = context.createBuffer(1, many, many)
  const all = buffer.getChannelData(0)
  for (let i = 0; i < many; i += 1) all[i] = Math.random() * 2 - 1
  const own = context.createBufferSource()
  own.buffer = buffer
  own.loop = true
  return own
}

/** The ground, as places sink into it and come up. */
const rumble = (context: AudioContext, to: AudioNode) => {
  const own = context.createOscillator()
  const gain = context.createGain()
  const now = context.currentTime
  own.type = "triangle"
  own.frequency.setValueAtTime(46, now)
  own.frequency.linearRampToValueAtTime(31, now + 2.6)
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(0.5, now + 0.5)
  gain.gain.linearRampToValueAtTime(0, now + 2.8)
  own.connect(gain).connect(to)
  // Earth that slides, as small speakers play nothing of the rest
  const slides = noiseIn(context)
  const dull = context.createBiquadFilter()
  const less = context.createGain()
  dull.type = "lowpass"
  dull.frequency.setValueAtTime(420, now)
  dull.frequency.linearRampToValueAtTime(180, now + 2.6)
  less.gain.value = 0.55
  slides.connect(dull).connect(less).connect(gain)
  slides.start()
  slides.stop(now + 2.9)
  own.start()
  own.stop(now + 2.9)
}

/** A tin that pops open, and what comes out of it */
const hiss = (context: AudioContext, to: AudioNode, loud: number) => {
  const now = context.currentTime
  const own = noiseIn(context)
  const cut = context.createBiquadFilter()
  const gain = context.createGain()
  cut.type = "bandpass"
  cut.Q.value = 0.6
  cut.frequency.setValueAtTime(900, now)
  cut.frequency.linearRampToValueAtTime(3400, now + 0.12)
  cut.frequency.linearRampToValueAtTime(1500, now + 1.7)
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(0.5 * loud, now + 0.015)
  gain.gain.linearRampToValueAtTime(0.2 * loud, now + 0.25)
  gain.gain.linearRampToValueAtTime(0, now + 1.8)
  own.connect(cut).connect(gain).connect(to)
  own.start()
  own.stop(now + 1.85)
}

/** The iron of a trap */
const snap = (context: AudioContext, to: AudioNode, loud: number) => {
  const now = context.currentTime
  for (const [tone, by] of [
    [1870, 0.5],
    [2630, 0.35],
    [310, 0.12],
  ]) {
    const own = context.createOscillator()
    const gain = context.createGain()
    own.type = "triangle"
    own.frequency.value = tone
    gain.gain.setValueAtTime(0.22 * loud, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + by)
    own.connect(gain).connect(to)
    own.start()
    own.stop(now + by)
  }
}

/** One beat of a heart, which is two thumps */
const beat = (context: AudioContext, to: AudioNode, loud: number) => {
  for (const [after, tone, share] of [
    [0, 62, 1],
    [0.15, 50, 0.7],
    // The same higher up, as small speakers play nothing of those
    [0, 132, 0.42],
    [0.15, 108, 0.3],
  ]) {
    const at = context.currentTime + after
    const own = context.createOscillator()
    const gain = context.createGain()
    own.type = "triangle"
    own.frequency.setValueAtTime(tone * 1.7, at)
    own.frequency.exponentialRampToValueAtTime(tone, at + 0.06)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.75 * loud * share, at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.17)
    own.connect(gain).connect(to)
    own.start(at)
    own.stop(at + 0.18)
  }
}

/** Old brakes, and stones under the wheels */
const brakes = (context: AudioContext, to: AudioNode, loud: number) => {
  const now = context.currentTime
  for (const [tone, share] of [
    [1240, 0.1],
    [1890, 0.05],
  ]) {
    const own = context.createOscillator()
    const gain = context.createGain()
    own.type = "sawtooth"
    own.frequency.setValueAtTime(tone, now)
    own.frequency.linearRampToValueAtTime(tone * 0.86, now + 0.7)
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(share * loud, now + 0.08)
    gain.gain.linearRampToValueAtTime(0, now + 0.72)
    own.connect(gain).connect(to)
    own.start()
    own.stop(now + 0.75)
  }
  const stones = noiseIn(context)
  const cut = context.createBiquadFilter()
  const gain = context.createGain()
  cut.type = "bandpass"
  cut.frequency.value = 700
  gain.gain.setValueAtTime(0.5 * loud, now)
  gain.gain.linearRampToValueAtTime(0, now + 0.8)
  stones.connect(cut).connect(gain).connect(to)
  stones.start()
  stones.stop(now + 0.85)
}

/** Two doors, one just after the other */
const doors = (context: AudioContext, to: AudioNode, loud: number) => {
  for (const after of [0, 0.21]) {
    const at = context.currentTime + after
    const thud = context.createOscillator()
    const gain = context.createGain()
    thud.type = "triangle"
    thud.frequency.setValueAtTime(190, at)
    thud.frequency.exponentialRampToValueAtTime(62, at + 0.1)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.6 * loud, at + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
    thud.connect(gain).connect(to)
    thud.start(at)
    thud.stop(at + 0.18)
    const rattle = noiseIn(context)
    const cut = context.createBiquadFilter()
    const less = context.createGain()
    cut.type = "lowpass"
    cut.frequency.value = 1500
    less.gain.setValueAtTime(0, at)
    less.gain.linearRampToValueAtTime(0.4 * loud, at + 0.004)
    less.gain.exponentialRampToValueAtTime(0.0001, at + 0.07)
    rattle.connect(cut).connect(less).connect(to)
    rattle.start(at)
    rattle.stop(at + 0.09)
  }
}

/** The car's engine, for as long as it is about */
const engine = (context: AudioContext, to: AudioNode): Playing => {
  const volume = context.createGain()
  const pan = context.createStereoPanner()
  const dull = context.createBiquadFilter()
  volume.gain.value = 0
  dull.frequency.value = 420
  dull.connect(volume).connect(pan).connect(to)
  const all = [41, 62.5, 83].map((tone) => {
    const own = context.createOscillator()
    own.type = "sawtooth"
    own.frequency.value = tone
    own.connect(dull)
    own.start()
    return own
  })
  return {
    heard(loud, side) {
      volume.gain.setTargetAtTime(loud * 0.3, context.currentTime, 0.08)
      pan.pan.setTargetAtTime(side, context.currentTime, 0.08)
    },
    stop() {
      for (const own of all) own.stop()
      for (const each of [dull, volume, pan]) each.disconnect()
    },
  }
}

/** What is left of all else at least, while the heart beats as loud as it can. */
const UNDER = 0.35

export const createSounds = () => {
  /** What all goes through that mustn't drown the heart. */
  let others: GainNode | null = null
  let driving: Playing | null = null
  let shut = 0
  let carBefore: Car | null = null
  let wasDown = false
  /** When the smoke was thrown that is there. */
  let thrown: number | null = null
  /** When the heart beat last. */
  let beaten = 0
  const playing = new Map<string, Playing>()
  let map: string | null = null
  return {
    /** Has all be heard that sounds in this state, from where somebody is, who walks out there or flies. */
    follow(state: SpotterState, ear: Point, isWalking: boolean) {
      const context = Howler.ctx as AudioContext | null
      if (!context || context.state !== "running") return
      const to = Howler.masterGain
      if (!others) {
        others = context.createGain()
        others.connect(to)
      }
      if (map !== null && map !== state.yard.map) rumble(context, to)
      ;({ map } = state.yard)
      const { drone } = state.hunt
      if (isDown(drone) && !wasDown)
        crash(context, to, heardAt(ear, drone).loud)
      wasDown = isDown(drone)
      const { smoke } = state.hunt
      if (smoke && smoke.since !== thrown)
        hiss(context, to, heardAt(ear, smoke).loud)
      thrown = smoke?.since ?? null
      const heart = isWalking ? beatOf(ear, state.hunt.slow) : null
      others.gain.setTargetAtTime(
        heart ? 1 - (1 - UNDER) * heart.loud : 1,
        ...([context.currentTime, 0.3] as const),
      )
      if (heart && context.currentTime - beaten >= heart.every) {
        beaten = context.currentTime
        beat(context, to, heart.loud)
      }
      const caught = state.hunt.traps.filter((each) => each.shut !== undefined)
      const last = caught.toSorted((one, other) => other.shut! - one.shut!)[0]
      if (last && caught.length > shut)
        snap(context, to, heardAt(ear, last).loud)
      shut = caught.length
      const { car } = state.hunt
      if (car) {
        driving ??= engine(context, others)
        const { loud, side } = engineAt(ear, car)
        // It idles while it stands.
        driving.heard(car.stops ? loud * 0.6 : loud, side)
        const heard = carHeard(carBefore, car)
        const make = heard === "brakes" ? brakes : doors
        if (heard) make(context, others, heardAt(ear, car).loud)
      } else {
        driving?.stop()
        driving = null
      }
      carBefore = car
      const now = new Set<string>()
      for (const i of soundsIn(state)) {
        const { id, kind } = GADGETS[i]
        const key = `${id} ${state.hunt.rang[id]}`
        now.add(key)
        const own = playing.get(key) ?? play(context, others, kind)
        playing.set(key, own)
        const { loud, side } = heardAt(ear, gadgetAt(state.yard.map, i))
        own.heard(loud, side)
      }
      for (const [key, own] of playing)
        if (!now.has(key)) {
          own.stop()
          playing.delete(key)
        }
    },
    dispose() {
      for (const own of playing.values()) own.stop()
      playing.clear()
      driving?.stop()
      driving = null
      others?.disconnect()
      others = null
    },
  }
}
