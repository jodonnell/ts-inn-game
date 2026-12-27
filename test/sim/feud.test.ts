import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { QUARRELS, stepFeud } from "@/src/sim/feud"
import { innWorld as world } from "@/src/sim/rooms"
import { isSaidBy, lineSteps } from "@/src/sim/speech"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { suiteOf, middleOf, roomAt, type Place } from "@/src/sim/world"
import { createWords } from "@/src/ui/words"
import { LOCALES } from "@/src/shared/ui/locale"
import {
  isLyleHere,
  LYLES_DAY,
  lyleIn,
  morning,
  playDay,
  RELIABLE,
} from "./lylesDay"
import { withMess } from "./sallysDay"

/** A day on which Sally has rooms to make up and floors to mop, while he is there. */
const dayOfBoth = (seed: number) => {
  const start = withMess(morning({}, seed), ["room-1"])
  const mud = Object.entries(world.rooms)
    .filter(([room]) => suiteOf(world, room) === undefined)
    .flatMap(([room, { floors }]) =>
      room === "street"
        ? []
        : [0.3, 0.5, 0.7].map((share, i) => ({
            ...{ ...CONFIG.mudPatch, id: `mud-${room}-${i}`, work: 0 },
            x: Math.round(floors[0].x + share * floors[0].width),
            y: Math.round(floors[0].y + floors[0].height / 2),
          })),
    )
  return playDay({
    ...{ ...start, mud },
    extras: { ...start.extras, fullDays: [LYLES_DAY] },
  })
}
const days = [1, 2].map(dayOfBoth)
const together = days
  .flat()
  .filter((state) => isLyleHere(state) && state.maid.here)

describe("Lyle and Sally at work", () => {
  const sallysRoom = ({ maid }: GameState) => roomAt(world, maid.here!.place)
  const lylesRoom = (state: GameState) => roomAt(world, lyleIn(state).place)

  /** Not while he stands there to quarrel with her, and leaves what he was at as it is. */
  const goesOn = (state: GameState, i: number, states: readonly GameState[]) =>
    lyleIn(state).busy !== undefined &&
    lyleIn(state).busy?.steps !== states[i - 1]?.handyman?.here?.busy?.steps

  it("are never at it in the same room, nor is he in one that she makes up", () => {
    expect(together.length).toBeGreaterThan(1000)
    const atWork = together.filter(goesOn)
    expect(atWork.length).toBeGreaterThan(200)
    for (const state of atWork) {
      const { busy, room } = state.maid.here!
      if (busy) expect(lylesRoom(state)).not.toBe(sallysRoom(state))
      if (room) expect(suiteOf(world, lylesRoom(state))).not.toBe(room)
    }
  })

  it("both get on with theirs", () => {
    for (const states of days) {
      const last = states.at(-1)!
      expect(last.mud.length).toBeLessThan(states[0].mud.length)
      expect(Object.keys(last.boards).length).toBeGreaterThan(20)
      expect(isLyleHere(last)).toBe(false)
    }
  })

  it("have states that others take", () => {
    for (const state of together.filter((_, i) => i % 5 === 0))
      expect(stateOf(state, world)).toBe(state)
  })
})

describe("Lyle and Sally as they meet", () => {
  const { meetsWithin, wordsApart } = CONFIG.handyman
  const hallway = world.rooms.hallway
  const middle = middleOf(hallway.floors[0])
  const far = {
    ...middle,
    x: middle.x + (meetsWithin + 1) * CONFIG.unitsPerTile,
  }
  const near = { ...middle, x: far.x - 2 * CONFIG.unitsPerTile }
  const [some] = together
  /** The two in the hallway, him where he says, with these random numbers of his. */
  const inHall = (place: Place, random = 1): GameState => ({
    ...some,
    maid: { ...some.maid, here: { place: middle } },
    // They have had a longer one today: see stories/quarrels.ts.
    stories: { beats: [], quarrels: { told: [], on: LYLES_DAY } },
    handyman: { ...some.handyman!, random, here: { place } },
  })
  /** The step in which they come near each other. */
  const meet = (random: number, before = inHall(far, random)): GameState => ({
    ...before,
    ...stepFeud(world, before, inHall(near, random), CONFIG),
  })
  const saidBy = ({ maid, handyman }: GameState) =>
    [maid.here?.says, handyman?.here?.says] as const
  const met = Array.from({ length: 60 }, (_, i) => meet(1000 * i))
  const words = met.filter((state) => saidBy(state)[0])

  it("have words, but not every time, nor always the same", () => {
    const share = (100 * words.length) / met.length
    expect(share).toBeGreaterThan(20)
    expect(share).toBeLessThan(95)
    const lines = words.map((state) => saidBy(state)[0]!.line)
    expect(new Set(lines).size).toBe(QUARRELS.length)
  })

  it("speak one after the other: a line of hers and one of his", () => {
    for (const state of words) {
      const [hers, his] = saidBy(state)
      const quarrel = QUARRELS.find(({ sally }) => sally === hers!.line)!
      expect(his!.line).toBe(quarrel.lyle)
      const [first, second] =
        quarrel.begins === "sally" ? [hers!, his!] : [his!, hers!]
      expect(first.since).toBe(state.step)
      expect(isSaidBy(first, second.since, CONFIG)).toBe(true)
      expect(second.since - first.since).toBeLessThan(
        lineSteps(first.line, CONFIG) + CONFIG.stepsPerSecond,
      )
      expect(stateOf(state, world)).toBe(state)
    }
  })

  it("are done in a few seconds, stand still for it, and then go on", () => {
    let state = words[0]
    const { step } = state
    const quarrels = () =>
      saidBy(state).some((says) => !isSaidBy(says!, state.step, CONFIG))
    const [hers, his] = saidBy(state)
    while (quarrels()) {
      if (!isSaidBy(his!, state.step, CONFIG))
        expect(lyleIn(state).place).toEqual(near)
      if (!isSaidBy(hers!, state.step, CONFIG))
        expect(state.maid.here!.place).toEqual(middle)
      expect(stateOf(state, world)).toBe(state)
      state = tick(world, state, {}, RELIABLE)
    }
    expect(state.step - step).toBeLessThan(12 * CONFIG.stepsPerSecond)
    for (let i = 0; i < 40; i += 1) state = tick(world, state, {}, RELIABLE)
    expect(lyleIn(state).place).not.toEqual(near)
    expect(state.maid.here!.place).not.toEqual(middle)
  })

  it("have none if they were near already, are apart, or in other rooms", () => {
    for (let random = 0; random < 60_000; random += 1000) {
      expect(saidBy(meet(random, inHall(near, random)))).toEqual([
        undefined,
        undefined,
      ])
      const before = inHall({ ...far, x: far.x + 10 }, random)
      const apart = stepFeud(world, before, inHall(far, random), CONFIG)
      expect(saidBy({ ...before, ...apart })).toEqual([undefined, undefined])
    }
  })

  it("don't begin again before some time has passed, nor while she speaks to others", () => {
    const index = met.indexOf(words[0])
    const random = 1000 * index
    const withSays = (says: LineId, by: "maid" | "handyman", ago: number) => {
      const now = inHall(near, random)
      const said = { line: says, since: now.step - ago }
      const after: GameState = {
        ...now,
        ...(by === "maid"
          ? { maid: { ...now.maid, here: { ...now.maid.here!, says: said } } }
          : {
              handyman: {
                ...now.handyman!,
                here: { ...now.handyman!.here!, says: said },
              },
            }),
      }
      const next = { ...after, ...stepFeud(world, inHall(far), after, CONFIG) }
      return saidBy(next).some((each) => each && each.line !== says)
    }
    const { lyle } = QUARRELS[0]
    expect(withSays(lyle, "handyman", wordsApart - 1)).toBe(false)
    expect(withSays(lyle, "handyman", wordsApart + 1)).toBe(true)
    expect(withSays("ohMyBack", "maid", 1)).toBe(false)
    expect(withSays("ohMyBack", "maid", 1000)).toBe(true)
  })

  it("do so now and then on a day of both", () => {
    const times = days.map(
      (states) =>
        new Set(
          states.flatMap(({ handyman }) => handyman?.here?.says?.since ?? []),
        ).size,
    )
    const all = times.reduce((sum, each) => sum + each, 0)
    expect(all).toBeGreaterThan(0)
    expect(Math.max(...times)).toBeLessThan(12)
  })
})

describe.each(LOCALES)("what they say to each other, in %s", (locale) => {
  const words = createWords(locale)
  const about = { bill: 0, wrong: null, room: "" }
  const text = (line: LineId) => words.line(line, about)

  it("has her call everybody hon but him", () => {
    const hon = { en: /\bhon\b/i, es: /\bcielo\b/i }[locale]
    expect(text("isOnHerBreak")).toMatch(hon)
    for (const { sally, lyle } of QUARRELS)
      for (const line of [sally, lyle]) expect(text(line)).not.toMatch(hon)
  })
})
