import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type NamedId } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { DeedId } from "@/src/sim/stories/memory"
import { asSeen } from "@/src/sim/uproar"
import { roomAt } from "@/src/sim/world"
import { at, DAY } from "../saturday"
import {
  answered,
  beatIn,
  begun,
  castIn,
  namedIn,
  playedUntil,
  settledIn,
  standingAt,
  talkedTo,
} from "./playing"

const { helen, bianca } = CONFIG.stories.affair
const HIS = "room-5"
const ALL = Object.keys(world.guestRooms)

type Said = Extract<DeedId, "lied" | "hinted" | "told">
const pastOf = (said: Said) =>
  [
    ["affair-1", "paid", "earringKept"],
    ["affair-2", said],
  ] as const
/** Mr. Jones in his room, right before Mrs. Pell comes, by what she was told. */
const beforeHelen = (said: Said, rooms: readonly string[] = []) =>
  settledIn(
    begun("affair-3", { past: pastOf(said), rooms }),
    ...(["jones", HIS, helen.comes - 1] as const),
  )
const helenAsGuest = (state: GameState) =>
  namedIn(state, "helen") ?? namedIn(state, "helenKnowing")

describe("Mrs. Pell", () => {
  it.each([
    ["lied", "helen", "helenArrives"],
    ["hinted", "helenKnowing", "helenArrivesKnowing"],
  ] as const)("takes a room if she was %s", (said, who: NamedId, line) => {
    const come = playedUntil(
      beforeHelen(said),
      (state) => helenAsGuest(state)?.plan === "wait",
      60,
    )
    expect(namedIn(come, who)).toBeDefined()
    expect(castIn(come, "helen")).toBeUndefined()
    const her = helenAsGuest(come)!
    expect(lineOf(talkedTo(come, her))).toBe(line)
    expect(stateOf(come, world)).toBe(come)
  })

  const sitting = (said: Said, rooms?: readonly string[]) =>
    playedUntil(
      beforeHelen(said, rooms),
      (state) => castIn(state, "helen")?.does === "sits",
      60,
    )

  it("sits down in the lobby if she was told, and watches the door", () => {
    const state = sitting("told")
    const her = castIn(state, "helen")!
    expect(roomAt(world, her.place)).toBe(roomAt(world, world.desk))
    expect(her.says?.line).toBe("helenSits")
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const seen = asSeen(world, state, CONFIG).guests
    const { seat, plan } = seen.find(({ id }) => id === "helen")!
    expect({ seat, plan }).toEqual({ seat: her.seat, plan: "sit" })
  })

  it("sits there too if no room is free, whatever she was told", () => {
    const others = ALL.filter((room) => room !== HIS)
    expect(castIn(sitting("lied", others), "helen")).toBeDefined()
  })

  it("can be talked to there, by one player at a time", () => {
    const state = sitting("told")
    const near = standingAt(state, castIn(state, "helen")!.place)
    const [ann] = near.players
    expect(interactionsOf(world, near, ann, CONFIG).tap).toEqual({
      ...{ kind: "talk", guest: "helen" },
    })
    const talking = talkedTo(state, castIn(state, "helen")!)
    expect(lineOf(talking)).toBe("helenSits")
    expect(stateOf(talking, world)).toBe(talking)
    const said = answered(talking, "mustBeMistake")
    expect(lineOf(said)).toBe("helenDoubts")
    expect(stateOf(said, world)).toBe(said)
  })

  it("gives up in the evening, and nobody has told her anything", () => {
    const late = at(sitting("told"), 9 * DAY + helen.until - 1)
    // Mr. Jones is out of her way.
    const alone = { ...late, stories: { ...late.stories!, cues: undefined } }
    delete (alone.stories as { cues?: unknown }).cues
    const gone = playedUntil(alone, (state) => !castIn(state, "helen"), 60)
    expect(beatIn(gone, "affair-3")!.did).not.toContain("told")
  })
})

const lineOf = ({ players }: GameState) => players[0].talk?.line

describe("Bianca on her second visit", () => {
  const his = (minutes: number) =>
    settledIn(
      begun("affair-3", { past: pastOf("lied") }),
      ...(["jones", HIS, minutes] as const),
    )
  /** Her out front, and Mrs. Pell not here. */
  const waiting = () => {
    const before = his(bianca.comes - 1)
    const { cues = [], ...stories } = before.stories!
    const left = cues.filter(({ cue }) => cue === "biancaComes")
    return playedUntil(
      { ...before, stories: { ...stories, cues: left } },
      (state) => castIn(state, "bianca")?.does === "waits",
      30,
    )
  }
  const her = (state: GameState) => castIn(state, "bianca")!

  it("waits out front, and then goes up without asking", () => {
    const state = waiting()
    const { place, says } = her(state)
    expect(roomAt(world, place)).toBe(roomAt(world, world.wayOut!))
    expect(says?.line).toBe("biancaIsBack")
    expect(stateOf(state, world)).toBe(state)
    playedUntil(state, (now) => her(now).does === "visits", bianca.front + 90)
  })

  it("can be told to go right up", () => {
    const state = waiting()
    const said = answered(talkedTo(state, her(state)), "goRightUp")
    expect(lineOf(said)).toBe("biancaGoesUp")
    expect(her(said).does).toBe("goesUp")
    expect(stateOf(said, world)).toBe(said)
  })

  it("waits if she is asked to, but not all night", () => {
    let state = waiting()
    for (let i = 1; i <= bianca.mostWaits; i += 1) {
      const line = i === 1 ? "biancaIsBack" : "biancaAgain"
      expect(her(state).toTell).toBe(line)
      state = answered(talkedTo(state, her(state)), "pleaseWait")
      expect(stateOf(state, world)).toBe(state)
      state = playedUntil(
        state,
        (now) => her(now).does !== "waitsLonger",
        bianca.waits + 30,
      )
    }
    expect(her(state)).toMatchObject({
      ...{ does: "leaves", says: { line: "biancaGoesHome" } },
    })
    playedUntil(state, (now) => !castIn(now, "bianca"), 30)
  })
})
