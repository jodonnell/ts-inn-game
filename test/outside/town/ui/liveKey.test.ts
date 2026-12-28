// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { createLiveKey, notesOf } from "@/src/outside/town/ui/liveKey"
import {
  MUSICIANS,
  NOTES,
  TURNS,
  type Musician,
  type Note,
} from "@/src/outside/town/ui/musicians"
import type { Moment } from "@/src/outside/town/ui/stakes"
import { PIECES, type Piece } from "@/src/outside/town/ui/streetMusic"
import { FakeAudio, loudnessAt } from "../../../shared/ui/fakeAudio"

const POOR: Moment = {
  ...{ much: 0, isDear: false, isHunted: false, search: null, seed: 1 },
}
const RICH: Moment = { ...POOR, much: 1 }
const HUNTED: Moment = { ...POOR, isHunted: true }
const searching = (shown: number, isRare = false): Moment => ({
  ...POOR,
  search: { spot: "box", shown, isRare },
})
/** In seconds: a picture */
const PICTURE = 1 / 20

let audio: FakeAudio
let key: ReturnType<typeof createLiveKey>
let isHidden: boolean
const load = async () =>
  Object.fromEntries(
    NOTES.map((name) => [name, { name }]),
  ) as unknown as Record<Note, AudioBuffer>
/** In the middle of all that is left to chance */
const open = (piece?: Piece, musician?: Musician) =>
  createLiveKey({
    ...{ context: audio as unknown as AudioContext, load, piece, musician },
    random: () => 0.5,
  })
beforeEach(() => {
  isHidden = false
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
    isHidden ? "hidden" : "visible",
  )
  audio = new FakeAudio()
  key = open()
})
afterEach(() => {
  key.dispose()
  vi.restoreAllMocks()
})

const begin = async (moment: Moment) => {
  key.follow(moment)
  await new Promise((resolve) => setTimeout(resolve))
}
/** When each key is pressed in so many seconds, which are gone after it. */
const heardIn = (seconds: number, moment: Moment) => {
  const [from, had] = [audio.currentTime, audio.started.length]
  for (let i = 0; i < seconds / PICTURE; i += 1) {
    key.follow(moment)
    audio.currentTime += PICTURE
  }
  return audio.started.slice(had).map(({ when }) => when - from)
}
/** The longest that nothing is pressed for. */
const longest = (times: readonly number[]) =>
  Math.max(...times.slice(1).map((time, i) => time - times[i]))

it("presses a key now and then, with long silences between them", async () => {
  await begin(POOR)
  const times = heardIn(120, POOR)
  expect(times.length).toBeGreaterThan(4)
  expect(times.length).toBeLessThan(12)
  for (const [i, time] of times.slice(1).entries())
    expect(time - times[i]).toBeGreaterThan(8)
})

it("leaves less silence the more there is to lose", async () => {
  await begin(POOR)
  const poor = longest(heardIn(120, POOR))
  key.follow(null)
  await begin(RICH)
  expect(longest(heardIn(120, RICH))).toBeLessThan(poor / 2)
})

it("holds its breath while something is searched, and goes on after it", async () => {
  await begin(POOR)
  heardIn(5, POOR)
  expect(heardIn(60, searching(0))).toEqual([])
  expect(heardIn(30, POOR).length).toBeGreaterThan(0)
})

it("strikes as something rare is uncovered, once, and not for anything else", async () => {
  await begin(POOR)
  heardIn(5, POOR)
  expect(heardIn(5, searching(0))).toEqual([])
  expect(heardIn(5, searching(1))).toEqual([])
  expect(heardIn(5, searching(2, true)).length).toBeGreaterThan(0)
  expect(heardIn(5, searching(2, true))).toEqual([])
  heardIn(1, POOR)
  // It was found before.
  expect(heardIn(5, searching(2, true))).toEqual([])
})

it("sticks while one is hunted, faster and faster, and is silent for long after it", async () => {
  await begin(POOR)
  heardIn(5, POOR)
  const times = heardIn(10, HUNTED)
  expect(times[0]).toBeLessThan(0.2)
  const early = times.filter((time) => time < 4).length
  const late = times.filter((time) => time >= 6).length
  expect(late).toBeGreaterThan(early)
  // They may be out of earshot only for a moment.
  heardIn(3, POOR)
  expect(heardIn(8, POOR)).toEqual([])
  expect(heardIn(20, POOR).length).toBeGreaterThan(0)
})

it("doesn't begin the hunt anew if they are out of earshot for a moment", async () => {
  await begin(POOR)
  heardIn(8, HUNTED)
  const fast = longest(heardIn(2, HUNTED))
  heardIn(0.5, POOR)
  expect(longest(heardIn(2, HUNTED))).toBeLessThanOrEqual(fast + 0.1)
})

it("stops while the game stands still, and waits as long as before after it", async () => {
  await begin(POOR)
  const [first] = heardIn(5, POOR)
  expect(first).toBeDefined()
  key.pause()
  for (const { stopsAt } of audio.started) expect(stopsAt).toBeLessThan(10)
  audio.currentTime += 100
  expect(heardIn(3, POOR)).toEqual([])
})

it("goes by how loud the player wants music, and is silent in a hidden window", async () => {
  key.setVolume(0)
  await begin(POOR)
  heardIn(5, POOR)
  const [first] = audio.started
  expect(loudnessAt(first, audio.destination)).toBe(0)
  isHidden = true
  expect(heardIn(60, POOR)).toEqual([])
})

it("leaves more silence over a piece, and still is there at once when it matters", async () => {
  await begin(POOR)
  const alone = heardIn(200, POOR).length
  key.dispose()
  key = open("maiden")
  await begin(POOR)
  const over = heardIn(200, POOR).length
  expect(over).toBeGreaterThan(0)
  expect(over).toBeLessThan(alone / 2)
  expect(heardIn(1, HUNTED)[0]).toBeLessThan(0.2)
})

it("is in tune with the piece that it is played over", async () => {
  const pitchOver = async (piece?: Piece) => {
    key.dispose()
    key = open(piece)
    await begin(HUNTED)
    heardIn(0.5, HUNTED)
    return audio.started.at(-1)!.playbackRate.value
  }
  expect(await pitchOver()).toBe(1)
  // From B up to D, and down to G
  expect(await pitchOver("maiden")).toBeCloseTo(2 ** (3 / 12))
  expect(await pitchOver("erlking")).toBeCloseTo(2 ** (-4 / 12))
})

it("wants all hushed while one searches, and after one got away, but not in a hunt", async () => {
  await begin(POOR)
  heardIn(5, POOR)
  expect(key.isHushed()).toBe(false)
  heardIn(1, searching(0))
  expect(key.isHushed()).toBe(true)
  heardIn(1, POOR)
  expect(key.isHushed()).toBe(false)
  heardIn(3, { ...searching(0), isHunted: true })
  expect(key.isHushed()).toBe(false)
  heardIn(4, POOR)
  expect(key.isHushed()).toBe(true)
  heardIn(20, POOR)
  expect(key.isHushed()).toBe(false)
})

const ALL = Object.keys(MUSICIANS) as readonly Musician[]

it("has a file for each note of each musician", () => {
  const all = ALL.flatMap((each) => Object.values(notesOf(each)))
  expect(all.every((file) => file?.includes(".mp3"))).toBe(true)
  expect(new Set(all).size).toBe(ALL.length * NOTES.length)
})

it("has another musician on each trip, each piece once, and each musician alone once", () => {
  TURNS.forEach(({ by }, i) =>
    expect(by).not.toBe(TURNS[(i + 1) % TURNS.length].by),
  )
  const over = TURNS.flatMap(({ piece }) => piece ?? [])
  expect([...over].sort()).toEqual([...PIECES].sort())
  const alone = TURNS.filter(({ piece }) => !piece).map(({ by }) => by)
  expect([...alone].sort()).toEqual([...ALL].sort())
})

it.each(ALL)(
  "has the %s mostly silent until one is hunted",
  async (musician) => {
    key.dispose()
    key = open(undefined, musician)
    await begin(POOR)
    const times = heardIn(120, POOR)
    expect(times.length).toBeGreaterThan(2)
    expect(longest(times)).toBeGreaterThan(7)
    heardIn(20, searching(0))
    const hunted = heardIn(10, HUNTED)
    expect(hunted[0]).toBeLessThan(0.2)
  },
)

it("has the one who hums break off for as long as one is hunted, with all else", async () => {
  key.dispose()
  key = open(undefined, "mother")
  await begin(POOR)
  heardIn(4, POOR)
  const hums = [...audio.started]
  expect(hums.length).toBeGreaterThan(1)
  key.follow(HUNTED)
  for (const { stopsAt } of hums) expect(stopsAt).toBeLessThan(5)
  heardIn(1, HUNTED)
  expect(heardIn(20, HUNTED)).toEqual([])
  expect(key.isHushed()).toBe(true)
})
