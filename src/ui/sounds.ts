import { Howl, Howler } from "howler"
import air from "@/assets/sfx/air.wav"
import alarm from "@/assets/sfx/alarm.wav"
import bell from "@/assets/sfx/bell.mp3"
import bees from "@/assets/sfx/bees.wav"
import birds from "@/assets/sfx/birds.wav"
import bus from "@/assets/sfx/bus.wav"
import buzz from "@/assets/sfx/buzz.wav"
import snore from "@/assets/sfx/snore.wav"
import childrenBurst from "@/assets/sfx/children-burst.wav"
import children from "@/assets/sfx/children.wav"
import crickets from "@/assets/sfx/crickets.wav"
import bark from "@/assets/sfx/bark.wav"
import chomp from "@/assets/sfx/chomp.wav"
import chop from "@/assets/sfx/chop.wav"
import chopping from "@/assets/sfx/chopping.wav"
import clang from "@/assets/sfx/clang.wav"
import clunk from "@/assets/sfx/clunk.wav"
import crash from "@/assets/sfx/crash.wav"
import knock from "@/assets/sfx/knock.wav"
import frying from "@/assets/sfx/frying.wav"
import goose from "@/assets/sfx/goose.wav"
import clatter from "@/assets/sfx/clatter.wav"
import drain from "@/assets/sfx/drain.wav"
import drip from "@/assets/sfx/drip.wav"
import flood from "@/assets/sfx/flood.wav"
import gust from "@/assets/sfx/gust.wav"
import horn from "@/assets/sfx/horn.wav"
import hum from "@/assets/sfx/hum.wav"
import lastLamp from "@/assets/sfx/last-lamp.wav"
import latch from "@/assets/sfx/latch.wav"
import mopping from "@/assets/sfx/mopping.wav"
import powerOn from "@/assets/sfx/power-on.wav"
import powerOut from "@/assets/sfx/power-out.wav"
import rain from "@/assets/sfx/rain.wav"
import register from "@/assets/sfx/register.wav"
import chatter from "@/assets/sfx/chatter.wav"
import patter from "@/assets/sfx/patter.wav"
import ring from "@/assets/sfx/ring.wav"
import rumble from "@/assets/sfx/rumble.wav"
import rustle from "@/assets/sfx/rustle.wav"
import sigh from "@/assets/sfx/sigh.wav"
import sizzle from "@/assets/sfx/sizzle.wav"
import slam from "@/assets/sfx/slam.wav"
import song from "@/assets/sfx/song.wav"
import sparks from "@/assets/sfx/sparks.wav"
import squeak from "@/assets/sfx/squeak.wav"
import thunderclap from "@/assets/sfx/thunderclap.wav"
import title from "@/assets/sfx/title.wav"
import titleRise from "@/assets/sfx/title-rise.wav"
import toaster from "@/assets/sfx/toaster.wav"
import truck from "@/assets/sfx/truck.wav"
import unlatch from "@/assets/sfx/unlatch.wav"
import voice from "@/assets/sfx/voice.wav"
import cackle from "@/assets/sfx/cackle.wav"
import cluck from "@/assets/sfx/cluck.wav"
import splat from "@/assets/sfx/splat.wav"
import yelp from "@/assets/sfx/yelp.wav"
import clink from "@/assets/sfx/clink.wav"
import murmur from "@/assets/sfx/murmur.wav"
import pour from "@/assets/sfx/pour.wav"
import shaker from "@/assets/sfx/shaker.wav"
import tune from "@/assets/sfx/tune.wav"
import { CALLS } from "@/src/session/outdoors"
import type { Loop, Sound } from "@/src/session/sounds"
import { GOOSE_CALLS } from "@/src/session/sounds/animals"
import { MELODY, PHRASE_MS, SYLLABLES, TUNE } from "./voice"

type Part = Readonly<{ at: number; length: number }>
/** Parts of a file, by their number, as Howler wants them. */
const spriteOf = (parts: readonly Part[]) =>
  Object.fromEntries(
    parts.map(({ at, length }, i): [string, [number, number]] => [
      String(i),
      [at, length],
    ]),
  )

/** A voice's syllables come evenly. */
const VOICE_PARTS = Array.from({ length: SYLLABLES.count }, (_, i) => ({
  at: i * SYLLABLES.every,
  length: SYLLABLES.length,
}))
/** The notes of a song, a phrase after another. */
const SONG_PARTS = MELODY.flatMap((phrase, i) =>
  phrase.map(({ at, length }) => ({ at: i * PHRASE_MS + at, length })),
)

type OneShot = Readonly<{
  src: string
  volume: number
  patience: number
  /** For a file with several parts, which are played one at a time. */
  sprite?: Record<string, [number, number]>
}>

/**
 * Each sound's file and loudness, and how many milliseconds late it may start.
 * It can be late if the file is still loading, if the tab is hidden, or if the
 * browser blocks sound until the player presses a key or clicks. After that it
 * isn't played at all. A sound that a hidden tab broke off goes by the same.
 */
const SOUNDS: Readonly<Record<Sound, OneShot>> = {
  bell: { src: bell, volume: 1, patience: 10000 },
  // Both thunders are made by scripts/make-thunder.mjs.
  thunderclap: { src: thunderclap, volume: 0.7, patience: 500 },
  rumble: { src: rumble, volume: 0.45, patience: 500 },
  // A phone's, made by scripts/make-buzz.mjs
  buzz: { src: buzz, volume: 0.4, patience: 500 },
  // A taxi in the street, made by scripts/make-horn.mjs
  horn: { src: horn, volume: 0.5, patience: 500 },
  // Something picked up, made by scripts/make-rustle.mjs
  rustle: { src: rustle, volume: 0.4, patience: 250 },
  // The numbers of rooms that fall off, made by scripts/make-clatter.mjs
  clatter: { src: clatter, volume: 0.6, patience: 250 },
  // A door that swings open and shut, made by scripts/make-door.mjs
  unlatch: { src: unlatch, volume: 0.6, patience: 250 },
  latch: { src: latch, volume: 0.6, patience: 250 },
  // As the last of the children are out, made by scripts/make-sigh.mjs
  sigh: { src: sigh, volume: 0.8, patience: 300 },
  // The same door, slammed
  slam: { src: slam, volume: 0.9, patience: 250 },
  // A glass in the bar, made by scripts/make-bar.mjs, as all that is heard of it
  clink: { src: clink, volume: 0.45, patience: 250 },
  // A mouse, made by scripts/make-mouse.mjs, with feet that come often, so softly
  squeak: { src: squeak, volume: 0.45, patience: 150 },
  patter: { src: patter, volume: 0.3, patience: 100 },
  // A goose, made by scripts/make-goose.mjs, its bite, and who is bitten, by make-bite.mjs
  goose: {
    src: goose,
    volume: 0.6,
    patience: 200,
    sprite: spriteOf(GOOSE_CALLS),
  },
  chomp: { src: chomp, volume: 0.9, patience: 150 },
  yelp: { src: yelp, volume: 0.6, patience: 200 },
  // The hen, and an egg that is stepped on, made by scripts/make-hen.mjs
  cluck: { src: cluck, volume: 0.3, patience: 150 },
  cackle: { src: cackle, volume: 0.45, patience: 250 },
  splat: { src: splat, volume: 0.7, patience: 150 },
  // Toast that is done, made by scripts/make-kitchen.mjs: one waits for it
  toaster: { src: toaster, volume: 0.6, patience: 250 },
  // A big dog, made by scripts/make-bark.mjs
  bark: { src: bark, volume: 0.6, patience: 200 },
  // The washer that walks, made by scripts/make-clunk.mjs: it comes often
  clunk: { src: clunk, volume: 0.45, patience: 100 },
  // Junk that is broken up, made by scripts/make-junk.mjs: blows come often
  chop: { src: chop, volume: 0.55, patience: 100 },
  clang: { src: clang, volume: 0.45, patience: 100 },
  crash: { src: crash, volume: 0.85, patience: 150 },
  // Three raps on a door, made by scripts/make-knock.mjs
  knock: { src: knock, volume: 0.6, patience: 200 },
  // The calls of birds outside, made by scripts/make-birds.mjs
  birds: { src: birds, volume: 0.11, patience: 250, sprite: spriteOf(CALLS) },
  // Syllables of a babble, made by scripts/make-voice.mjs. They come often, so
  // softly, and one that is late is better left out.
  voice: {
    src: voice,
    volume: 0.25,
    patience: 100,
    sprite: spriteOf(VOICE_PARTS),
  },
  // The notes of a tune, made by scripts/make-hum.mjs. They are held for longer
  // than syllables, and sound louder for it.
  hum: { src: hum, volume: 0.16, patience: 100, sprite: spriteOf(TUNE) },
  // The notes of who comes home from a party, made by scripts/make-song.mjs: it is
  // to be noticed from the lobby, but not to be a nuisance beside them.
  song: {
    src: song,
    volume: 0.24,
    patience: 100,
    sprite: spriteOf(SONG_PARTS),
  },
  // A payment in the report on a day, made by scripts/make-register.mjs
  register: { src: register, volume: 0.45, patience: 250 },
  // The wind, which bangs the front door open: made by scripts/make-gust.mjs
  gust: { src: gust, volume: 0.8, patience: 250 },
  // All that hums runs down, and starts again: made by scripts/make-power.mjs
  powerOut: { src: powerOut, volume: 0.8, patience: 250 },
  powerOn: { src: powerOn, volume: 0.8, patience: 250 },
  lastLamp: { src: lastLamp, volume: 0.9, patience: 250 },
  // The last water of a flood, made by scripts/make-flood.mjs
  drain: { src: drain, volume: 0.6, patience: 250 },
  // A drop through the roof, made by scripts/make-drip.mjs: often, so softly
  drip: { src: drip, volume: 0.22, patience: 100 },
  // The end of the first day: an old coach pulls up, made by scripts/make-bus.mjs,
  bus: { src: bus, volume: 0.5, patience: 500 },
  // The garbage truck out in the street, made by scripts/make-truck.mjs. It is to be
  // heard all over the inn.
  truck: { src: truck, volume: 0.85, patience: 500 },
  // children burst in, made by scripts/make-children.mjs,
  childrenBurst: { src: childrenBurst, volume: 0.7, patience: 250 },
  children: { src: children, volume: 0.6, patience: 500 },
  // They sleep it off all over the inn, made by scripts/make-snore.mjs: softly
  snore: { src: snore, volume: 0.3, patience: 250 },
  // and the music ends with a blow for each word, made by scripts/make-title.mjs.
  titleRise: { src: titleRise, volume: 0.8, patience: 100 },
  title: { src: title, volume: 1, patience: 100 },
}

/**
 * How a sound is played: `pitch` as a share of its own (2 is an octave up),
 * `loudness` as a share of its usual, and for the voice, which syllable, of a tune,
 * which note, or of the birds, which call.
 */
export type HowPlayed = Readonly<{
  pitch?: number
  loudness?: number
  syllable?: number
  /** Who it comes from, for `cut` to tell them apart. */
  by?: string
}>

/** Heard so often that they are played a little differently each time. */
const VARIED: readonly Sound[] = [
  "clink",
  "unlatch",
  "latch",
  "squeak",
  "patter",
  "cluck",
]

/**
 * How one of those is played as the `count`th of them: up to 4% higher or lower than it was
 * asked for, and up to a fifth softer. The steps are uneven shares of the whole range, so
 * the next one is always some way off, and none come round again soon.
 */
const variedFrom = (how: HowPlayed, count: number): HowPlayed => ({
  ...how,
  pitch: (how.pitch ?? 1) * (0.96 + 0.08 * ((count * 0.618) % 1)),
  loudness: (how.loudness ?? 1) * (1 - 0.2 * ((count * 0.755) % 1)),
})

/**
 * A press that lets the browser play sound may also skip the opening scene. So
 * what has waited for one waits this many milliseconds more, to be hushed first.
 */
const AFTER_PRESS = 150

/** As long as the picture takes when the opening scene is skipped. */
const HUSH_MS = 330
/** For who falls silent: not at once, which would click. */
const CUT_MS = 50

type LoopSound = Readonly<{
  src: string
  volume: number
  /** How long it takes to get as loud as it is somewhere else, as through a door. */
  fadeMs: number
}>
const LOOPS: Readonly<Record<Loop, LoopSound>> = {
  // As loud as it is in the street, made by scripts/make-rain.mjs
  rain: { src: rain, volume: 0.35, fadeMs: 800 },
  // The phone at the desk, made by scripts/make-ring.mjs: it is there or it isn't.
  ring: { src: ring, volume: 0.5, fadeMs: 0 },
  // An alarm clock, made by scripts/make-alarm.mjs: softer than the phone, as it goes on for longer.
  alarm: { src: alarm, volume: 0.3, fadeMs: 80 },
  // A mop on the floor, made by scripts/make-mopping.mjs: it stops with whoever mops.
  mop: { src: mopping, volume: 0.25, fadeMs: 100 },
  // The old fuse box, made by scripts/make-sparks.mjs: it stops with who works on it.
  spark: { src: sparks, volume: 0.2, fadeMs: 60 },
  // A toilet that runs over, made by scripts/make-flood.mjs: it is heard as one comes near.
  flood: { src: flood, volume: 0.25, fadeMs: 250 },
  // Bees, made by scripts/make-bees.mjs: soft, as they may be about for hours.
  bees: { src: bees, volume: 0.22, fadeMs: 250 },
  // Eggs in the pan, raw and then ready, made by scripts/make-kitchen.mjs
  frying: { src: frying, volume: 0.3, fadeMs: 200 },
  sizzle: { src: sizzle, volume: 0.3, fadeMs: 200 },
  // The chef's knife, by the same
  chopping: { src: chopping, volume: 0.3, fadeMs: 80 },
  // The teeth of a séance, made by scripts/make-chatter.mjs: louder as one comes near
  chatter: { src: chatter, volume: 0.3, fadeMs: 150 },
  // The guests in the bar, its jukebox, and what is poured and shaken
  murmur: { src: murmur, volume: 0.3, fadeMs: 500 },
  tune: { src: tune, volume: 0.28, fadeMs: 600 },
  pour: { src: pour, volume: 0.35, fadeMs: 60 },
  shaker: { src: shaker, volume: 0.4, fadeMs: 40 },
  // Outdoors when it is dry: made by scripts/make-air.mjs, and always there,
  air: { src: air, volume: 0.25, fadeMs: 800 },
  // and by scripts/make-crickets.mjs, at night. They are high, so softer.
  crickets: { src: crickets, volume: 0.25, fadeMs: 800 },
}

/** Something that started, by Howler's id. A sound can overlap itself. */
type Started = Readonly<{
  sound: Sound
  by?: string
  id: number
  volume: number
}>
/** More than ever play at once. */
const MOST_STARTED = 20

/** Plays the game's sounds, but never in a hidden tab. */
export type Sounds = Readonly<{
  play: (sound: Sound, how?: HowPlayed) => void
  /**
   * How loud one of those that go on by themselves is from now on, from 0 to 1. It
   * starts as soon as it can be heard, however late. Call it as often as you like.
   */
  loop: (name: Loop, loudness: number) => void
  /** Silences all of these, until they are told of again: for a game that stands still. */
  quiet: () => void
  /**
   * Breaks off a sound of one person at once, or what of it is still waiting to
   * start. That of others goes on.
   */
  cut: (sound: Sound, by: string) => void
  /**
   * Fades them all out quickly, but for those that go on by themselves. Those still
   * waiting to start never do.
   */
  hush: () => void
  /** Stops and frees them all. */
  dispose: () => void
}>

/**
 * Asks to be heard, within a press. Safari may allow sound only then, and with a
 * friend, the game starts at the press of whoever is ready last.
 */
export const allowSound = () => {
  // Howler only has its final context once a sound is made: where it doesn't run at
  // 44100 Hz, that closes the first one, and what the press allowed is lost with it.
  new Howl({ src: [bell], preload: false }).unload()
  void Howler.ctx?.resume().catch(() => {})
}

export const createSounds = (): Sounds => {
  /** When each sound that hasn't started yet was asked for, and how. */
  const asked = new Map<Sound, { at: number; how: HowPlayed }>()
  /** It waits for the browser to let sound play. */
  let isWaking = false
  /** The latest ones. Many of them have ended. */
  let started: Started[] = []
  /** How many of those that vary were asked for. */
  let varied = 0

  const isHidden = () => document.visibilityState === "hidden"

  const isAllowed = () => {
    // It has none in a browser without Web Audio.
    const context = Howler.ctx as AudioContext | null
    return !context || context.state === "running"
  }

  /** What goes on by itself, as loud as it is told, and in one loop. */
  const createLoop = ({ src, volume: full, fadeMs }: LoopSound) => {
    /** The one that plays, while there is one, and how loud it gets or is. */
    let going: { id: number; volume: number } | null = null
    /** How loud it should be. */
    let volume = 0
    const isRight = () => (going?.volume ?? 0) === volume

    const howl = new Howl({
      ...{
        src: [src],
        loop: true,
        volume: 0,
        onload: () => startWhenAllowed(),
      },
      // Howler also calls this when another fade takes over.
      onfade(id) {
        const isSilent = going?.volume === 0 && howl.volume(id) === 0
        if (isSilent) stop(id)
      },
    })
    const stop = (id: number) => {
      going = null
      howl.stop(id)
    }
    const follow = () => {
      if (isRight() || howl.state() !== "loaded") return
      const id = going?.id ?? howl.play()
      going = { id, volume }
      const from = howl.volume(id) as number
      if (volume === 0 && (from === 0 || fadeMs === 0)) stop(id)
      else if (fadeMs === 0) howl.volume(volume, id)
      else howl.fade(from, volume, fadeMs, id)
    }
    return {
      ...{ isRight, follow },
      tell(loudness: number) {
        // Howler fades by hundredths. It also goes silent sooner for it.
        volume = Math.round(100 * full * loudness) / 100
        if (isRight()) return
        // Not the others: one that waits for a press may still be hushed by it.
        if (!isAllowed()) startWhenAllowed()
        else if (!isHidden()) follow()
      },
      pause: () => void (going && howl.pause(going.id)),
      /** Plays on after a pause, or stops if it is over by now. */
      goOn() {
        if (going && volume === 0 && fadeMs === 0) stop(going.id)
        else if (going) howl.play(going.id)
      },
      unload: () => void howl.unload(),
    }
  }

  const start = () => {
    if (isHidden()) return
    allLoops.forEach(({ follow }) => follow())
    for (const [sound, { at, how }] of asked) {
      const howl = howls[sound]
      if (howl.state() !== "loaded") continue
      asked.delete(sound)
      if (performance.now() - at > SOUNDS[sound].patience) continue
      const { pitch, loudness = 1, syllable, by } = how
      const id = howl.play(
        syllable === undefined ? undefined : String(syllable),
      )
      const volume = SOUNDS[sound].volume * loudness
      if (pitch !== undefined) howl.rate(pitch, id)
      if (loudness !== 1) howl.volume(volume, id)
      // Those that have ended go first, so that many short ones, like the
      // blips of a voice, never push out a long one that still plays.
      const playing = started.filter((each) =>
        howls[each.sound].playing(each.id),
      )
      started = [...playing, { sound, by, id, volume }].slice(-MOST_STARTED)
    }
  }
  /**
   * Starts what was asked for, once it can be heard. Howler would do this too,
   * but it would play everything that it was asked for in the meantime at once.
   */
  const startWhenAllowed = () => {
    if (isAllowed()) return start()
    if (
      isWaking ||
      (asked.size === 0 && allLoops.every(({ isRight }) => isRight()))
    )
      return
    isWaking = true
    const before = performance.now()
    const stopWaiting = () => {
      isWaking = false
    }
    Howler.ctx.resume().then(() => {
      stopWaiting()
      const wasBlocked = performance.now() - before > AFTER_PRESS
      if (wasBlocked) setTimeout(start, AFTER_PRESS)
      else start()
    }, stopWaiting)
  }

  const howls = Object.fromEntries(
    Object.entries(SOUNDS).map(([sound, { src, volume, sprite }]) => [
      sound,
      new Howl({ src: [src], volume, sprite, onload: startWhenAllowed }),
    ]),
  ) as Record<Sound, Howl>

  const loops = Object.fromEntries(
    Object.entries(LOOPS).map(([name, sound]) => [name, createLoop(sound)]),
  ) as Record<Loop, ReturnType<typeof createLoop>>
  const allLoops = Object.values(loops)

  // Safari may allow sound only if it is asked within the press that starts the
  // game, and not at the first sound, a moment later. Blocked, it just waits.
  void Howler.ctx?.resume().catch(() => {})

  let paused: Started[] = []
  let hiddenAt = 0
  const onVisibilityChange = () => {
    if (isHidden()) {
      hiddenAt = performance.now()
      paused = started.filter(({ sound, id }) => howls[sound].playing(id))
      paused.forEach(({ sound, id }) => howls[sound].pause(id))
      allLoops.forEach(({ pause }) => pause())
      return
    }
    const hiddenFor = performance.now() - hiddenAt
    for (const { sound, id } of paused) {
      // This goes on from where it was paused, unless that was too long ago.
      if (hiddenFor <= SOUNDS[sound].patience) howls[sound].play(id)
      else howls[sound].stop(id)
    }
    paused = []
    allLoops.forEach(({ goOn }) => goOn())
    startWhenAllowed()
  }
  document.addEventListener("visibilitychange", onVisibilityChange)

  const fadeOut = ({ sound, id, volume }: Started, ms: number) => {
    const howl = howls[sound]
    const stop = () => void howl.stop(id)
    if (!howl.playing(id)) return stop()
    howl.once("fade", stop, id)
    howl.fade(volume, 0, ms, id)
  }

  return {
    play(sound, how = {}) {
      const played = VARIED.includes(sound) ? variedFrom(how, varied++) : how
      asked.set(sound, { at: performance.now(), how: played })
      startWhenAllowed()
    },
    loop: (name, loudness) => loops[name].tell(loudness),
    quiet: () => allLoops.forEach(({ tell }) => tell(0)),
    cut(sound, by) {
      if (asked.get(sound)?.how.by === by) asked.delete(sound)
      const isIt = (each: Started) => each.sound === sound && each.by === by
      paused = paused.filter((each) => !isIt(each))
      started.filter(isIt).forEach((each) => fadeOut(each, CUT_MS))
      started = started.filter((each) => !isIt(each))
    },
    hush() {
      asked.clear()
      paused = []
      started.forEach((each) => fadeOut(each, HUSH_MS))
      started = []
    },
    dispose() {
      document.removeEventListener("visibilitychange", onVisibilityChange)
      asked.clear()
      Object.values(howls).forEach((howl) => howl.unload())
      allLoops.forEach(({ unload }) => unload())
    },
  }
}
