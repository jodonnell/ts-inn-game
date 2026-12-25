import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { HOPEFUL } from "@/src/sim/arrivals"
import { isFullyClean } from "@/src/sim/faults"
import { jobsIn } from "@/src/sim/jobs"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { DAY, HOUR, minutesOf } from "../saturday"
import { emptyInn, withMess } from "../sallysDay"
import { LEVELS, type Level } from "./levels"
import { playerWith, type Buys } from "./player"

const [ROOM] = Object.keys(inn.guestRooms)
const PLAYER = "ann"

/** Saturday, with Sally at home and nobody calling. */
const quiet = (hour: number): GameState => {
  const state = emptyInn(1, hour * HOUR)
  return {
    ...{ ...state, maid: { ...state.maid, day: 1000 } },
    phone: { ...state.phone, day: 1000 },
  }
}

/** Plays from a state until something is so, and at most for so many minutes of the clock. */
const play = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  {
    level = LEVELS.attentive,
    buys = [],
    minutes = 6 * HOUR,
  }: Readonly<{ level?: Level; buys?: Buys; minutes?: number }> = {},
) => {
  const seen = { state: start }
  const plays = playerWith(seen, PLAYER, inn, level, 1, { buys, from: 1 })
  const until = minutesOf(start) + minutes
  while (!isSo(seen.state) && minutesOf(seen.state) < until) {
    const { value } = plays.next()
    seen.state = tick(inn, seen.state, { [PLAYER]: value! })
  }
  return seen.state
}

const opening = createGame(inn, { seed: 1, players: [PLAYER] })
/** Somebody who has just come up to the desk, and wants a room. */
const asks = (state: GameState): Guest => {
  const { wasHere: _, ...someone } = opening.guests.find(
    ({ wasHere }) => wasHere,
  )!
  void _
  const { doing: __, abed: ___, ...awake } = someone
  void [__, ___]
  const now = Math.floor(minutesOf(state))
  return {
    ...{ ...awake, ...HOPEFUL, id: "gus", cameLater: true },
    ...{ place: inn.desk, plan: "wait", cameOn: 1, checksOut: 2 },
    tired: { ...awake.tired, level: 40_000, at: now, isFalling: false },
    restless: { ...awake.restless, level: 0, at: now },
    alarm: 2 * DAY + 7 * HOUR,
  }
}

describe("a player who plays by rules", () => {
  it("makes up a room that a guest has left for good, linen and bin and all", () => {
    const start = withMess(quiet(10), [ROOM])
    const isDone = (state: GameState) => isFullyClean(inn, state, ROOM)
    expect(isDone(start)).toBe(false)
    expect(isDone(play(start, isDone))).toBe(true)
  })

  it("leaves sheets out of the way as the washer runs, to get at all else", () => {
    const rooms = Object.keys(inn.guestRooms)
    const start = withMess(quiet(8), rooms)
    const isDone = (state: GameState) =>
      rooms.every((room) => isFullyClean(inn, state, room))
    expect(isDone(play(start, isDone, { minutes: 2 * DAY }))).toBe(true)
  })

  it("mends a room before it goes on to the next, if it is attentive", () => {
    const rooms = Object.keys(inn.guestRooms)
    const start = withMess(quiet(8), rooms)
    const isMended = ({ webs, boards }: GameState, room: string) =>
      jobsIn(inn, { ...start, webs, boards }, room, CONFIG).every(
        ({ type }) => type !== "web" && type !== "board",
      )
    const isOneMade = (state: GameState) =>
      rooms.filter((room) => isFullyClean(inn, state, room)).length > 1
    const end = play(start, isOneMade, { minutes: 14 * HOUR })
    expect(rooms.some((room) => isMended(end, room))).toBe(true)
  })

  it("fetches what a room to be given lacks from the lobby, however careless", () => {
    const state = quiet(12)
    const thing = inn.rooms[ROOM].litter.find(({ kind }) => kind === "pillow")!
    const at = { kind: "floor", ...inn.desk } as const
    const start = { ...state, litter: { ...state.litter, [thing.id]: at } }
    const isDone = ({ litter }: GameState) =>
      litter[thing.id].kind === "putAway"
    const end = play(start, isDone, { level: LEVELS.careless })
    expect(isDone(end)).toBe(true)
  })

  it("gives a guest at the desk a room that is ready", () => {
    const state = quiet(12)
    const start = { ...state, guests: [asks(state)] }
    const end = play(start, ({ guests: [gus] }) => gus?.plan === "stay")
    const [gus] = end.guests
    expect(gus.plan).toBe("stay")
    expect(gus.wrong).toBeNull()
  })

  it("makes up a room first if none is, and keeps the guest waiting for it", () => {
    const state = quiet(12)
    const all = Object.keys(inn.guestRooms)
    const start = withMess({ ...state, guests: [asks(state)] }, all)
    const end = play(start, ({ guests: [gus] }) => gus?.plan === "stay")
    expect(end.guests[0].plan).toBe("stay")
    expect(end.guests[0].wrong).toBeNull()
  })

  it.each(["towel", "toilet", "coffee"] as const)(
    "sees to a guest who wants a %s",
    (what) => {
      const state = quiet(12)
      const settled = play(
        { ...state, guests: [asks(state)] },
        ({ guests: [gus] }) => gus?.doing === "reading",
      )
      const start = {
        ...settled,
        guests: settled.guests.map((guest) => ({
          ...guest,
          wants: { what, since: settled.step },
        })),
      }
      const end = play(start, ({ guests: [gus] }) => !gus.wants)
      expect(end.guests[0].wants).toBeUndefined()
      expect(end.guests[0].lateWish).toBeUndefined()
    },
  )

  it("takes a call, and goes to bed in the evening once all is done", () => {
    const end = play(quiet(19), ({ players: [me] }) => me.inBed !== undefined)
    expect(end.players[0].inBed).toBe(1)
    expect(roomAt(inn, end.players[0].place)).toBe("manager-room")
  })

  it("pays the bill, and buys what is next on their list if there is money for it", () => {
    const paid = {
      ...{ guest: "x", room: ROOM, fullPrice: 1000, amount: 1000 },
      ...{ stars: 4, reasons: [], paidAt: 1 },
    }
    const start = { ...quiet(20), payments: [paid] }
    const isUp = ({ players: [me] }: GameState) =>
      me.inBed === undefined && minutesOf(start) < 0
    const buys: Buys = ["bigCoffeeMachine", "fullDays", "runningShoes"]
    const end = play(
      start,
      (state) => isUp(state) || minutesOf(state) > 2 * DAY,
      { buys },
    )
    expect(end.innOwns).toEqual(["bigCoffeeMachine"])
    expect(end.extras.fullDays).toEqual([2])
    expect(end.players[0].owns).toEqual(["runningShoes"])
    expect(end.spent.mortgage).toBeGreaterThan(0)
  })

  it("saves up for what is next, and buys nothing else instead", () => {
    const { price } = CONFIG.innShop.bigCoffeeMachine
    const due = 3 * CONFIG.mortgage.perDay
    const paid = {
      ...{ guest: "x", room: ROOM, fullPrice: 0, amount: due + price },
      ...{ stars: 4, reasons: [], paidAt: 1 },
    }
    const start = { ...quiet(20), payments: [paid] }
    const buys: Buys = ["runningShoes", "bigCoffeeMachine"]
    const end = play(start, (state) => minutesOf(state) > 2 * DAY, { buys })
    expect(end.innOwns).toEqual([])
    expect(end.players[0].owns).toBeUndefined()
  })
})
