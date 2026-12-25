// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { leavingOf, type Leaving } from "@/src/sim/morningAfter"
import { innWorld } from "@/src/sim/rooms"
import { LENGTHS, piecesFor } from "@/src/render/morningScore"
import { createMorningMood, type MorningMood } from "@/src/ui/morningMood"
import { FakeAudio, loudnessAt, type FakeSource } from "./fakeAudio"

/** The morning in the real inn, as players get up. */
const GETS_UP = leavingOf(
  innWorld,
  {
    ...{ playFrom: 0, visit: { served: 1 }, players: [], guests: [] },
    step:
      CONFIG.stepsPerDay +
      stepsIn(CONFIG.bedtime.wakeAt - CONFIG.startMinute, CONFIG),
  },
  CONFIG,
)!
const whole = Object.values(LENGTHS).reduce((sum, each) => sum + each)

describe("piecesFor", () => {
  const namesFor = (left: number) => piecesFor(left).map(({ name }) => name)

  it("plays all of it once in the real inn, after a few seconds of quiet", () => {
    const pieces = piecesFor(GETS_UP.left)
    expect(pieces[0].name).toBe("asleep")
    expect(pieces.map(({ name }) => name)).toContain("groove")
    const quiet = GETS_UP.left - pieces[0].before
    expect(quiet).toBeGreaterThan(0)
    expect(quiet).toBeLessThan(LENGTHS.groove)
  })

  it("joins them without a gap, and ends as the door shuts", () => {
    for (const long of [whole, whole + 3, 2 * whole, GETS_UP.left]) {
      const pieces = piecesFor(long)
      pieces.forEach(({ name, before }, i) => {
        const next = pieces[i + 1]?.before ?? 0
        expect(before - next).toBeCloseTo(LENGTHS[name])
      })
    }
  })

  it("has the groove go on for as long as they sleep", () => {
    expect(namesFor(whole + 2 * LENGTHS.groove + 1)).toEqual([
      ...["asleep", "groove", "groove", "groove", "awake"],
    ])
    expect(namesFor(whole - 1)).toEqual(["asleep", "awake"])
  })
})

describe("createMorningMood", () => {
  let audio: FakeAudio
  let mood: MorningMood
  let isHidden: boolean
  const RECORDED = Object.fromEntries(
    Object.entries(LENGTHS).map(([name, length]) => [
      name,
      // What still rings is in it too.
      { name, duration: length + 2 },
    ]),
  )
  const open = (load: () => Promise<object> = async () => RECORDED) =>
    createMorningMood({
      context: audio as unknown as AudioContext,
      load: load as Parameters<typeof createMorningMood>[0]["load"],
    })
  beforeEach(async () => {
    vi.useFakeTimers()
    isHidden = false
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
      isHidden ? "hidden" : "visible",
    )
    audio = new FakeAudio()
    mood = open()
    await vi.advanceTimersByTimeAsync(1)
  })
  afterEach(() => {
    mood.dispose()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const nameOf = ({ buffer }: FakeSource) => (buffer as { name: string }).name
  const isGoing = ({ stopsAt }: FakeSource) => stopsAt > audio.currentTime + 1
  const going = () => audio.started.filter(isGoing)
  /** So many seconds after they got up. */
  const at = (since: number): Leaving => ({
    since,
    left: GETS_UP.left - since,
  })
  /** As the game goes on: it is only known where it is once two states agree on it. */
  const tell = (since: number) => {
    mood.follow(at(since))
    mood.follow(at(since))
  }
  /** Lets the game go by, a state at a time, from so far in the morning. */
  const run = async (from: number, seconds: number, every = 0.05) => {
    for (let gone = 0; gone < seconds; gone += every) {
      mood.follow(at(from + gone))
      audio.currentTime += every
      await vi.advanceTimersByTimeAsync(1000 * every)
    }
  }
  /** When its last beat comes, by what is in line. */
  const endOf = (source: FakeSource) =>
    source.when - source.offset + LENGTHS.awake
  const last = () => going().find((each) => nameOf(each) === "awake")!

  it("is silent while it is told of no such morning", () => {
    mood.follow(null)
    expect(audio.started).toEqual([])
    expect(mood.isHeardWithin(60)).toBe(false)
  })

  it("plays every piece once, and the last ends as the front door shuts", async () => {
    const door = audio.currentTime + GETS_UP.left
    await run(0, GETS_UP.left)
    expect(audio.started.map(nameOf)).toEqual(
      piecesFor(GETS_UP.left).map(({ name }) => name),
    )
    expect(audio.started.every(({ offset }) => offset === 0)).toBe(true)
    expect(endOf(audio.started.at(-1)!)).toBeCloseTo(door)
  })

  it("is in the right place in a game that is loaded, or that a friend joins", () => {
    const left = LENGTHS.awake / 2
    tell(GETS_UP.left - left)
    // What still rings of the one before is over by then.
    expect(going().map(nameOf)).toEqual(["awake"])
    expect(last().when).toBeGreaterThan(audio.currentTime)
    expect(endOf(last())).toBeCloseTo(audio.currentTime + left)
  })

  it("lets what rings of a piece sound on over the next", () => {
    tell(GETS_UP.left - LENGTHS.awake + 1)
    expect(going().map(nameOf)).toEqual(["groove", "awake"])
  })

  it("is cut off as it is told that the door has shut", async () => {
    await run(GETS_UP.left - 5, 5)
    mood.follow(null)
    for (const { stopsAt } of audio.started)
      expect(stopsAt).toBeLessThan(audio.currentTime + 0.1)
  })

  it("isn't put right for a state that is late once", async () => {
    await run(10, 2)
    const count = audio.started.length
    mood.follow(at(11.6))
    await run(12, 2)
    expect(audio.started).toHaveLength(count)
  })

  it("begins only once the game goes on, which may be a while after its first state", async () => {
    mood.follow(at(20))
    audio.currentTime += 0.4
    await run(20, 2)
    expect(going()).toHaveLength(audio.started.length)
    expect(endOf(last())).toBeCloseTo(audio.currentTime + at(22).left)
  })

  it("goes on from the right place after the game was held up", async () => {
    await run(10, 2)
    audio.currentTime += 4
    await run(12, 2)
    const left = GETS_UP.left - 14
    expect(endOf(last())).toBeCloseTo(audio.currentTime + left)
    expect(going()).toHaveLength(piecesFor(GETS_UP.left).length)
  })

  it("stops for a game that stands still, and goes on where the game is", async () => {
    await run(10, 2)
    mood.pause()
    expect(going()).toEqual([])
    audio.currentTime += 30
    expect(mood.isHeardWithin(1)).toBe(false)
    tell(12)
    expect(endOf(last())).toBeCloseTo(audio.currentTime + at(12).left)
  })

  it("is silent in a hidden tab, and goes on once it is seen again", async () => {
    await run(10, 2)
    isHidden = true
    document.dispatchEvent(new Event("visibilitychange"))
    expect(going()).toEqual([])
    tell(12)
    expect(going()).toEqual([])
    isHidden = false
    tell(13)
    expect(going().length).toBeGreaterThan(0)
  })

  it("waits for its pieces to load, and for the browser to let it play", async () => {
    let loaded: (pieces: object) => void = () => {}
    mood = open(() => new Promise((done) => (loaded = done)))
    await run(10, 1)
    expect(audio.started).toEqual([])
    audio.state = "suspended"
    loaded(RECORDED)
    await run(11, 1)
    expect(audio.started).toEqual([])
    audio.state = "running"
    await run(12, 1)
    expect(going().length).toBeGreaterThan(0)
  })

  it("does without if they can't be loaded", async () => {
    mood = open(() => Promise.reject(new Error("offline")))
    await run(10, 1)
    expect(audio.started).toEqual([])
    expect(mood.isHeardWithin(1)).toBe(false)
  })

  it("is as loud as it is set to, before it begins too", () => {
    const loudness = (share: number) => {
      mood.setVolume(share)
      tell(20)
      return loudnessAt(going()[0], audio.destination)
    }
    expect(loudness(0.4)).toBeCloseTo(0.4 * loudness(1))
    expect(loudness(0)).toBe(0)
  })

  it("tells whether it is heard, or about to be", () => {
    const quiet = GETS_UP.left - piecesFor(GETS_UP.left)[0].before
    tell(0)
    expect(mood.isHeardWithin(quiet / 2)).toBe(false)
    expect(mood.isHeardWithin(quiet + 1)).toBe(true)
    mood.follow(null)
    tell(quiet + 1)
    expect(mood.isHeardWithin(0.1)).toBe(true)
    mood.setVolume(0)
    expect(mood.isHeardWithin(0.1)).toBe(false)
  })

  it("ends for good", async () => {
    await run(10, 1)
    mood.dispose()
    expect(going()).toEqual([])
  })
})
