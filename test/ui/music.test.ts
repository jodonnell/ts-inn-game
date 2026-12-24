// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createMusic, preloadMusic, type Music } from "@/src/ui/music"
import { speedAt, type Note, type Score } from "@/src/ui/score"
import { FakeAudio, loudnessAt } from "./fakeAudio"

describe("createMusic", () => {
  let audio: FakeAudio
  let music: Music
  let isHidden: boolean

  const open = (load = async () => ({ low: {}, high: {} }), score?: Score) =>
    createMusic({
      score,
      context: audio as unknown as AudioContext,
      load: load as unknown as Parameters<typeof createMusic>[0]["load"],
    })
  beforeEach(() => {
    vi.useFakeTimers()
    isHidden = false
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
      isHidden ? "hidden" : "visible",
    )
    audio = new FakeAudio()
    music = open()
  })
  afterEach(() => {
    music.dispose()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  /** Lets so many seconds go by, for the timers and for what is heard. */
  const pass = async (seconds: number) => {
    for (let i = 0; i < seconds * 100; i += 1) {
      audio.currentTime += 0.01
      await vi.advanceTimersByTimeAsync(10)
    }
  }
  /** How many notes begin in the next so many seconds. */
  const notesFor = async (seconds: number) => {
    const before = audio.started.length
    await pass(seconds)
    return audio.started.length - before
  }
  const setHidden = (hidden: boolean) => {
    isHidden = hidden
    document.dispatchEvent(new Event("visibilitychange"))
  }

  it("is silent until it is told how frantic it is, and while it is told that there is none", async () => {
    expect(await notesFor(1)).toBe(0)
    music.follow(null)
    expect(await notesFor(1)).toBe(0)
    music.follow(0)
    expect(await notesFor(2)).toBeGreaterThan(0)
  })

  it("puts every note in line before it is due", async () => {
    music.follow(1)
    for (let i = 0; i < 100; i += 1) {
      const before = audio.started.length
      await pass(0.03)
      for (const { when } of audio.started.slice(before))
        expect(when).toBeGreaterThan(audio.currentTime - 0.03)
    }
  })

  it("plays more notes the more frantic it is", async () => {
    music.follow(0)
    await pass(1)
    const calm = await notesFor(8)
    music.follow(1)
    await pass(8)
    expect(await notesFor(8)).toBeGreaterThan(3 * calm)
  })

  it("plays each beat at the speed that goes with it", async () => {
    // One note on every beat
    const beats = [0, 4, 8, 12].map((step) => [step, 0, 1, 0.1, 0, 0] as const)
    const metronome: Score = {
      ...{ bpm: 100, steps: 16, sounds: [["low", 0, 0.1, 0]] },
      parts: [{ name: "beat", from: -1, to: 0, notes: beats }],
      crash: [],
    }
    for (const frenzy of [0, 0.5, 1]) {
      music.dispose()
      audio = new FakeAudio()
      music = open(undefined, metronome)
      music.follow(frenzy)
      await pass(10)
      const times = audio.started.map(({ when }) => when)
      expect(times.length).toBeGreaterThan(10)
      times.slice(1).forEach((time, i) => {
        expect(time - times[i]).toBeCloseTo(60 / speedAt(frenzy))
      })
    }
  })

  describe("as it changes", () => {
    /** By where each begins in the file */
    const [TUNE, BEAT, BAND, CRASH] = [0, 1, 2, 3]
    const everyBeat = Array.from({ length: 16 }, (_, i) => 4 * i)
    const noteAt = (step: number, sound: number): Note => [
      ...([step, sound, 1, 0.1] as const),
      ...([0, 0] as const),
    ]
    /** The tune begins every four bars. The band has a part in what is frantic. */
    const small: Score = {
      ...{ bpm: 100, steps: 64 },
      sounds: [TUNE, BEAT, BAND, CRASH].map((at) => ["low", at, 0.1, 0]),
      parts: [
        { name: "tune", from: -1, to: 0, notes: [noteAt(0, TUNE)] },
        {
          ...{ name: "beat", from: -1, to: 0 },
          notes: everyBeat.map((step) => noteAt(step, BEAT)),
        },
        {
          ...{ name: "band", from: 0.04, to: 0.08 },
          notes: everyBeat.map((step) => noteAt(step, BAND)),
        },
      ],
      crash: [noteAt(0, CRASH)],
    }
    /** When it is heard, but for what was dropped before its time */
    const timesOf = (sound: number, after = 0) =>
      audio.started
        .filter(({ stopsAt, when }) => stopsAt > when)
        .filter(({ offset, when }) => offset === sound && when > after)
        .map(({ when }) => when)
    /** So far in, in the middle of a bar */
    const begin = async (frenzy: number) => {
      music.dispose()
      music = open(undefined, small)
      music.follow(frenzy)
      await pass(3.7)
      return audio.currentTime
    }

    it("brings a part in with the first beat of a bar", async () => {
      await begin(0)
      expect(timesOf(BAND)).toEqual([])
      music.follow(0.1)
      await pass(5)
      const beats = timesOf(BEAT)
      const first = beats.indexOf(timesOf(BAND)[0])
      expect(first).toBeGreaterThan(0)
      expect(first % 4).toBe(0)
      expect(timesOf(CRASH)).toEqual([])
    })

    it("comes in at once at a jump, with a crash, and all begin the tune anew", async () => {
      const now = await begin(0)
      const before = audio.started.length
      music.follow(0.6)
      await pass(6)
      const [crash, ...more] = timesOf(CRASH)
      expect(more).toEqual([])
      expect(crash - now).toBeLessThan(0.1)
      for (const sound of [TUNE, BEAT, BAND]) {
        const next = audio.started
          .slice(before)
          .find(({ offset }) => offset === sound)
        expect(next?.when).toBeCloseTo(crash)
      }
      const [one, other] = timesOf(BEAT, crash - 0.01)
      expect(other - one).toBeCloseTo(60 / speedAt(0.6))
    })

    it("lets nothing of before sound on after a jump", async () => {
      await begin(0)
      const before = [...audio.started]
      music.follow(0.6)
      await pass(1)
      const [crash] = timesOf(CRASH)
      for (const { when, stopsAt } of before)
        if (when + 0.1 > crash) expect(stopsAt).toBeLessThanOrEqual(crash)
    })

    it("slams back in after a beat of silence", async () => {
      await begin(0.6)
      music.follow(null)
      await pass(0.9)
      const now = audio.currentTime
      const before = audio.started.length
      music.follow(0.7)
      await pass(3)
      const [crash, ...more] = timesOf(CRASH)
      expect(more).toEqual([])
      expect(crash - now).toBeLessThan(0.1)
      const beat = audio.started
        .slice(before)
        .find(({ offset }) => offset === BEAT)
      expect(beat?.when).toBeCloseTo(crash)
    })

    it("begins without a crash after a longer one", async () => {
      await begin(0.6)
      music.follow(null)
      await pass(1.5)
      music.follow(1)
      await pass(3)
      expect(timesOf(CRASH)).toEqual([])
    })

    it("calms down without a crash, which takes some bars", async () => {
      const now = await begin(0.6)
      music.follow(0)
      await pass(5)
      expect(timesOf(BAND, now + 4).length).toBeGreaterThan(0)
      await pass(60)
      expect(timesOf(BAND, audio.currentTime - 5)).toEqual([])
      expect(timesOf(CRASH)).toEqual([])
    })
  })

  it("starts as frantic as it is, as in a game that is gone on with", async () => {
    music.follow(1)
    const atOnce = await notesFor(2)
    await pass(10)
    expect(atOnce).toBeGreaterThan(0.7 * (await notesFor(2)))
  })

  it("waits for its notes to load, and for the browser to let it play", async () => {
    music.dispose()
    let loaded: (notes: object) => void = () => {}
    music = open(() => new Promise((done) => (loaded = done as never)))
    music.follow(0)
    expect(await notesFor(1)).toBe(0)
    audio.state = "suspended"
    loaded({ low: {}, high: {} })
    expect(await notesFor(1)).toBe(0)
    audio.state = "running"
    expect(await notesFor(2)).toBeGreaterThan(0)
  })

  it("does without music if its notes can't be loaded", async () => {
    music.dispose()
    music = open(() => Promise.reject(new Error("offline")))
    music.follow(0)
    expect(await notesFor(1)).toBe(0)
  })

  it("stops for a game that stands still, and goes on with the next state", async () => {
    music.follow(0.5)
    await pass(3)
    music.pause()
    for (const { stopsAt } of audio.started.filter(
      ({ when }) => when > audio.currentTime,
    ))
      expect(stopsAt).toBeLessThan(audio.currentTime + 0.5)
    expect(await notesFor(2)).toBe(0)
    music.follow(0.5)
    expect(await notesFor(2)).toBeGreaterThan(0)
  })

  it("is silent in a hidden tab, and goes on once it is seen again", async () => {
    music.follow(0.5)
    await pass(1)
    setHidden(true)
    expect(await notesFor(2)).toBe(0)
    setHidden(false)
    expect(await notesFor(2)).toBeGreaterThan(0)
  })

  it("is as loud as it is set to, and does nothing when it is off", async () => {
    music.follow(0)
    await pass(2)
    const last = audio.started.at(-1)!
    const before = loudnessAt(last, audio.destination)
    music.setVolume(0.5)
    expect(loudnessAt(last, audio.destination)).toBeCloseTo(before / 2)
    music.setVolume(0)
    expect(await notesFor(2)).toBe(0)
  })

  it("ends for good", async () => {
    music.follow(0)
    await pass(1)
    music.dispose()
    expect(await notesFor(2)).toBe(0)
  })
})

describe("preloadMusic", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("loads and decodes both files of notes before any game, and only once", async () => {
    const fetched: string[] = []
    let decoded = 0
    vi.stubGlobal("fetch", async (url: string) => {
      fetched.push(url)
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }
    })
    vi.stubGlobal(
      "OfflineAudioContext",
      class {
        decodeAudioData = async () => ({ id: (decoded += 1) })
      },
    )
    const first = preloadMusic()
    expect(preloadMusic()).toBe(first)
    const notes = await first
    expect(notes.low).not.toBe(notes.high)
    expect(fetched).toHaveLength(2)
    expect(decoded).toBe(2)
  })
})
