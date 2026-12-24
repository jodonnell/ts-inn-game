import { Howl, Howler } from "howler"
import air from "@/assets/sfx/air.wav"
import bell from "@/assets/sfx/bell.mp3"
import birds from "@/assets/sfx/birds.wav"
import bus from "@/assets/sfx/bus.wav"
import buzz from "@/assets/sfx/buzz.wav"
import snore from "@/assets/sfx/snore.wav"
import childrenBurst from "@/assets/sfx/children-burst.wav"
import children from "@/assets/sfx/children.wav"
import crickets from "@/assets/sfx/crickets.wav"
import chomp from "@/assets/sfx/chomp.wav"
import goose from "@/assets/sfx/goose.wav"
import drain from "@/assets/sfx/drain.wav"
import flood from "@/assets/sfx/flood.wav"
import gust from "@/assets/sfx/gust.wav"
import hum from "@/assets/sfx/hum.wav"
import lastLamp from "@/assets/sfx/last-lamp.wav"
import latch from "@/assets/sfx/latch.wav"
import mopping from "@/assets/sfx/mopping.wav"
import powerOn from "@/assets/sfx/power-on.wav"
import powerOut from "@/assets/sfx/power-out.wav"
import rain from "@/assets/sfx/rain.wav"
import register from "@/assets/sfx/register.wav"
import patter from "@/assets/sfx/patter.wav"
import ring from "@/assets/sfx/ring.wav"
import rumble from "@/assets/sfx/rumble.wav"
import rustle from "@/assets/sfx/rustle.wav"
import sigh from "@/assets/sfx/sigh.wav"
import slam from "@/assets/sfx/slam.wav"
import song from "@/assets/sfx/song.wav"
import sparks from "@/assets/sfx/sparks.wav"
import squeak from "@/assets/sfx/squeak.wav"
import thunderclap from "@/assets/sfx/thunderclap.wav"
import title1 from "@/assets/sfx/title-1.wav"
import title2 from "@/assets/sfx/title-2.wav"
import title3 from "@/assets/sfx/title-3.wav"
import unlatch from "@/assets/sfx/unlatch.wav"
import voice from "@/assets/sfx/voice.wav"
import yelp from "@/assets/sfx/yelp.wav"
import { CALLS } from "@/src/session/outdoors"
import { GOOSE_CALLS, type Sound } from "@/src/session/sounds"
import { MELODY, PHRASE_MS, SYLLABLES, TUNE } from "./voice"

/**
 * Each sound's file and loudness, and how many milliseconds late it may start.
 * It can be late if the file is still loading, if the tab is hidden, or if the
 * browser blocks sound until the player presses a key or clicks. After that it
 * isn't played at all. A sound that a hidden tab broke off goes by the same.
 */
const SOUNDS = {
  bell: { src: bell, volume: 1, patience: 10000 },
  // Both thunders are made by scripts/make-thunder.mjs.
  thunderclap: { src: thunderclap, volume: 0.7, patience: 500 },
  rumble: { src: rumble, volume: 0.45, patience: 500 },
  // A phone's, made by scripts/make-buzz.mjs
  buzz: { src: buzz, volume: 0.4, patience: 500 },
  // Something picked up, made by scripts/make-rustle.mjs
  rustle: { src: rustle, volume: 0.4, patience: 250 },
  // A door that swings open and shut, made by scripts/make-door.mjs
  unlatch: { src: unlatch, volume: 0.6, patience: 250 },
  latch: { src: latch, volume: 0.6, patience: 250 },
  // As the last of the children are out, made by scripts/make-sigh.mjs
  sigh: { src: sigh, volume: 0.8, patience: 300 },
  // The same door, slammed
  slam: { src: slam, volume: 0.9, patience: 250 },
  // A mouse, made by scripts/make-mouse.mjs, with feet that come often, so softly
  squeak: { src: squeak, volume: 0.45, patience: 150 },
  patter: { src: patter, volume: 0.3, patience: 100 },
  // A goose, made by scripts/make-goose.mjs, its bite, and who is bitten, by make-bite.mjs
  goose: { src: goose, volume: 0.6, patience: 200 },
  chomp: { src: chomp, volume: 0.9, patience: 150 },
  yelp: { src: yelp, volume: 0.6, patience: 200 },
  // The calls of birds outside, made by scripts/make-birds.mjs
  birds: { src: birds, volume: 0.11, patience: 250 },
  // Syllables of a babble, made by scripts/make-voice.mjs. They come often, so
  // softly, and one that is late is better left out.
  voice: { src: voice, volume: 0.25, patience: 100 },
  // The notes of a tune, made by scripts/make-hum.mjs. They are held for longer
  // than syllables, and sound louder for it.
  hum: { src: hum, volume: 0.16, patience: 100 },
  // The notes of who comes home from a party, made by scripts/make-song.mjs: it is
  // to be noticed from the lobby, but not to be a nuisance beside them.
  song: { src: song, volume: 0.24, patience: 100 },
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
  // The end of the first day: an old coach pulls up, made by scripts/make-bus.mjs,
  bus: { src: bus, volume: 0.5, patience: 500 },
  // children burst in, made by scripts/make-children.mjs,
  childrenBurst: { src: childrenBurst, volume: 0.7, patience: 250 },
  children: { src: children, volume: 0.6, patience: 500 },
  // They sleep it off all over the inn, made by scripts/make-snore.mjs: softly
  snore: { src: snore, volume: 0.3, patience: 250 },
  // and an orchestra has a blow for each word, made by scripts/make-title.mjs.
  title1: { src: title1, volume: 0.9, patience: 100 },
  title2: { src: title2, volume: 0.9, patience: 100 },
  title3: { src: title3, volume: 0.9, patience: 100 },
} satisfies Record<Sound, object>

/** The voice's syllables, by their number, as parts of its file. */
const VOICE_SPRITE = Object.fromEntries(
  Array.from(
    { length: SYLLABLES.count },
    (_, i): [string, [number, number]] => [
      String(i),
      [i * SYLLABLES.every, SYLLABLES.length],
    ],
  ),
)

/** The tune's notes, the same way. */
const HUM_SPRITE = Object.fromEntries(
  TUNE.map(({ at, length }, i): [string, [number, number]] => [
    String(i),
    [at, length],
  ]),
)

/** The birds' calls, */
const BIRDS_SPRITE = Object.fromEntries(
  CALLS.map(({ at, length }, i): [string, [number, number]] => [
    String(i),
    [at, length],
  ]),
)

/** those of the goose, */
const GOOSE_SPRITE = Object.fromEntries(
  GOOSE_CALLS.map(({ at, length }, i): [string, [number, number]] => [
    String(i),
    [at, length],
  ]),
)

/** And the notes of a song, a phrase after another. */
const SONG_SPRITE = Object.fromEntries(
  MELODY.flatMap((phrase, i) =>
    phrase.map(({ at, length }) => ({ at: i * PHRASE_MS + at, length })),
  ).map(({ at, length }, i): [string, [number, number]] => [
    String(i),
    [at, length],
  ]),
)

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
const VARIED: readonly Sound[] = ["unlatch", "latch", "squeak", "patter"]

/**
 * How one of those is played as the `count`th of them: up to 4% higher or lower,
 * and up to a fifth softer. The steps are uneven shares of the whole range, so
 * the next one is always some way off, and none come round again soon.
 */
const variedBy = (count: number): HowPlayed => ({
  pitch: 0.96 + 0.08 * ((count * 0.618) % 1),
  loudness: 1 - 0.2 * ((count * 0.755) % 1),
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

/**
 * How loud rain is in the street, made by scripts/make-rain.mjs, and how long it
 * takes to get as loud as it is somewhere else, as through the front door.
 */
const RAIN = { src: rain, volume: 0.35, fadeMs: 800 }
/** The phone at the desk, made by scripts/make-ring.mjs: it is there or it isn't. */
const RING = { src: ring, volume: 0.5, fadeMs: 0 }
/** A mop on the floor, made by scripts/make-mopping.mjs: it stops with whoever mops. */
const MOPPING = { src: mopping, volume: 0.25, fadeMs: 100 }
/** The old fuse box, made by scripts/make-sparks.mjs: it stops with who works on it. */
const SPARKS = { src: sparks, volume: 0.2, fadeMs: 60 }
/** A toilet that runs over, made by scripts/make-flood.mjs: it is heard as one comes near. */
const FLOOD = { src: flood, volume: 0.25, fadeMs: 250 }
/** Outdoors when it is dry: made by scripts/make-air.mjs, and always there, */
const AIR = { src: air, volume: 0.25, fadeMs: 800 }
/** and by scripts/make-crickets.mjs, at night. They are high, so softer. */
const CRICKETS = { src: crickets, volume: 0.25, fadeMs: 800 }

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
   * How loud the rain is from now on, from 0 to 1. It goes on by itself, and
   * starts as soon as it can be heard, however late. Call it as often as you like.
   */
  rain: (loudness: number) => void
  /** The same for the phone at the front desk, which starts and stops at once. */
  ring: (loudness: number) => void
  /** And for a mop that goes over the floor. */
  mop: (loudness: number) => void
  /** And for the fuse box, while somebody is at it. */
  spark: (loudness: number) => void
  /** And for the water of a toilet that has run over. */
  flood: (loudness: number) => void
  /** For the air outdoors, which comes and goes as gently as the rain does, */
  air: (loudness: number) => void
  /** and for the crickets. */
  crickets: (loudness: number) => void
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
  const createLoop = ({ src, volume: full, fadeMs }: typeof RAIN) => {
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
    loops.forEach(({ follow }) => follow())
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
      (asked.size === 0 && loops.every(({ isRight }) => isRight()))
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

  const load = (
    { src, volume }: { src: string; volume: number },
    sprite?: Record<string, [number, number]>,
  ) => new Howl({ src: [src], volume, sprite, onload: startWhenAllowed })
  const howls: Record<Sound, Howl> = {
    bell: load(SOUNDS.bell),
    thunderclap: load(SOUNDS.thunderclap),
    rumble: load(SOUNDS.rumble),
    buzz: load(SOUNDS.buzz),
    rustle: load(SOUNDS.rustle),
    unlatch: load(SOUNDS.unlatch),
    latch: load(SOUNDS.latch),
    sigh: load(SOUNDS.sigh),
    slam: load(SOUNDS.slam),
    snore: load(SOUNDS.snore),
    squeak: load(SOUNDS.squeak),
    patter: load(SOUNDS.patter),
    goose: load(SOUNDS.goose, GOOSE_SPRITE),
    chomp: load(SOUNDS.chomp),
    yelp: load(SOUNDS.yelp),
    birds: load(SOUNDS.birds, BIRDS_SPRITE),
    voice: load(SOUNDS.voice, VOICE_SPRITE),
    hum: load(SOUNDS.hum, HUM_SPRITE),
    song: load(SOUNDS.song, SONG_SPRITE),
    register: load(SOUNDS.register),
    gust: load(SOUNDS.gust),
    powerOut: load(SOUNDS.powerOut),
    powerOn: load(SOUNDS.powerOn),
    lastLamp: load(SOUNDS.lastLamp),
    drain: load(SOUNDS.drain),
    bus: load(SOUNDS.bus),
    childrenBurst: load(SOUNDS.childrenBurst),
    children: load(SOUNDS.children),
    title1: load(SOUNDS.title1),
    title2: load(SOUNDS.title2),
    title3: load(SOUNDS.title3),
  }

  const raining = createLoop(RAIN)
  const ringing = createLoop(RING)
  const mopped = createLoop(MOPPING)
  const sparking = createLoop(SPARKS)
  const flooding = createLoop(FLOOD)
  const airy = createLoop(AIR)
  const chirping = createLoop(CRICKETS)
  const loops = [raining, ringing, mopped, sparking, flooding, airy, chirping]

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
      loops.forEach(({ pause }) => pause())
      return
    }
    const hiddenFor = performance.now() - hiddenAt
    for (const { sound, id } of paused) {
      // This goes on from where it was paused, unless that was too long ago.
      if (hiddenFor <= SOUNDS[sound].patience) howls[sound].play(id)
      else howls[sound].stop(id)
    }
    paused = []
    loops.forEach(({ goOn }) => goOn())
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
    play(sound, how = VARIED.includes(sound) ? variedBy(varied++) : {}) {
      asked.set(sound, { at: performance.now(), how })
      startWhenAllowed()
    },
    rain: raining.tell,
    ring: ringing.tell,
    mop: mopped.tell,
    spark: sparking.tell,
    flood: flooding.tell,
    air: airy.tell,
    crickets: chirping.tell,
    quiet: () => loops.forEach(({ tell }) => tell(0)),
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
      loops.forEach(({ unload }) => unload())
    },
  }
}
