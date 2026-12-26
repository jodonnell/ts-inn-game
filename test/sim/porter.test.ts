import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { withWishGranted } from "@/src/sim/wishes"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR } from "./saturday"
import { guestOf, PRESS } from "./states"
import { awakeSince, onlyResting, outOfBed } from "./tired"

const CALLER = "sleeper-room-3-1"
const CALLS = 9 * HOUR
const APART: Place = world.rooms.lobby.markers["front-door"]
const FAR: Place = middleOf(world.rooms["manager-room"].floors[0])
const { behind } = world.counter!
const BEHIND: Place = {
  x: middleOf(world.phone!).x,
  y: behind.y + behind.height - CONFIG.playerHalfSize - 1,
}

/** One other than who calls is Edgar. All stay up in their rooms, and one is about to call. */
const start = (place: Place, change: Partial<GameState> = {}): GameState => {
  const game = createGame(world, { seed: 1, players: ["ann"] })
  const here = game.guests.filter(({ wasHere }) => wasHere)
  const porter = here.find(({ id }) => id !== CALLER)!.id
  const guests = here.map((guest): Guest => ({
    ...{ ...outOfBed(onlyResting(guest)), doing: "reading" },
    ...{ busyUntil: DAY, ...awakeSince(8 * HOUR) },
    ...(guest.id === CALLER && {
      craving: { level: 0, at: 0, rises: CONFIG.coffee.rises.from },
    }),
    ...(guest.id === porter && {
      named: "edgar" as const,
      look: CONFIG.named.edgar.look,
    }),
  }))
  return at(
    {
      ...{ ...game, mud: [], ...dusted(world) },
      mice: { "room-3": "gone" },
      phone: {
        ...game.phone,
        day: 0,
        calls: [{ at: CALLS, by: CALLER, what: "towel" }],
      },
      ...{ guests, players: [{ id: "ann", place }] },
      ...change,
    },
    CALLS - 1,
  )
}
const edgarIn = ({ guests }: GameState) =>
  guests.find(({ named }) => named === "edgar")!

/** All states until something is so, with every one of them fit to be saved. */
const playUntil = (
  from: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
): GameState => {
  let state = from
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 6000) throw new Error("It never came to that")
    state = frozenTick(world, state, inputs(state))
    if (i % 20 === 0) expect(stateOf(state, world)).toBe(state)
  }
  expect(stateOf(state, world)).toBe(state)
  return state
}
const goingOut = ({ doing: _, ...guest }: Guest): Guest => {
  void _
  return { ...guest, plan: "goOut" }
}
const isOnCall = (state: GameState) => edgarIn(state).onCall !== undefined
const hasRung = ({ phone }: GameState) => phone.rings !== undefined
const isAsked = (state: GameState) => guestOf(state, CALLER).wants !== undefined
const isHome = (state: GameState) => edgarIn(state).plan === "stay"

describe("a night porter who is a guest", () => {
  it("comes down to the phone if nobody else takes it, and does", () => {
    const rung = playUntil(start(FAR), hasRung)
    expect(isHome(rung)).toBe(true)
    const taken = playUntil(rung, isOnCall)
    expect(hasRung(taken)).toBe(false)
    expect(edgarIn(taken).onCall).toMatchObject({ by: CALLER, what: "towel" })
    expect(roomAt(world, edgarIn(taken).place)).toBe("lobby")
    expect(edgarIn(taken).says?.line).toBe("portersTowel")
  })

  it("has a bin be as full as it gets once they say that it is", () => {
    const { room } = guestOf(start(FAR), CALLER)
    const from = start(FAR, { innOwns: ["biggerBins"] })
    const calls = [{ at: CALLS, by: CALLER, what: "bin" as const }]
    const asked = playUntil(
      { ...from, phone: { ...from.phone, calls } },
      isAsked,
    )
    expect(guestOf(asked, CALLER).wants?.what).toBe("bin")
    expect(asked.bins[room!]).toBe(CONFIG.innShop.biggerBins.holds)
  })

  it("turns round for it on a walk on which he has said something", () => {
    const rung = playUntil(start(FAR), hasRung)
    const guests = rung.guests.map((guest): Guest => {
      if (guest.named !== "edgar") return guest
      const { doing: _, busyUntil: __, ...up } = guest
      void [_, __]
      const says = { line: "isNoBother", since: rung.step } as const
      const place = world.desk
      const does = { plan: "goUp", doing: "toBed" } as const
      return { ...up, ...does, place, passed: true, says }
    })
    const next = playUntil(
      { ...rung, guests },
      (state) => edgarIn(state).plan === "toPhone",
    )
    expect(edgarIn(next).says).toBeUndefined()
  })

  it("finds his room first if he has lost the way to it", () => {
    const rung = playUntil(start(FAR), hasRung)
    const guests = rung.guests.map((guest): Guest => {
      if (guest.named !== "edgar") return guest
      const { doing: _, busyUntil: __, ...up } = guest
      void [_, __]
      const astray = { room: "room-3", looked: 0 }
      const lost = { astray, lostWay: true } as const
      const does = { plan: "goUp", doing: "toBed" } as const
      return { ...up, ...lost, ...does, place: world.desk }
    })
    const after = playUntil(
      { ...rung, guests },
      (state) => edgarIn(state).plan !== "goUp" || !hasRung(state),
    )
    expect(edgarIn(after).astray).toBeUndefined()
  })

  it("promises more than was asked for, and then goes back up", () => {
    const asked = playUntil(start(FAR), isAsked)
    const { wants, promised, calledAt } = guestOf(asked, CALLER)
    expect(wants).toEqual({ what: "towel", since: asked.step })
    expect(["coffee", "sheets"]).toContain(promised)
    expect(calledAt).toBeDefined()
    expect(asked.phone.calls).toEqual([])
    expect(isHome(asked)).toBe(false)
    expect(isHome(playUntil(asked, isHome))).toBe(true)
  })

  it("lets it ring while he waits for something himself", () => {
    const from = start(FAR)
    const wants = { what: "toilet", since: from.step } as const
    const guests = from.guests.map((guest) =>
      guest.named === "edgar" ? { ...guest, wants, calledAt: 0 } : guest,
    )
    const rings = playUntil({ ...from, guests }, hasRung)
    const after = playUntil(rings, (state) => !hasRung(state))
    expect(edgarIn(after).plan).toBe("stay")
    expect(after.phone.calls).toMatchObject([{ by: CALLER, missed: 1 }])
  })

  it("leaves the phone to who gets there first", () => {
    const rung = playUntil(start(BEHIND), hasRung)
    const onWay = playUntil(rung, (state) => edgarIn(state).plan === "toPhone")
    const taken = frozenTick(world, onWay, { ann: PRESS })
    expect(taken.players[0].talk?.guest).toBe(CALLER)
    const back = playUntil(taken, (state) => edgarIn(state).plan === "goUp")
    expect(edgarIn(back).says?.line).toBe("wasQuicker")
    expect(guestOf(back, CALLER).promised).toBeUndefined()
    playUntil(back, isHome)
  })

  it("says what he has promised, once somebody is there to hear it", () => {
    const asked = playUntil(start(APART), isAsked)
    const said = playUntil(
      asked,
      (state) => edgarIn(state).says?.room !== undefined,
    )
    const { promised } = guestOf(said, CALLER)
    expect(edgarIn(said).says).toMatchObject({
      line: promised === "coffee" ? "promisedCoffee" : "promisedSheets",
      room: "room-3",
    })
    // Not again and again
    const { since } = edgarIn(said).says!
    const home = playUntil(said, isHome)
    expect(edgarIn(home).says?.since ?? since).toBe(since)
  })

  it("keeps it to himself while nobody is, and tells them later", () => {
    const home = playUntil(playUntil(start(FAR), isAsked), isHome)
    expect(edgarIn(home).tells).toMatchObject({ by: CALLER })
    const { place } = edgarIn(home)
    const met = { ...home, players: [{ id: "ann", place }] }
    const told = playUntil(met, (state) => !edgarIn(state).tells)
    expect(edgarIn(told).says?.room).toBe("room-3")
  })

  it("hangs up if who called can't talk on, and that call comes again", () => {
    const taken = playUntil(start(FAR), isOnCall)
    const cut = {
      ...taken,
      guests: taken.guests.map((guest) =>
        guest.id === CALLER ? goingOut(guest) : guest,
      ),
    }
    const next = frozenTick(world, cut, {})
    expect(isOnCall(next)).toBe(false)
    expect(isAsked(next)).toBe(false)
    expect(next.phone.calls.map(({ by }) => by)).toEqual([CALLER])
  })

  it("has the guest wait for what was promised once they have the rest", () => {
    const asked = playUntil(start(FAR), isAsked)
    const caller = guestOf(asked, CALLER)
    const first = withWishGranted(world, caller, asked.step, CONFIG)
    expect(first.wants).toEqual({
      ...{ what: caller.promised, since: asked.step + 1 },
    })
    expect(first.promised).toBeUndefined()
    const second = withWishGranted(world, first, asked.step, CONFIG)
    expect(second.wants).toBeUndefined()
  })

  it("is kept by a save at every point of it", () => {
    const taken = playUntil(start(FAR), isOnCall)
    const asked = playUntil(taken, isAsked)
    for (const state of [taken, asked]) {
      const read = readSave(writeSave(state), { world })
      expect(read).toMatchObject({ ok: true })
      if (read.ok) expect(read.state).toEqual(state)
    }
  })
})
