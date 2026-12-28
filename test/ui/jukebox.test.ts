// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RECORDS, type RecordName } from "@/src/session/records"
import { createJukebox, type Jukebox } from "@/src/ui/jukebox"
import { FakeAudio, loudnessAt, type FakeSource } from "../shared/ui/fakeAudio"

describe("createJukebox", () => {
  let audio: FakeAudio
  let jukebox: Jukebox
  let isHidden: boolean
  let loaded: RecordName[]
  const load = async (name: RecordName) => {
    loaded.push(name)
    return { name, duration: RECORDS[name] } as unknown as AudioBuffer
  }
  const open = (how: (name: RecordName) => Promise<AudioBuffer> = load) =>
    createJukebox({ context: audio as unknown as AudioContext, load: how })
  beforeEach(() => {
    vi.useFakeTimers()
    isHidden = false
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
      isHidden ? "hidden" : "visible",
    )
    audio = new FakeAudio()
    loaded = []
    jukebox = open()
  })
  afterEach(() => {
    jukebox.dispose()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  /** Lets the game go by, a state at a time, from so far in a piece. */
  const run = async (
    since: number,
    seconds: number,
    name: RecordName = "cellar",
  ) => {
    for (let i = 0; i < seconds * 20; i += 1) {
      jukebox.follow({ name, since: since + i / 20 })
      audio.currentTime += 0.05
      await vi.advanceTimersByTimeAsync(50)
    }
  }
  const nameOf = ({ buffer }: FakeSource) => (buffer as { name: string }).name
  const going = () =>
    audio.started.filter(({ stopsAt }) => stopsAt > audio.currentTime + 2)
  /** How far a piece is by now, by when it was started and from where. */
  const placeOf = ({ when, offset }: FakeSource) =>
    audio.currentTime - when + offset

  it("loads nothing before there is a piece, and then only that one", async () => {
    jukebox.follow(null)
    expect(loaded).toEqual([])
    await run(-10, 5)
    expect(loaded).toEqual(["cellar"])
  })

  it("has a piece in line before it is due, and begins it in time", async () => {
    await run(-10, 5)
    expect(audio.started.map(nameOf)).toEqual(["cellar"])
    const [{ when, offset }] = audio.started
    expect(offset).toBe(0)
    expect(when).toBeCloseTo(audio.currentTime + 5)
    await run(-5, 10)
    expect(audio.started).toHaveLength(1)
  })

  it("is in the right place in a game that is loaded in the middle of it", async () => {
    await run(60, 1)
    expect(going()).toHaveLength(1)
    expect(placeOf(going()[0])).toBeCloseTo(61)
  })

  it("fades out as there is no piece any more, and changes to another", async () => {
    await run(60, 1)
    jukebox.follow(null)
    expect(going()).toEqual([])
    expect(loudnessAt(audio.started[0], audio.destination)).toBe(0)
    await run(20, 1, "corridor")
    expect(going().map(nameOf)).toEqual(["corridor"])
  })

  it("isn't put right for a state that is late once", async () => {
    await run(60, 1)
    jukebox.follow({ name: "cellar", since: 57 })
    await run(61, 1)
    expect(audio.started).toHaveLength(1)
  })

  it("goes on where the game is after that was held up", async () => {
    await run(60, 1)
    audio.currentTime += 5
    await run(61, 1)
    expect(going()).toHaveLength(1)
    expect(placeOf(going()[0])).toBeCloseTo(62)
  })

  it("stops for a game that stands still, and goes on after it", async () => {
    await run(60, 1)
    jukebox.pause()
    expect(going()).toEqual([])
    audio.currentTime += 30
    await run(61, 1)
    expect(placeOf(going()[0])).toBeCloseTo(62)
    expect(loaded).toHaveLength(1)
  })

  it("is hushed at once, and goes on after it without loading it again", async () => {
    await run(60, 1)
    jukebox.follow({ name: "cellar", since: 61, isHushed: true })
    audio.currentTime += 0.2
    expect(loudnessAt(audio.started[0], audio.destination)).toBe(0)
    await run(61.2, 1)
    expect(going()).toHaveLength(1)
    expect(placeOf(going()[0])).toBeCloseTo(62.2)
    expect(loaded).toHaveLength(1)
  })

  it("is silent in a hidden tab", async () => {
    await run(60, 1)
    isHidden = true
    document.dispatchEvent(new Event("visibilitychange"))
    await run(61, 1)
    expect(going()).toEqual([])
    isHidden = false
    await run(62, 1)
    expect(going()).toHaveLength(1)
  })

  it("waits for the browser to let it play", async () => {
    audio.state = "suspended"
    await run(10, 1)
    expect(audio.started).toEqual([])
    audio.state = "running"
    await run(11, 1)
    expect(going()).toHaveLength(1)
  })

  it("does without a piece that can't be loaded, and asks for it only once", async () => {
    const fails = vi.fn(() => Promise.reject(new Error("offline")))
    jukebox = open(fails)
    await run(10, 1)
    expect(audio.started).toEqual([])
    expect(fails).toHaveBeenCalledTimes(1)
  })

  it("is as loud as it is set to, before it begins too", async () => {
    const loudness = async (share: number) => {
      jukebox.setVolume(share)
      await run(20, 1)
      return loudnessAt(going()[0], audio.destination)
    }
    const full = await loudness(1)
    expect(full).toBeGreaterThan(0)
    expect(await loudness(0.4)).toBeCloseTo(0.4 * full)
    expect(await loudness(0)).toBe(0)
  })

  it("ends for good", async () => {
    await run(10, 1)
    jukebox.dispose()
    expect(going()).toEqual([])
  })
})
