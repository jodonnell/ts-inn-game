import { describe, expect, it } from "vitest"
import { PLAYERS } from "@/src/shared/session/seat"
import { LYLE } from "@/src/sim/hiring"
import { SALLY } from "@/src/sim/housework"
import { openingOf } from "@/src/sim/opening"
import { innWorld } from "@/src/sim/rooms"
import {
  BABBLE,
  BLIP_EVERY,
  blipHeard,
  blipsOf,
  pitchOf,
  SYLLABLES,
} from "@/src/ui/voice"
import { createWords } from "@/src/ui/words"

const guests = Array.from({ length: 200 }, (_, i) => `guest-${i}`)
const pitchesOf = (kind: "guest" | "player", ids: readonly string[]) =>
  ids.map((id) => pitchOf({ kind, id }))

describe("each person's pitch", () => {
  it("is the same each time, from their id", () => {
    const [first] = openingOf(innWorld, 1).guests
    expect(pitchOf({ kind: "guest", id: first.id })).toBe(
      pitchOf({ kind: "guest", id: first.id }),
    )
  })

  it("spreads guests over a range, around their own voice", () => {
    const pitches = pitchesOf("guest", guests)
    const [low, high] = [Math.min(...pitches), Math.max(...pitches)]
    expect(high / low).toBeGreaterThan(1.3)
    expect(low).toBeGreaterThan(0.5)
    expect(high).toBeLessThan(2)
    // Not bunched: each fifth of the range has some.
    for (let fifth = 0; fifth < 5; fifth += 1) {
      const from = low + ((high - low) * fifth) / 5
      const to = low + ((high - low) * (fifth + 1)) / 5
      expect(pitches.some((each) => each >= from && each <= to)).toBe(true)
    }
  })

  it("gives players a part of it of their own, and each player their own", () => {
    const ids = [...Object.values(PLAYERS), ...guests]
    const players = pitchesOf("player", ids)
    const all = pitchesOf("guest", guests)
    const [low, high] = [Math.min(...players), Math.max(...players)]
    expect(all.every((each) => each < low || each > high)).toBe(true)
    const [one, two] = pitchesOf("player", Object.values(PLAYERS))
    expect(Math.max(one, two) / Math.min(one, two)).toBeGreaterThan(1.05)
  })
})

it("gives Sally a voice lower than anyone's, from all that smoking", () => {
  const others = [
    ...pitchesOf("player", Object.values(PLAYERS)),
    ...pitchesOf("guest", guests),
  ]
  const hers = pitchOf({ kind: "maid", id: SALLY })
  expect(hers).toBeGreaterThan(0.5)
  expect(hers).toBeLessThan(Math.min(...others))
})

it("gives Lyle a voice of his own, between hers and those of players", () => {
  const his = pitchOf({ kind: "handyman", id: LYLE })
  expect(his).toBeGreaterThan(pitchOf({ kind: "maid", id: SALLY }))
  expect(his).toBeLessThan(
    Math.min(...pitchesOf("player", Object.values(PLAYERS))),
  )
})

it("gives the one who has reserved a room a voice among those of guests", () => {
  const theirs = pitchOf({ kind: "visitor", id: "visitor" })
  expect(theirs).toBeGreaterThan(
    Math.max(...pitchesOf("player", Object.values(PLAYERS))),
  )
})

describe("the blips of a sentence", () => {
  const letters = "abcdefghijklmnopqrstuvwxyz"

  it("comes every few letters, from the first", () => {
    const blips = blipsOf(letters)
    expect(blips[0].at).toBe(0)
    const gaps = blips.slice(1).map(({ at }, i) => at - blips[i].at)
    expect(BLIP_EVERY).toBeGreaterThan(1)
    expect(new Set(gaps)).toEqual(new Set([BLIP_EVERY]))
  })

  it("has none for spaces, which don't count", () => {
    const spaced = "ab cd ef gh ij kl mn"
    const blips = blipsOf(spaced)
    expect(blips.some(({ at }) => spaced[at] === " ")).toBe(false)
    expect(blips).toHaveLength(blipsOf(spaced.replaceAll(" ", "")).length)
  })

  it.each([".", ",", "?"])("rests a little after a %s", (stop) => {
    const word = letters.slice(0, 2 * BLIP_EVERY)
    const gapAt = (sentence: string) => {
      const blips = blipsOf(sentence)
      const after = blips.findIndex(({ at }) => at > word.length)
      return blips[after].at - blips[after - 1].at
    }
    expect(gapAt(`${word}${stop} ${word}`)).toBeGreaterThan(
      gapAt(`${word}  ${word}`),
    )
  })

  it("picks its syllables from the letters, the same each time", () => {
    const words = createWords("en")
    const about = { bill: 0, wrong: null, room: "3" }
    const [first, second] = words.sentences("needsRoom", about)
    const syllables = (sentence: string) =>
      blipsOf(sentence).map(({ syllable }) => syllable)
    expect(syllables(first)).toEqual(syllables(first))
    expect(syllables(first)).not.toEqual(syllables(second))
    expect(new Set(syllables(first)).size).toBeGreaterThan(1)
    for (const each of [...syllables(first), ...syllables(second)]) {
      expect(each).toBeGreaterThanOrEqual(0)
      expect(each).toBeLessThan(SYLLABLES.count)
    }
  })

  it("never says the same syllable twice in a row", () => {
    const words = createWords("en")
    const about = { bill: 0, wrong: null, room: "3" }
    for (const sentence of words.sentences("needsRoom", about)) {
      const syllables = blipsOf(sentence).map(({ syllable }) => syllable)
      syllables
        .slice(1)
        .forEach((each, i) => expect(each).not.toBe(syllables[i]))
    }
  })

  it("counts letters of every language", () => {
    expect(blipsOf("¿Habitación?")).toEqual(
      blipsOf("¿Habitacion?").map((blip) => ({
        ...blip,
        syllable: expect.any(Number),
      })),
    )
  })
})

describe("the blip heard as a sentence types out", () => {
  const sentence = "I'm soaked through, and haven't slept all night."
  const blips = blipsOf(sentence)

  it("is that of a letter that has just shown", () => {
    expect(blipHeard(sentence, 0, 1)).toEqual(blips[0])
    expect(blipHeard(sentence, 1, 2)).toBeNull()
    const { at } = blips[1]
    expect(blipHeard(sentence, at, at + 1)).toEqual(blips[1])
  })

  it("is only the latest of a few that showed at once", () => {
    const { at } = blips[2]
    expect(blipHeard(sentence, 0, at + 1)).toEqual(blips[2])
  })

  it("is none for what showed a while ago, as when the tab was hidden", () => {
    // Characters go on being typed past the end, for this: only it can tell
    // a sentence just typed out from one typed out a while ago.
    expect(blipHeard(sentence, 0, sentence.length + BLIP_EVERY)).toBeNull()
    const { at } = blips[2]
    expect(blipHeard(sentence, 0, at + 1 + BLIP_EVERY)).toBeNull()
  })

  it("is only the first few, a short babble, when the words show whole", () => {
    const heard = Array.from({ length: sentence.length }, (_, shown) =>
      blipHeard(sentence, shown, shown + 1, true),
    ).filter((each) => each !== null)
    expect(BABBLE).toBeGreaterThan(1)
    expect(heard).toEqual(blips.slice(0, BABBLE))
  })
})
