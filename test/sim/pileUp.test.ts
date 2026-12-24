import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { endingAt } from "@/src/sim/ending"
import { isGooseAbout, isLooseGoose } from "@/src/sim/goose"
import { jobsIn } from "@/src/sim/jobs"
import { isInScene, isLoose } from "@/src/sim/mice"
import { floodIn } from "@/src/sim/flood"
import { FLOOD_SHOUTS } from "@/src/sim/pileUp"
import { innWorld as inn } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { heardAt } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { startOf } from "../ending"
import { at, minutesOf, NOBODY_COMES } from "./saturday"
import { awakeSince, outOfBed } from "./tired"

const { pileUp: FROM, pileUpBy: BY, toiletAfter, mouseAfter } = CONFIG.firstDay
const game = createGame(inn, { seed: 1, players: ["ann"] })
const [[MOUSE_ROOM]] = Object.entries(game.mice)
const lodger = (room: string) => game.guests.find((each) => each.room === room)
const [other] = Object.keys(inn.guestRooms).filter(
  (each) =>
    each !== MOUSE_ROOM && inn.guestRooms[each].bathroom && lodger(each),
)
const LOBBY = roomAt(inn, inn.desk)
const UPSTAIRS = inn.guestRooms[other].hallwayEntrance

/** One who is up in a room, for as long as the tests last. */
const guestIn = (room: string): Guest => ({
  ...{ ...outOfBed(lodger(room)!), ...awakeSince(CONFIG.startMinute) },
  ...{ checksOut: 1, plan: "stay", doing: "reading", busyUntil: 1e6 },
  place: inn.guestRooms[room].guestDestination,
})
const keys = Object.fromEntries(
  Object.entries(game.keys).map(([room, holder]) => [
    room,
    [MOUSE_ROOM, other].includes(room) ? holder : ("rack" as const),
  ]),
)
/** The inn a moment before, with ann somewhere and these guests up in their rooms. */
const before = (
  minutes: number,
  { place = inn.desk, ...change }: Partial<GameState> & { place?: Place } = {},
): GameState =>
  at(
    {
      ...{ ...game, mud: [], keys, ...NOBODY_COMES },
      ...{ guests: [guestIn(MOUSE_ROOM), guestIn(other)] },
      phone: { ...game.phone, day: 0 },
      mice: { [MOUSE_ROOM]: "gone" },
      players: [{ id: "ann", place }],
      ...change,
    },
    minutes - 0.5,
  )
const play = (state: GameState, steps: number) => {
  const states = [state]
  for (let i = 0; i < steps; i += 1) states.push(tick(inn, states.at(-1)!, {}))
  return states
}
const whenever = (
  states: readonly GameState[],
  isSo: (state: GameState) => boolean,
) => states.find(isSo)!.step
const isFlooded = ({ guests }: GameState) =>
  guests.some(({ wants }) => wants?.what === "toilet")
const hasMouse = ({ mice }: GameState) => Object.values(mice).some(isLoose)

const states = play(before(FROM), mouseAfter + 60)

describe("the late afternoon of the first day", () => {
  it("sends the goose in, has a toilet run over, and then the mouse is back", () => {
    const goose = whenever(states, isGooseAbout)
    const flood = whenever(states, isFlooded)
    expect(flood - goose).toBe(toiletAfter)
    expect(whenever(states, hasMouse) - goose).toBe(mouseAfter)
    expect(mouseAfter).toBeGreaterThan(toiletAfter)
  })

  it("waits for somebody in the lobby, but not for ever", () => {
    const place = UPSTAIRS
    const away = play(before(FROM, { place }), 40).at(-1)!
    expect(away.goose).toBe("notYet")
    const players = [{ id: "ann", place: inn.desk }]
    expect(isGooseAbout(play({ ...away, players }, 2).at(-1)!)).toBe(true)
    const late = play(before(BY, { place }), 40).at(-1)!
    expect(isGooseAbout(late)).toBe(true)
  })

  it("comes once, and on no other day", () => {
    const over = { ...states.at(-1)!, goose: "gone" as const }
    expect(play(over, 60).at(-1)!.goose).toBe("gone")
    const next = before(FROM + 24 * 60)
    expect(play(next, 40).at(-1)!.goose).toBe("notYet")
  })

  it("floods the bathroom of their room, and no other, with nothing to mop up", () => {
    const flooded = states.find(isFlooded)!
    const { room: its } = flooded.guests.find(({ wants }) => wants)!
    for (const room of Object.keys(inn.guestRooms))
      expect(floodIn(flooded, room, CONFIG)).toBe(room === its ? 1 : 0)
    expect(flooded.mud).toEqual(states[0].mud)
    const { bathroom } = inn.guestRooms[its!]
    expect(jobsIn(inn, flooded, bathroom!, CONFIG)).toContainEqual(
      expect.objectContaining({ type: "toilet", work: 0 }),
    )
  })

  it("has their guest shout, to be heard down in the lobby, until it is seen to", () => {
    const flooded = states.find(isFlooded)!
    const { says, place, id } = flooded.guests.find(({ wants }) => wants)!
    expect(says).toEqual({ line: FLOOD_SHOUTS[0], since: flooded.step })
    const shut = Object.fromEntries(
      Object.keys(flooded.doors).map((door) => [door, false]),
    )
    const heard = (line = says!.line) =>
      heardAt(inn, shut, inn.desk, place, CONFIG, line)
    expect(heard()).toBeGreaterThan(0.3)
    expect(heard("whoTurnedOffTheLights")).toBe(0)

    const on = play(flooded, 2 * CONFIG.firstDay.floodShoutEvery + 5)
    const lines = on.map(
      ({ guests }) => guests.find((each) => each.id === id)!.says?.line,
    )
    for (const line of FLOOD_SHOUTS) expect(lines).toContain(line)

    const guests = flooded.guests.map(({ wants: _, says: __, ...each }) => {
      void [_, __]
      return each
    })
    const done = play(
      { ...flooded, guests },
      CONFIG.firstDay.floodShoutEvery + 5,
    )
    const later = done.flatMap((state) =>
      state.guests.map(({ says }) => says?.line),
    )
    expect(
      later.some((line) => FLOOD_SHOUTS.some((each) => each === line)),
    ).toBe(false)
  })

  it("isn't on its guest's lips any more once the pile-up is over", () => {
    const { pileUp: _, ...over } = states.find(isFlooded)!
    void _
    const later = { ...over, step: over.step + CONFIG.stepsPerDay / 2 }
    const said = play(later, 2).at(-1)!
    for (const { says } of said.guests)
      expect(FLOOD_SHOUTS).not.toContain(says?.line)
  })

  it("has one shout who was about to ring the desk, who rings no more", () => {
    const [guest] = [guestIn(other)]
    const start = play(before(FROM, { guests: [guest] }), toiletAfter).at(-1)!
    const rings = { by: guest.id, since: start.step }
    const call = { what: "coffee", by: guest.id, at: minutesOf(start) } as const
    const phone = { ...start.phone, rings, calls: [call] }
    const flooded = play({ ...start, phone }, 40).find(isFlooded)!
    expect(flooded.phone.rings).toBeUndefined()
    expect(flooded.phone.calls).toEqual([])
    expect(flooded.guests[0].wants?.what).toBe("toilet")
  })

  it("has the mouse run in by the front door, and no second scene of its guest", () => {
    const back = states.find(hasMouse)!
    const mouse = Object.values(back.mice).find(isLoose)!
    expect(roomAt(inn, mouse.place)).toBe(LOBBY)
    expect(mouse.way!.length).toBeGreaterThan(0)
    for (const { guests } of states.slice(states.indexOf(back)))
      expect(guests.some(({ doing }) => isInScene(doing))).toBe(false)
  })

  it("leaves a mouse be that was never chased out", () => {
    const mice = {
      [MOUSE_ROOM]: { place: UPSTAIRS, random: 1, sits: 1e4 },
    }
    const state = play(before(FROM, { mice }), mouseAfter + 20).at(-1)!
    const mouse = Object.values(state.mice).find(isLoose)!
    expect(roomAt(inn, mouse.place)).toBe(roomAt(inn, UPSTAIRS))
  })

  it("can be saved and loaded at every moment", () => {
    for (const state of states.slice(1).filter((_, i) => i % 7 === 0))
      expect(stateOf(JSON.parse(JSON.stringify(state)), inn)).toEqual(state)
    const last = states.at(-1)!
    for (const pileUp of [last.step + 1, 0.5, null, "now"])
      expect(stateOf({ ...last, pileUp } as object, inn)).toBeNull()
  })

  it("is in nobody's way at the end of the day, even if nobody sees to it", () => {
    let state = states.at(-1)!
    const starts = startOf("headlights") + state.playFrom!
    while (state.step < starts + 1) state = tick(inn, state, {})
    expect(isLooseGoose(state.goose)).toBe(false)
    expect(state.pileUp).toBeUndefined()
    // The water stays for whoever sees to it later.
    const { room } = state.guests.find(({ wants }) => wants)!
    expect(floodIn(state, room!, CONFIG)).toBe(1)
    expect(endingAt(state)?.part).toBe("headlights")
    const isShouted = ({ guests }: GameState) =>
      guests.some(({ says }) =>
        FLOOD_SHOUTS.some((line) => line === says?.line),
      )
    const evening = play(state, 2 * CONFIG.firstDay.floodShoutEvery)
    expect(
      evening.slice(-CONFIG.firstDay.floodShoutEvery).some(isShouted),
    ).toBe(false)
    expect(minutesOf(evening.at(-1)!)).toBeGreaterThan(CONFIG.ending.from)
  })
})
