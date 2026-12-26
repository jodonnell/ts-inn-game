import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { cutPower } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { TOWN_LINES } from "@/src/sim/townspeople"
import { distance, roomAt } from "@/src/sim/world"
import {
  emptyEvening,
  last,
  only,
  playUntil,
  sitting,
  townIn,
  townInBar,
  townRules,
  waitingFromTown,
} from "./townNight"

/* What people from the town say as they come, find no seat, and go, and those who come in twos. */

const LOBBY = roomAt(world, world.desk)
const alone = townRules({ come: only(1), pairs: 0 })
const saidBy = (states: readonly GameState[], id: string): readonly LineId[] =>
  [
    ...new Map(
      states
        .flatMap(townIn)
        .filter((who) => who.id === id)
        .flatMap(({ says }) => (says ? [[says.since, says.line]] : [])),
    ).values(),
  ] as LineId[]

describe("somebody from the town", () => {
  const states = playUntil(
    emptyEvening(),
    (state) => townInBar(state).length > 0,
    alone,
  )
  const [{ id }] = townInBar(last(states))

  it("says as they come into the lobby that it is only for the bar", () => {
    const [line, ...more] = saidBy(states, id)
    expect(TOWN_LINES.passes).toContain(line)
    expect(more).toEqual([])
    const first = states.find((state) => townIn(state)[0]?.says)!
    expect(roomAt(world, townIn(first)[0].place)).toBe(LOBBY)
    const before = states[states.indexOf(first) - 1]
    expect(roomAt(world, townIn(before)[0].place)).not.toBe(LOBBY)
  })

  it("turns round in the door with a word if all seats are taken", () => {
    const start = last(states)
    const people = world.barSeats!.map((seat, i) => ({
      ...waitingFromTown().bar!.town!.people[0],
      ...{ id: `town-1-${i + 50}`, seat: seat.id, place: seat.down },
      ...{ since: start.step },
      bar: { day: 1, most: 2, wants: "beer" as const, since: start.step },
    }))
    const town = start.bar!.town!
    const { seat: _, ...comer } = townIn(start)[0]
    void _
    const full: GameState = {
      ...start,
      bar: { ...start.bar!, town: { ...town, people: [comer, ...people] } },
    }
    const isBack = (state: GameState) =>
      townIn(state).some((who) => who.id === id && who.does === "leaves")
    const turned = last(playUntil(full, isBack, alone))
    const who = townIn(turned).find((each) => each.id === id)!
    expect(who.says?.line).toBe(TOWN_LINES.full)
    expect(who.seat).toBeUndefined()
    expect(stateOf(turned, world)).toBe(turned)
  })
})

describe("who goes home", () => {
  const next = (state: GameState) => tick(world, state, {}, alone)
  const lineOf = (state: GameState) => townIn(state)[0].says?.line
  const had = { day: 1, most: 1, had: 1 }

  it("says good night if they had what they wanted", () => {
    expect(TOWN_LINES.leaves).toContain(
      lineOf(next(waitingFromTown({ bar: had }))),
    )
  })

  it("says that nobody was there, or nothing if somebody was", () => {
    const long = waitingFromTown()
    const { untended, tended } = CONFIG.bar.patience
    const since =
      long.step - ((tended + untended) * CONFIG.stepsPerDay) / (24 * 60)
    const bar = { day: 1, most: 1, wants: "beer", since } as const
    const tired = waitingFromTown({ bar })
    expect(lineOf(next(tired))).toBe(TOWN_LINES.waited)
    const players = [{ id: "ann", place: world.desk }]
    expect(lineOf(next({ ...tired, players }))).toBe("barNobody")
  })

  it("says so if it is no evening for a drink", () => {
    const dark = cutPower(waitingFromTown({ bar: had }), true)
    expect(lineOf(next(dark))).toBe(TOWN_LINES.notTonight)
  })
})

describe("two who come together", () => {
  const two = townRules({ come: only(2), pairs: 100 })
  const states = playUntil(
    emptyEvening(),
    (state) => sitting(state).length === 2,
    two,
  )

  it("walk in one behind the other, and only one says what for", () => {
    const [one, other] = townIn(last(states)).map(({ id }) => id)
    const inLobby = states.filter(
      (state) =>
        townIn(state).filter(({ place }) => roomAt(world, place) === LOBBY)
          .length === 2,
    )
    expect(inLobby.length).toBeGreaterThan(0)
    expect(TOWN_LINES.passes).toContain(saidBy(states, one)[0])
    expect(saidBy(states, other)[0]).toBe(TOWN_LINES.withThem)
  })

  it("sit as near to each other as they can", () => {
    const [one, other] = sitting(last(states)).map(({ seat }) =>
      seatWith(world, seat)!,
    )
    const others = world.barSeats!.filter(({ id }) => id !== one.id)
    const near = others.map(({ down }) => distance(down, one.down))
    expect(distance(one.down, other.down)).toBe(Math.min(...near))
  })
})
