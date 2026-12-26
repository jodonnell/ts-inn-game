import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { bedOf, isAsleep } from "@/src/sim/beds"
import { CONFIG, type NamedId } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { distanceSquared } from "@/src/sim/reach"
import type { DeedId } from "@/src/sim/stories/memory"
import { middleOf } from "@/src/sim/world"
import { at, DAY, HOUR } from "../saturday"
import { asleepSince } from "../tired"
import {
  answered,
  beatIn,
  begun,
  castIn,
  namedIn,
  playedFor,
  playedUntil,
  settledIn,
  talkedTo,
} from "./playing"

const { helen, bianca, pay } = CONFIG.stories.affair
const [HIS, HERS] = ["room-5", "room-1"]
const TODAY = 9 * DAY

type Said = Extract<DeedId, "lied" | "hinted" | "told">
type Start = Readonly<{ first?: DeedId[]; rooms?: string[]; minutes?: number }>

/** Mr. Jones and Mrs. Pell each in a room of the inn, before Bianca comes. */
const both = (said: Said, { first = [], rooms = [], minutes }: Start = {}) => {
  const past = [["affair-1", ...first] as const, ["affair-2", said] as const]
  const jones = settledIn(
    begun("affair-3", { past, rooms }),
    ...(["jones", HIS, helen.comes - 1] as const),
  )
  const who: NamedId = said === "lied" ? "helen" : "helenKnowing"
  const come = playedUntil(jones, (state) => !!namedIn(state, who), 30)
  const { toTell } = namedIn(come, who)!
  return settledIn(come, who, HERS, minutes ?? helen.comes + 30, { toTell })
}
/** Somebody on their way to their room with its key. */
const onStairs = ({ doing: _, busyUntil: __, ...guest }: Guest): Guest => {
  void [_, __]
  return { ...guest, plan: "walk" }
}
const helenIn = (state: GameState) =>
  state.guests.find(({ look }) => look === CONFIG.named.helen.look)
const deedsIn = (state: GameState) => beatIn(state, "affair-3")!.did
const lineOf = ({ players }: GameState) => players[0].talk?.line
const isRight = (state: GameState) => expect(stateOf(state, world)).toBe(state)
/** What Mrs. Pell says to a player who comes by, a moment later. */
const withHelen = (state: GameState) => {
  const now = playedFor(state, 1)
  return talkedTo(now, helenIn(now)!)
}

describe("telling Mrs. Pell", () => {
  it.each([
    ["lied", "helenIsAtEase"],
    ["hinted", "helenAsks"],
  ] as const)("can be done in words if she was %s", (said, line) => {
    const talk = withHelen(both(said))
    expect(lineOf(talk)).toBe(line)
    const told = answered(talk, "heIsHere")
    expect(lineOf(told)).toBe("helenKnows")
    expect(deedsIn(told)).toContain("told")
    expect(namedIn(told, "jones")).toBeUndefined()
    expect(told.keys[HIS]).toBe("rack")
    expect(told.payments).toEqual([])
    isRight(told)
    // Nor does his consultant come any more, and she stays.
    const later = playedUntil(told, (state) => !castIn(state, "gordon"), 60)
    expect(helenIn(later)?.room).toBe(HERS)
    expect(later.stories?.cues).toBeUndefined()
    isRight(later)
  })

  it("can be done with the earring, if it was kept", () => {
    const without = withHelen(both("lied"))
    expect(() => answered(without, "showEarring")).toThrow()
    const told = answered(
      withHelen(both("lied", { first: ["earringKept"] })),
      "showEarring",
    )
    expect(lineOf(told)).toBe("helenGetsEarring")
    expect(deedsIn(told)).toContain("told")
  })

  it("can be left for later", () => {
    const said = answered(withHelen(both("hinted")), "enjoyTheQuiet")
    expect(deedsIn(said)).toEqual([])
    const again = withHelen(playedFor(said, 5))
    expect(lineOf(again)).toBe("helenIsAtEase")
  })
})

describe("Mr. Jones, once she knows,", () => {
  const told = (first: DeedId[]) =>
    answered(withHelen(both("lied", { first })), "heIsHere")

  it("leaves right away if he has paid for nothing", () => {
    const gone = playedUntil(
      told([]),
      (state) => {
        expect(castIn(state, "gordon")?.does).not.toBe("asks")
        return !castIn(state, "gordon")
      },
      60,
    )
    expect(gone.players[0].talk?.guest).not.toBe("gordon")
  })

  const asking = () =>
    playedUntil(
      told(["paid"]),
      (state) => castIn(state, "gordon")?.toTell !== undefined,
      60,
    )

  it("wants his money back at the desk, and gets it or not", () => {
    const state = asking()
    isRight(state)
    const poor = talkedTo(state, castIn(state, "gordon")!)
    expect(lineOf(poor)).toBe("gordonWantsMoney")
    expect(() => answered(poor, "giveItBack")).toThrow()
    const talk = { ...poor, takenBefore: pay.silence }
    const paid = answered(talk, "giveItBack")
    expect(moneyOf(paid)).toBe(moneyOf(talk) - pay.silence)
    expect(castIn(paid, "gordon")?.does).toBe("leaves")
    isRight(paid)
    const kept = answered(talk, "keepIt")
    expect(moneyOf(kept)).toBe(moneyOf(talk))
    expect(castIn(kept, "gordon")?.does).toBe("leaves")
  })

  it("leaves in the end if nobody listens", () => {
    playedUntil(asking(), (state) => !castIn(state, "gordon"), 120)
  })
})

describe("Mr. Jones, warned,", () => {
  const warned = () => {
    const state = playedFor(both("lied"), 1)
    const talk = talkedTo(state, namedIn(state, "jones")!)
    expect(lineOf(talk)).toBe("gordonIsFine")
    return answered(talk, "wifeIsHere")
  }

  it("is told that she is here, and stays in his room until morning", () => {
    const state = warned()
    expect(lineOf(state)).toBe("gordonIsWarned")
    expect(deedsIn(state)).toContain("warned")
    // Restless, and with nobody to come any more
    const { cues: _, ...stories } = state.stories!
    void _
    const alone = { ...state, stories }
    const evening = at(alone, TODAY + 18 * HOUR)
    playedFor(evening, 90, (now) => {
      expect(namedIn(now, "jones")).toMatchObject({ plan: "stay" })
      return now
    })
  })
})

const fromDesk = (room: string) =>
  distanceSquared(middleOf(bedOf(world, room)!), world.desk)

describe("Mrs. Pell and Mr. Jones in one room", () => {
  /** The nearest to the lobby that neither of the two has */
  const SLEEPS = Object.keys(world.guestRooms)
    .filter((room) => room !== HIS && room !== HERS)
    .sort((a, b) => fromDesk(a) - fromDesk(b))[0]
  /** Both in the lobby, late, as somebody sleeps not far away. */
  const met = () => {
    const state = both("lied", { rooms: [SLEEPS] })
    const place = world.desk
    const night = at(state, TODAY + 23 * HOUR)
    return {
      ...night,
      players: night.players.map((each) => ({ ...each, place: world.desk })),
      guests: night.guests.map((guest) =>
        guest.room === SLEEPS
          ? { ...guest, ...asleepSince(TODAY + 23 * HOUR) }
          : onStairs({ ...guest, place }),
      ),
    }
  }

  it("is a scene, once, that wakes who sleeps near", () => {
    const isSeen = (now: GameState) => deedsIn(now).includes("collided")
    isRight(playedUntil(met(), isSeen, 1))
    const state = playedFor(met(), 0.1)
    expect(deedsIn(state)).toContain("collided")
    expect(helenIn(state)?.says?.line).toBe("helenCollides")
    const woken = state.guests.find(({ room }) => room === SLEEPS)!
    expect(isAsleep(woken)).toBe(false)
    expect(woken.heardQuarrel).toBe(true)
    isRight(state)
    let times = 0
    playedFor(state, 40, (now) => {
      if (helenIn(now)?.says?.since === now.step) times += 1
      expect(deedsIn(now)).toEqual(["collided"])
      return now
    })
    // And the one about the earrings
    expect(times).toBeLessThanOrEqual(1)
  })

  it("leaves nothing of his behind, from the step on in which he is thrown out", () => {
    const start = met()
    const [him, hers] = [namedIn(start, "jones")!, helenIn(start)!]
    const pieces = [him, hers].map(({ id }) => `holdall-1-${id}`)
    const floor = { ...world.desk, kind: "floor" } as const
    const luggage = Object.fromEntries(pieces.map((id) => [id, floor]))
    const packed = { ...start, luggage }
    isRight(packed)
    const isSeen = (state: GameState) => deedsIn(state).includes("collided")
    const seen = playedUntil(packed, isSeen, 1)
    expect(Object.keys(seen.luggage)).toEqual([pieces[1]])
    isRight(seen)
  })

  it("costs him his room, for which he pays, and he sleeps in the lobby", () => {
    const state = playedFor(met(), 0.1)
    expect(state.payments.map(({ room }) => room)).toEqual([HIS])
    expect(state.keys[HIS]).toBe("rack")
    const down = playedUntil(
      state,
      (now) => castIn(now, "gordon")?.does === "sits",
      60,
    )
    expect(castIn(down, "gordon")!.seat).toMatch(/^settee/)
    isRight(down)
    const morning = at(down, TODAY + DAY + helen.until)
    playedUntil(morning, (now) => !castIn(now, "gordon"), 60)
  })
})

describe("Bianca, seen by Mrs. Pell,", () => {
  it("is what gives it away", () => {
    const past = [["affair-1"], ["affair-2", "told"]] as const
    const before = settledIn(
      begun("affair-3", { past }),
      ...(["jones", HIS, helen.comes - 1] as const),
    )
    const sits = playedUntil(
      before,
      (state) => castIn(state, "helen")?.does === "sits",
      60,
    )
    const late = at(sits, TODAY + bianca.comes - 1)
    const seen = playedUntil(
      late,
      (state) => deedsIn(state).includes("collided"),
      90,
    )
    expect(castIn(seen, "bianca")).toMatchObject({
      ...{ does: "leaves", says: { line: "biancaIsCaught" } },
    })
    expect(seen.payments.map(({ room }) => room)).toEqual([HIS])
    isRight(seen)
    const after = playedUntil(
      seen,
      (state) => !castIn(state, "helen") && !castIn(state, "bianca"),
      60,
    )
    expect(castIn(after, "gordon")).toBeDefined()
  })
})

describe("a secret", () => {
  /** The next morning, as nobody has said or seen anything. */
  const kept = () => {
    const { stories, ...state } = both("lied")
    const { cues: _, ...rest } = stories!
    void _
    const morning = at({ ...state, stories: rest }, TODAY + DAY + 6 * HOUR)
    return playedFor(morning, 1)
  }

  it("is kept by the next morning, and he tips as he leaves", () => {
    const state = kept()
    expect(deedsIn(state)).toEqual(["secret"])
    const paying = {
      ...state,
      guests: state.guests.map((guest) =>
        guest.named === "jones"
          ? { ...guest, plan: "checkOut", place: world.desk, doing: undefined }
          : guest,
      ),
    } as GameState
    const tips = () => (paying.rewards ?? []).length
    const paid = playedUntil(
      paying,
      (now) => (now.rewards ?? []).length > tips(),
      120,
    )
    expect(paid.rewards!.at(-1)!.amount).toBe(pay.tip)
    expect(namedIn(paid, "jones")?.plan).toBe("leave")
  })

  it("is over by the next evening, also if one of them is still there", () => {
    const evening = playedFor(at(kept(), TODAY + DAY + helen.until), 1)
    expect(beatIn(evening, "affair-3")).toMatchObject({ over: true })
  })
})
