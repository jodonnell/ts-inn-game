import { describe, expect, it } from "vitest"
import { ceremonyOf } from "@/src/sim/ceremony"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { isOnFloor } from "@/src/sim/onTheFloor"
import { askedOf } from "@/src/sim/report"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState, type Player } from "@/src/sim/state"
import { speakUp } from "@/src/sim/talking"
import { reasonsOf, starsOf } from "@/src/sim/stays"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const { falls, wakeAt } = CONFIG.bedtime
const { rooms, guestRooms } = inn
const { markers } = rooms["manager-room"]
const HALLWAY = guestRooms["room-3"].hallwayEntrance
const LOBBY = inn.desk
const E = { ...NO_INPUT, interactPressed: true, interactHeld: true }

type Up = Omit<Player, "id"> & Partial<Pick<Player, "id">>
/** The night after the first day, with players here, so many minutes before midnight. */
const night = (ups: readonly Up[], before = 1): GameState => {
  const ids = ups.map((_, i) => ["ann", "bob"][i])
  const { roused: _, ...start } = fridayNight(inn, { players: ids })
  void _
  const players = ups.map((up, i) => ({ id: ids[i], ...up }))
  return at({ ...start, players }, falls.at - before)
}
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(inn, state, inputs)
const play = (
  start: GameState,
  minutes: number,
  inputs: Inputs = {},
): GameState => {
  let state = start
  while (minutesOf(state) < minutes) state = step(state, inputs)
  return state
}
/** Just past midnight. */
const fallen = (ups: readonly Up[], inputs: Inputs = {}) =>
  play(night(ups), falls.at + 1, inputs)
/** They close whatever they have open as soon as they can, until it is morning. */
const readOn = (start: GameState): GameState => {
  let state = start
  while (state.players.some(({ inBed }) => inBed !== undefined)) {
    const inputs = Object.fromEntries(
      state.players.map(({ id }) => {
        const choice = askedOf(inn, state, id)?.choices.at(0) ?? null
        return [id, { ...NO_INPUT, choice }]
      }),
    )
    state = step(state, inputs)
  }
  return state
}
const finders = ({ guests }: GameState) =>
  guests.filter(({ foundAsleep }) => foundAsleep !== undefined)

describe("midnight for who is still up", () => {
  it("has them asleep on the floor where they are, with the report open", () => {
    const before = night([{ place: HALLWAY }])
    expect(step(before).players[0].inBed).toBeUndefined()
    const [ann] = fallen([{ place: HALLWAY }]).players
    expect(ann).toMatchObject({ place: HALLWAY, inBed: 0 })
    expect(ann.reads).toBeGreaterThan(0)
    expect(isOnFloor(inn, ann, CONFIG)).toBe(true)
  })

  it("has nobody at the desk speak to who sleeps there", () => {
    const game = createGame(inn, { seed: 1, players: ["ann"] })
    const waits = game.guests.find(({ plan }) => plan === "wait")!
    const [ann] = game.players
    const beside = { ...ann, place: waits.place }
    const talkOf = (player: Player) =>
      speakUp(inn, { ...game, players: [player] }, 1, CONFIG).players[0].talk
    expect(talkOf(beside)?.guest).toBe(waits.id)
    expect(talkOf({ ...beside, inBed: 0 })).toBeUndefined()
  })

  it("leaves them lying there for a moment before the report is there", () => {
    const { steps } = ceremonyOf([], CONFIG)
    let state = play(night([{ place: HALLWAY }]), falls.at)
    while (state.players[0].inBed === undefined) state = step(state)
    expect(state.players[0].reads).toBe(steps + falls.liesSteps)
    // Nor can it be skipped before it is seen
    for (let i = 0; i < falls.liesSteps; i += 1) state = step(state, { ann: E })
    expect(state.players[0].reads).toBe(steps)
    expect(stateOf(state, inn)).toEqual(state)
  })

  it("brings the report, the bills and the shop, and then the morning", () => {
    const start = { ...fallen([{ place: HALLWAY }]), tips: 1000 }
    const last = readOn(start)
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
    expect([start.paidUp, last.paidUp]).toEqual([-1, 0])
    // As rested as after a night in bed
    expect(last.players).toStrictEqual([{ id: "ann", place: HALLWAY }])
  })

  it("does nothing to who is in bed, and lets nobody get up any more", () => {
    const place = markers["by-bed"]
    const inBed = [{ place, inBed: 0 }, { place: markers["by-desk"] }]
    const state = fallen(inBed)
    expect(isOnFloor(inn, state.players[0], CONFIG)).toBe(false)
    expect(state.players[0].reads).toBeUndefined()
    const pressed = step(state, { ann: E })
    expect(pressed.players[0].inBed).toBe(0)
  })

  it("ends a talk, and what one was at, and keeps what is in hand", () => {
    const start = night([{ place: LOBBY, workIn: 0, tired: 40 }])
    const [guest] = start.guests
    const talk = { guest: guest.id, line: "needsRoom", since: start.step }
    const talks = {
      ...start,
      players: [{ ...start.players[0], talk }],
      keys: { ...start.keys, "room-1": { kind: "player", id: "ann" } },
    } as unknown as GameState
    const state = play(talks, falls.at + 1)
    const [ann] = state.players
    expect(ann).toMatchObject({ inBed: 0 })
    for (const gone of ["talk", "workIn", "tired"])
      expect(ann).not.toHaveProperty(gone)
    expect(state.keys["room-1"]).toEqual({ kind: "player", id: "ann" })
  })

  it("comes at once in a game that is loaded later in the night", () => {
    const late = at(night([{ place: HALLWAY }]), falls.at + 2 * HOUR)
    expect(step(late).players[0].inBed).toBe(0)
  })

  it("waits for who is gone until they are back", () => {
    const away = { bob: { ...NO_INPUT, away: "briefly" as const } }
    const state = fallen([{ place: HALLWAY }, { place: LOBBY }], away)
    expect(state.players.map(({ inBed }) => inBed)).toEqual([0, undefined])
    expect(step(state).players[1].inBed).toBe(0)
  })

  describe("with a guest about in their sleep", () => {
    /** One who is somewhere they can't leave by themselves, until somebody sees to them. */
    const strays = (before: number, player: Up): GameState => {
      const start = night([player], before)
      const [first, ...others] = start.guests
      const doing = { sleepwalks: "about", steps: 0 } as const
      const guest = { ...first, doing, place: HALLWAY }
      return { ...start, guests: [guest, ...others] }
    }
    const home = (state: GameState): GameState => ({
      ...state,
      guests: state.guests.map((guest) =>
        guest.id === state.guests[0].id
          ? { ...guest, doing: { sleepwalks: "home", steps: 0 } }
          : guest,
      ),
    })

    it("lets them be up, and for a while after that", () => {
      const up = play(strays(1, { place: HALLWAY }), falls.at + 5)
      expect(up.players[0].inBed).toBeUndefined()
      const seenTo = home(up)
      const almost = minutesOf(seenTo) + falls.rousedFor - 2
      const later = play(seenTo, almost)
      expect(later.players[0].inBed).toBeUndefined()
      const end = play(later, almost + 4)
      expect(end.players[0].inBed).toBe(0)
      expect(play(end, almost + 6)).not.toHaveProperty("roused")
    })

    it("lets who is in bed get up", () => {
      const start = strays(-5, { place: markers["by-bed"], inBed: 0 })
      const pressed = step(start, { ann: E })
      expect(pressed.players[0].inBed).toBeUndefined()
    })
  })

  it("only makes states that a save can have", () => {
    let state = night([{ place: HALLWAY }, { place: LOBBY }], 0)
    for (let i = 0; i < 60; i += 1) {
      state = step(state)
      expect(stateOf(state, inn)).toEqual(state)
    }
  })
})

describe("guests who find a manager on the floor", () => {
  it.each([
    ["hallway", HALLWAY],
    ["lobby", LOBBY],
  ])(
    "are some of them, for one in the %s, and give a star less",
    (_, place) => {
      const state = fallen([{ place }])
      const found = finders(state)
      expect(found.length).toBeGreaterThan(0)
      expect(found.length).toBeLessThan(state.guests.length)
      for (const guest of found) {
        const { foundAsleep: _, ...not } = guest
        void _
        expect(reasonsOf(guest, CONFIG)).toContain("foundAsleep")
        expect(starsOf(guest, CONFIG)).toBe(
          Math.max(1, starsOf(not, CONFIG) - 1),
        )
      }
    },
  )

  it("is whoever has the room that they lie in", () => {
    const place = guestRooms["room-3"].guestDestination
    const found = finders(fallen([{ place }]))
    expect(found.map(({ room }) => room)).toEqual(["room-3"])
  })

  it("is nobody in their own room, or in bed", () => {
    expect(finders(fallen([{ place: markers["by-desk"] }]))).toEqual([])
    const inBed = [{ place: markers["by-bed"], inBed: 0 }]
    expect(finders(fallen(inBed))).toEqual([])
  })

  it("mind it once a night, however many lie there", () => {
    const both = fallen([{ place: HALLWAY }, { place: LOBBY }])
    for (const { foundAsleep } of finders(both))
      expect(foundAsleep).toEqual([0])
    const away = { bob: { ...NO_INPUT, away: "briefly" as const } }
    let state = fallen([{ place: HALLWAY }, { place: LOBBY }], away)
    state = step(state)
    for (const { foundAsleep } of finders(state))
      expect(foundAsleep).toEqual([0])
  })

  it("mind it again on another night", () => {
    const start = night([{ place: guestRooms["room-3"].guestDestination }])
    const again = {
      ...start,
      guests: start.guests.map((guest) => ({ ...guest, foundAsleep: [-1] })),
    }
    const [guest] = play(again, falls.at + 1).guests.filter(
      ({ room }) => room === "room-3",
    )
    expect(guest.foundAsleep).toEqual([-1, 0])
    const once = { ...guest, foundAsleep: [0] }
    expect(starsOf(guest, CONFIG)).toBe(
      Math.max(1, starsOf(once, CONFIG) + CONFIG.bedtime.falls.stars),
    )
  })
})
