import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { payBill } from "@/src/sim/checkingOut"
import { CONFIG, type NamedId } from "@/src/sim/config"
import { takeCall } from "@/src/sim/phone"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import type { BeatId, DeedId } from "@/src/sim/stories/memory"
import { at, DAY, FREE, HOUR, minutesOf } from "../saturday"
import {
  answered,
  beatIn,
  begun,
  castIn,
  givenRoom,
  namedIn,
  playedFor,
  playedUntil,
  settledIn,
  talkedTo,
} from "./playing"

const { after } = CONFIG.stories.affair
const ROOMS = Object.keys(
  world.guestRooms,
) as (keyof typeof CONFIG.roomPrices)[]
const byPrice = ROOMS.toSorted(
  (one, other) => CONFIG.roomPrices[other] - CONFIG.roomPrices[one],
)
const [BEST, WORST] = [byPrice[0], byPrice.at(-1)!]
const TODAY = 9 * DAY

type Past = readonly (readonly [BeatId, ...DeedId[]])[]
const upTo = (ending: DeedId, ...more: Past): Past => [
  ...([["affair-1"], ["affair-2", "lied"], ["affair-3", ending]] as const),
  ...more,
]
/** The next whole minute of the day, for all that has happened to be past. */
const minuteIn = (state: GameState) => Math.ceil(minutesOf(state)) % DAY
const deedsIn = (state: GameState, beat: BeatId) => beatIn(state, beat)!.did
const lineOf = ({ players }: GameState) => players[0].talk?.line
const isRight = (state: GameState) => expect(stateOf(state, world)).toBe(state)
/** The first player on the phone with who rings. */
const onPhone = (state: GameState) => {
  const rings = playedUntil(state, ({ phone }) => !!phone.rings, 8 * HOUR)
  return takeCall(rings, rings.players[0].id, rings.step)
}
const arrived = (state: GameState, who: NamedId, within = DAY) =>
  playedUntil(state, (now) => namedIn(now, who)?.plan === "wait", within)
/** The same with them paying their bill in the morning, a step later. */
const paid = (state: GameState, who: NamedId) => {
  const guest = namedIn(state, who)!
  const paying = {
    ...state,
    guests: state.guests.map((each) =>
      each === guest
        ? { ...each, plan: "checkOut" as const, place: world.desk }
        : each,
    ),
  }
  const { doing: _, ...rest } = namedIn(paying, who)!
  void _
  const ready = {
    ...paying,
    guests: paying.guests.map((each) => (each.id === rest.id ? rest : each)),
  }
  return playedUntil(
    ready,
    ({ payments }) => payments.some((each) => each.guest === guest.id),
    3 * HOUR,
  )
}

describe("the room that is kept for Mr. Brown", () => {
  const phoned = (choice: "keepBest" | "noKeeping") =>
    answered(
      onPhone(begun("affair-4-secret", { past: upTo("secret") })),
      choice,
    )
  const tomorrow = (state: GameState) =>
    at(playedFor(state, 2), TODAY + DAY + after.brownComes - 1)

  it("is worth half more to him, if it is the best", () => {
    const said = phoned("keepBest")
    expect(deedsIn(said, "affair-4-secret")).toEqual(["kept"])
    isRight(said)
    const come = arrived(tomorrow(said), "brown")
    const has = settledIn(come, "brown", BEST, minuteIn(come))
    const seen = playedFor(has, 0.1)
    expect(deedsIn(seen, "affair-4-secret")).toContain("best")
    expect(namedIn(seen, "brown")?.says?.line).toBe("brownIsPleased")
    isRight(seen)
    const left = paid(at(seen, TODAY + 2 * DAY + 8 * HOUR), "brown")
    const [{ fullPrice }] = left.payments.slice(-1)
    expect(left.rewards?.at(-1)?.amount).toBe(Math.round(fullPrice / 2))
  })

  it("is not worth it if it is another", () => {
    const come = arrived(tomorrow(phoned("keepBest")), "brown")
    const has = settledIn(come, "brown", WORST, minuteIn(come))
    const seen = playedFor(has, 0.1)
    expect(namedIn(seen, "brown")?.says?.line).toBe("brownIsHurt")
    const left = paid(at(seen, TODAY + 2 * DAY + 8 * HOUR), "brown")
    expect(left.rewards).toBeUndefined()
  })

  it("can be refused, and he comes all the same, and sulks", () => {
    const said = phoned("noKeeping")
    expect(deedsIn(said, "affair-4-secret")).toEqual(["refused"])
    const come = arrived(tomorrow(said), "brownSulks")
    expect(lineOf(talkedTo(come, namedIn(come, "brownSulks")!))).toBe(
      "brownArrivesSulking",
    )
  })
})

describe("a conference on glass", () => {
  const past = upTo("secret", ["affair-4-secret", "kept", "best"])
  const offered = (choice: "takeSixty" | "noLie") =>
    playedFor(answered(onPhone(begun("affair-5-secret", { past })), choice), 1)
  const asked = (state: GameState) =>
    onPhone(at(state, TODAY + after.helenAsks - 1))

  it("is worth sixty dollars, once his wife has heard of it", () => {
    const talk = asked(offered("takeSixty"))
    expect(lineOf(talk)).toBe("helenAsksAgain")
    expect(talk.rewards).toBeUndefined()
    const said = answered(talk, "conference")
    expect(said.rewards?.at(-1)?.amount).toBe(after.lie)
    expect(beatIn(said, "affair-5-secret")).toMatchObject({
      ...{ over: true, did: ["took", "lied"] },
    })
    isRight(said)
  })

  it("is nothing that anybody has to say", () => {
    const told = answered(asked(offered("noLie")), "heWasHereAll")
    expect(told.rewards).toBeUndefined()
    expect(deedsIn(told, "affair-5-secret")).toEqual(["told"])
  })

  it("is understood if nobody picks up", () => {
    const start = begun("affair-5-secret", { past })
    const evening = playedUntil(
      start,
      (state) => !!beatIn(state, "affair-5-secret")!.over,
      14 * HOUR,
    )
    expect(deedsIn(evening, "affair-5-secret")).toEqual(["hinted"])
  })
})

describe("Mrs. Pell by herself", () => {
  const come = (hisRoom: string) => {
    const state = begun("affair-4-told", { past: upTo("told") })
    return arrived(
      { ...state, stories: { ...state.stories!, hisRoom } },
      "helenAlone",
    )
  }

  it("asks for the room that he had, and sleeps until ten in it", () => {
    const state = come(WORST)
    expect(lineOf(givenRoom(state, namedIn(state, "helenAlone")!, WORST))).toBe(
      "helenGetsRoom",
    )
    const has = settledIn(state, "helenAlone", WORST, 16 * HOUR)
    const seen = playedFor(has, 0.1)
    expect(namedIn(seen, "helenRested")).toMatchObject({
      alarm: TODAY + DAY + after.sleepsUntil,
    })
    isRight(seen)
  })

  it("stays the same in any other", () => {
    const state = settledIn(come(WORST), "helenAlone", BEST, 16 * HOUR)
    expect(namedIn(playedFor(state, 0.1), "helenAlone")).toBeDefined()
  })

  it("brings two buyers in the end, or as many as there are rooms for", () => {
    const past = upTo("told", ["affair-4-told"])
    const others = ROOMS.filter((room) => room !== FREE)
    const names = (rooms: string[]) => {
      const start = begun("affair-5-told", { past, rooms })
      isRight(start)
      const all = playedFor(start, 20)
      isRight(all)
      return all.guests.flatMap(({ named }) => named ?? [])
    }
    expect(names([])).toEqual(["helenBusiness", "buyerOne", "buyerTwo"])
    expect(names(others.slice(1))).toEqual(["helenBusiness", "buyerOne"])
  })
})

describe("Mr. Pell, who has nowhere to go,", () => {
  const come = () =>
    arrived(begun("affair-4-collided", { past: upTo("collided") }), "pell")

  it("stays for three nights, and pays for two", () => {
    const state = come()
    const him = namedIn(state, "pell")!
    expect(him.checksOut - him.cameOn).toBe(3)
    const has = settledIn(state, "pell", WORST, 16 * HOUR)
    const leaving = at(has, TODAY + 3 * DAY + 8 * HOUR)
    const paying = {
      ...leaving,
      guests: leaving.guests.map((guest) => ({
        ...guest,
        plan: "checkOut" as const,
      })),
    }
    const { payments } = payBill(paying, him.id, null, leaving.step, CONFIG)
    expect(payments[0].fullPrice).toBe(2 * CONFIG.roomPrices[WORST])
  })

  it("rings for whatever there is, again and again", () => {
    const has = settledIn(come(), "pell", WORST, 15 * HOUR)
    const rung = new Set<unknown>()
    playedFor(has, 3 * after.pellRings, (now) => {
      const { calls } = now.phone
      calls.forEach((call) => rung.add(call.at))
      // At his book for as long as this takes
      return { ...now, guests: has.guests, phone: { ...now.phone, calls: [] } }
    })
    expect(rung.size).toBeGreaterThan(1)
  })
})

describe("the car keys", () => {
  const past = upTo("collided", ["affair-4-collided"])
  const asking = (start = begun("affair-5-collided", { past })) =>
    playedUntil(
      start,
      (state) => castIn(state, "helen")?.toTell !== undefined,
      60,
    )
  const withHim = () => {
    const state = begun("affair-4-collided", { past: upTo("collided") })
    const him = settledIn(state, "pell", WORST, 16 * HOUR)
    const begins = begun("affair-5-collided", { past })
    return {
      ...begins,
      ...{ guests: him.guests, keys: him.keys, arrivals: him.arrivals },
    }
  }

  it("are hers if somebody gives them to her", () => {
    const talk = talkedTo(
      asking(withHim()),
      castIn(asking(withHim()), "helen")!,
    )
    expect(lineOf(talk)).toBe("helenForKeys")
    const said = answered(talk, "hereAreKeys")
    expect(castIn(said, "helen")?.does).toBe("leaves")
    expect(namedIn(said, "pellAlone")).toBeDefined()
    isRight(said)
    const gone = playedUntil(said, (state) => !castIn(state, "helen"), 60)
    expect(beatIn(gone, "affair-5-collided")?.over).toBe(true)
  })

  it.each([
    ["he is there", withHim],
    ["he has long gone", () => begun("affair-5-collided", { past })],
  ])("can wait, and the two talk until midnight, if %s", (_, start) => {
    const talk = (state: GameState) => talkedTo(state, castIn(state, "helen")!)
    const said = answered(talk(asking(start())), "heIsAsleep")
    const both = playedUntil(
      said,
      (state) =>
        castIn(state, "gordon")?.does === "sits" &&
        castIn(state, "helen")?.does === "sits",
      2 * HOUR,
    )
    isRight(both)
    expect(both.guests.some(({ named }) => named === "pell")).toBe(false)
    const seats = [castIn(both, "gordon")!.seat, castIn(both, "helen")!.seat]
    expect(new Set(seats).size).toBe(2)
    const midnight = playedUntil(
      at(both, TODAY + DAY - 1),
      (state) => !state.stories?.cast,
      2 * HOUR,
    )
    expect(beatIn(midnight, "affair-5-collided")?.over).toBe(true)
  })

  it("stay where they are if nobody answers her", () => {
    const gone = playedUntil(asking(), (state) => !castIn(state, "helen"), 150)
    expect(deedsIn(gone, "affair-5-collided")).toEqual([])
  })
})
