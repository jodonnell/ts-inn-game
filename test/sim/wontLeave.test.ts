import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { billOf } from "@/src/sim/checkingOut"
import { CONFIG } from "@/src/sim/config"
import type { PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { reasonsOf } from "@/src/sim/stays"
import { toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import type { Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf, until } from "./saturday"
import { PRESS } from "./states"
import { withoutSally } from "./withoutSally"

const world = withoutSally(innWorld)
const MORNING = DAY + CONFIG.wakeToCheckOut.from - 5
/** As if all else had been drawn for that day. */
const NOTHING_ELSE = { random: 0, day: 1, due: [], seen: [] } as const

const stubborn = ({ guests }: GameState) =>
  guests.find(({ wontLeave }) => wontLeave !== undefined)
const theirs = (state: GameState): Guest & { room: string } => {
  const guest = stubborn(state)
  if (!guest?.room) throw new Error("Everybody leaves")
  return { ...guest, room: guest.room }
}
const isHoldingOut = (state: GameState) =>
  stubborn(state)?.wontLeave === "holdsOut"

const dawn: GameState = {
  ...at(fridayNight(world), MORNING),
  troubles: { ...NOTHING_ELSE, wontLeave: true },
  arrivals: { day: 1, came: 0, due: [] },
}
/** The first one who was to leave sits at the desk of their room instead. */
const before = until(world, dawn, isHoldingOut)
const holding = before.at(-1)!
const { id, room } = theirs(holding)
const guestIn = ({ guests }: GameState) =>
  guests.find((guest) => guest.id === id)

/** With the player there, at once. */
const withAnnAt = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, place })),
})
const besideThem = (state: GameState) =>
  withAnnAt(state, world.guestRooms[room].atDesk!)
const step = (state: GameState, input?: PlayerInput) =>
  tick(world, state, input ? { ann: input } : {})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

/** With what they want in the hands of the player beside them. */
const withTheirWish = (state: GameState, what: "coffee" | "towel") => {
  const guests = state.guests.map((guest) =>
    guest.id === id ? { ...guest, wants: { ...guest.wants!, what } } : guest,
  )
  const held = { kind: "carried", by: "ann" } as const
  return besideThem({
    ...{ ...state, guests },
    ...(what === "coffee"
      ? { cups: { "coffee-1": held } }
      : { towels: { "towel-1": { ...held, is: "clean", count: 1 } } }),
  })
}
const isGoingDown = (state: GameState) => guestIn(state)?.plan === "bringKey"

/** Every state from a talk with them on, in which the player says this. */
const talkedTo = (choice: "payToGo" | "thinkItOver") => {
  const talking = step(besideThem(holding), PRESS)
  const asked = until(
    world,
    talking,
    (state) => (toldTo(world, state, "ann")?.choices.length ?? 0) > 0,
  ).at(-1)!
  return step(asked, { ...PRESS, interactPressed: false, choice })
}

describe("a guest who won't leave", () => {
  it("sits down at their desk as they were to go, and only one does", () => {
    expect(guestIn(holding)).toMatchObject({ plan: "stay", doing: "working" })
    expect(minutesOf(holding)).toBeGreaterThan(guestIn(holding)!.checkOutAt!)
    expect(holding.troubles.wontLeave).toBeUndefined()
    const noon = until(world, holding, (s) => minutesOf(s) >= DAY + 12 * HOUR)
    expect(guestIn(noon.at(-1)!)?.plan).toBe("stay")
    expect(
      noon.at(-1)!.guests.filter(({ wontLeave }) => wontLeave),
    ).toHaveLength(1)
  })

  it("says so out loud, and wants something that they love", () => {
    expect(before.some((s) => guestIn(s)?.says?.line === "wontLeave")).toBe(
      true,
    )
    expect(["coffee", "towel"]).toContain(guestIn(holding)?.wants?.what)
  })

  it.each(["coffee", "towel"] as const)("goes, pleased, for a %s", (what) => {
    const start = withTheirWish(holding, what)
    const states = until(world, step(start, PRESS), isGoingDown)
    const guest = guestIn(states.at(-1)!)!
    expect(guest.wontLeave).toBe("coaxed")
    expect(reasonsOf(guest, CONFIG)).toContain("coaxed")
    expect(reasonsOf(guest, CONFIG)).not.toContain("lateWish")
  })

  it("goes for money, which is off their bill", () => {
    const paid = until(world, talkedTo("payToGo"), isGoingDown).at(-1)!
    const guest = guestIn(paid)!
    expect(guest.wontLeave).toBe("paid")
    expect(billOf(guest)).toBeLessThan(billOf(guestIn(holding)!))
    expect(billOf(guest)).toBeGreaterThan(0)
  })

  it("stays for any other answer, and minds none", () => {
    const later = until(
      world,
      talkedTo("thinkItOver"),
      ({ players }) => !players[0].talk,
    ).at(-1)!
    expect(isHoldingOut(later)).toBe(true)
    const talking = step(besideThem(holding), PRESS)
    const left = step(talking, { ...PRESS, choice: "rightWithYou" })
    expect(isHoldingOut(left)).toBe(true)
    expect(stateOf(left, world)).toBe(left)
    expect(reasonsOf(guestIn(left)!, CONFIG)).toEqual(
      reasonsOf(guestIn(holding)!, CONFIG),
    )
  })

  it("goes, cross, once their sheets and towels are carried off", () => {
    const bed = bedOf(world, room)!
    expect(holding.fixtures[bed.id].linen).toBe("used")
    const rail = world.rooms[room].litter.find(({ kind }) => kind === "towels")!
    expect(holding.litter[rail.id].kind).toBe("used")
    const byBed = withAnnAt(holding, {
      x: bed.x - CONFIG.playerHalfSize - 1,
      y: bed.y + bed.height,
    })
    expect(tapOf(byBed)?.kind).toBe("stripBed")
    const stripped = step(byBed, PRESS)
    expect(isHoldingOut(step(stripped))).toBe(true)
    const bare: GameState = {
      ...stripped,
      litter: { ...stripped.litter, [rail.id]: { kind: "inWash" } },
    }
    const gone = until(world, bare, isGoingDown).at(-1)!
    expect(guestIn(gone)?.wontLeave).toBe("carriedOut")
    expect(reasonsOf(guestIn(gone)!, CONFIG)).toContain("carriedOut")
    // What is made up again meanwhile stays so.
    expect(gone.fixtures[bed.id].linen).toBe("none")
  })

  it("gives in by itself in the evening, and leaves for good", () => {
    const { until: evening } = CONFIG.wontLeave
    const late = at(holding, DAY + evening - 5)
    expect(isHoldingOut(step(late))).toBe(true)
    const states = until(world, late, (state) => !guestIn(state), {
      latest: DAY + evening + 4 * HOUR,
    })
    expect(states.some((s) => guestIn(s)?.wontLeave === "gaveIn")).toBe(true)
    expect(states.at(-1)!.payments.some(({ guest }) => guest === id)).toBe(true)
    expect(states.at(-1)!.keys[room]).toBe("rack")
  })

  it("gives in after a night too, if somebody kept them in a talk until then", () => {
    const morning = at(holding, 2 * DAY + 6 * HOUR)
    expect(guestIn(step(morning))?.wontLeave).toBe("gaveIn")
  })

  it("doesn't mind who comes in", () => {
    const outside = world.guestRooms[room].hallwayEntrance
    const visited = step(besideThem(step(withAnnAt(holding, outside))))
    expect(guestIn(visited)?.disturbed).toBeUndefined()
    expect(guestIn(visited)?.doing).toBe("working")
  })

  it("is saved, and is a state that can be", () => {
    for (const state of [before.at(-60)!, holding]) {
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    }
  })
})
