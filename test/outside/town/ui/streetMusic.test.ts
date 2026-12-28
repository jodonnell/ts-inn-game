// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { STEMS, type Moment, type Stem } from "@/src/outside/town/ui/stakes"
import {
  createStreetMusic,
  filesOf,
  PIECES,
  type Piece,
  type StreetMusic,
} from "@/src/outside/town/ui/streetMusic"
import { FakeAudio, loudnessAt } from "../../../shared/ui/fakeAudio"

const NOTHING: Moment = {
  ...{ much: 0, isDear: false, isHunted: false, search: null, seed: 1 },
}
const ALL: Moment = { ...NOTHING, much: 1, isDear: true }

let audio: FakeAudio
let music: StreetMusic
let isHidden: boolean
let loaded: Piece[]
const load = async (piece: Piece) => {
  loaded.push(piece)
  return Object.fromEntries(
    STEMS.map((name) => [name, { name }]),
  ) as unknown as Record<Stem, AudioBuffer>
}
const open = (how = load) =>
  createStreetMusic({
    context: audio as unknown as AudioContext,
    ...{ load: how, piece: PIECES[0] },
  })

beforeEach(() => {
  isHidden = false
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
    isHidden ? "hidden" : "visible",
  )
  audio = new FakeAudio()
  loaded = []
  music = open()
})
afterEach(() => {
  music.dispose()
  vi.restoreAllMocks()
})

/** Lets it load, if it has to. */
const follow = async (moment: Moment | null) => {
  music.follow(moment)
  await new Promise((resolve) => setTimeout(resolve))
  music.follow(moment)
}
const going = () =>
  audio.started.filter(({ stopsAt }) => stopsAt > audio.currentTime + 2)
const loudOf = (stem: Stem) => {
  const source = going().find(
    ({ buffer }) => (buffer as { name: string }).name === stem,
  )
  return source ? loudnessAt(source, audio.destination) : 0
}
const all = () => STEMS.map(loudOf)

it("has a file for each stem of each piece", () => {
  expect(PIECES.length).toBeGreaterThan(1)
  const all = PIECES.flatMap((piece) =>
    STEMS.map((stem) => filesOf(piece)[stem]),
  )
  expect(all.every((file) => file?.includes(".mp3"))).toBe(true)
  expect(new Set(all).size).toBe(PIECES.length * STEMS.length)
})

it("loads nothing until somebody is out there, and then once", async () => {
  expect(loaded).toEqual([])
  await follow(NOTHING)
  await follow(ALL)
  expect(loaded).toEqual([PIECES[0]])
})

it("has all stems go round in step from the first, however few are heard", async () => {
  await follow(NOTHING)
  expect(going()).toHaveLength(STEMS.length)
  const [first, ...others] = going() as unknown as AudioBufferSourceNode[]
  expect(first.loop).toBe(true)
  expect(first.loopEnd).toBeGreaterThan(first.loopStart)
  for (const { loop, loopStart, loopEnd } of others)
    expect({ loop, loopStart, loopEnd }).toEqual({
      ...{ loop: true, loopStart: first.loopStart, loopEnd: first.loopEnd },
    })
  expect(new Set(going().map(({ when }) => when)).size).toBe(1)
  expect(new Set(going().map(({ offset }) => offset)).size).toBe(1)
  expect(loudOf("dread")).toBeGreaterThan(0)
  expect(loudOf("chase")).toBe(0)
})

it("gets louder and quieter with what is at stake, without starting anew", async () => {
  await follow(NOTHING)
  const before = all()
  await follow(ALL)
  expect(loudOf("chase")).toBeGreaterThan(0)
  expect(loudOf("lure")).toBeGreaterThan(0)
  await follow(NOTHING)
  expect(all()).toEqual(before)
  expect(audio.started).toHaveLength(STEMS.length)
})

it("creeps up on one, rather than being there at once", async () => {
  await follow(NOTHING)
  await follow(ALL)
  const swells = going().flatMap(({ outputs }) =>
    outputs.flatMap(({ gain }) => gain.told),
  )
  expect(swells.length).toBeGreaterThan(0)
  for (const { slowness } of swells) {
    const shareAfter = (seconds: number) => 1 - Math.exp(-seconds / slowness)
    expect(shareAfter(2)).toBeLessThan(0.5)
    expect(shareAfter(15)).toBeGreaterThan(0.9)
  }
})

it("sinks while it is hushed, but not away, and comes back", async () => {
  await follow(ALL)
  const usual = loudOf("break")
  music.follow(ALL, true)
  expect(loudOf("break")).toBeLessThan(usual / 2)
  expect(loudOf("break")).toBeGreaterThan(0)
  music.follow(ALL)
  expect(loudOf("break")).toBeCloseTo(usual)
})

it("goes by how loud the player wants music, also before it plays", async () => {
  await follow(NOTHING)
  const usual = loudOf("dread")
  music.setVolume(0.5)
  expect(loudOf("dread")).toBeCloseTo(usual / 2)
  music.dispose()
  audio = new FakeAudio()
  music = open()
  music.setVolume(0)
  await follow(NOTHING)
  expect(loudOf("dread")).toBe(0)
})

it("stops while the game stands still, and goes on from there", async () => {
  await follow(NOTHING)
  const [{ offset }] = going()
  audio.currentTime += 10
  music.pause()
  expect(going()).toEqual([])
  audio.currentTime += 100
  await follow(NOTHING)
  expect(going()).toHaveLength(STEMS.length)
  expect(going()[0].offset - offset).toBeCloseTo(10, 0)
})

it("begins anew on the next trip", async () => {
  await follow(NOTHING)
  const [{ offset }] = going()
  audio.currentTime += 10
  await follow(null)
  expect(going()).toEqual([])
  await follow(NOTHING)
  expect(going()[0].offset).toBe(offset)
})

it("is silent in a hidden window", async () => {
  await follow(NOTHING)
  isHidden = true
  document.dispatchEvent(new Event("visibilitychange"))
  expect(going()).toEqual([])
  await follow(NOTHING)
  expect(going()).toEqual([])
})

it("doesn't begin for somebody who is home again by the time it has loaded", async () => {
  music.follow(NOTHING)
  music.follow(null)
  await new Promise((resolve) => setTimeout(resolve))
  expect(going()).toEqual([])
})

it("does without if it can't be loaded, and tries again on the next trip", async () => {
  let tries = 0
  music = open(async () => {
    tries += 1
    throw new Error("No music")
  })
  await follow(NOTHING)
  await follow(NOTHING)
  expect(tries).toBe(1)
  await follow(null)
  await follow(NOTHING)
  expect(tries).toBe(2)
  expect(going()).toEqual([])
})
