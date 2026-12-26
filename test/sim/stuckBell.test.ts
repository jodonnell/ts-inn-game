import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { bellAreaOf, STUCK_BELL, stickBell } from "@/src/sim/stuckBell"
import { withAsked } from "@/src/sim/troubles"
import { middleOf, type Place } from "@/src/sim/world"
import { stayOf } from "@/src/sim/stays"
import { BELL_SHOUTS } from "@/src/sim/stuckBellHeard"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR, minutesOf, NOBODY_COMES } from "./saturday"
import { guestOf, HOLD, PRESS, withGuest } from "./states"
import { atEase, awakeSince, outOfBed } from "./tired"

const { stuckBell: rules } = CONFIG
const game = createGame(world, { seed: 1, players: ["ann", "bob"] })
const AWAY = middleOf(world.rooms["manager-room"].floors[0])
const quiet: GameState = at(
  {
    ...{ ...game, ...NOBODY_COMES, guests: [], mud: [] },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    // Drawn already
    troubles: { random: 0, day: 2, due: [], seen: [] },
    players: ["ann", "bob"].map((id) => ({ id, place: AWAY })),
  },
  2 * DAY + 12 * HOUR,
)
const withPlayer = (state: GameState, id: string, place: Place): GameState => ({
  ...state,
  players: state.players.map((each) =>
    each.id === id ? { ...each, place } : each,
  ),
})
const stuck = stickBell(withPlayer(quiet, "ann", world.desk))
/** So many steps, with these keys pressed from the second on. */
const goOn = (
  from: GameState,
  steps: number,
  held?: Readonly<Record<string, PlayerInput>>,
) => {
  let state = from
  for (let i = 0; i < steps; i += 1) state = frozenTick(world, state, held)
  return state
}
const holds = (from: GameState, steps: number, ids = ["ann"]) => {
  const all = (input: PlayerInput) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  return goOn(frozenTick(world, from, all(PRESS)), steps - 1, all(HOLD))
}
/** How many steps of holding it takes until the hold counts as work. */
const WORK_IN = CONFIG.tapSteps

describe("the bell of the desk that sticks", () => {
  it("is freed by who holds it still, from both sides of the desk", () => {
    const all = rules.goes * rules.goSteps + WORK_IN + 1
    const { behind } = world.counter!
    const { x } = middleOf(bellAreaOf(world)!)
    const inside = { x, y: behind.y + behind.height }
    for (const place of [world.desk, inside]) {
      const there = withPlayer(stuck, "ann", place)
      expect(holds(there, all / 2).bell).not.toBeNull()
      expect(holds(there, all).bell).toBeNull()
    }
  })

  it("keeps each go that was held to its end, and loses the one that wasn't", () => {
    const half = Math.floor(rules.goSteps / 2)
    const begun = holds(stuck, half)
    expect(begun.bell!.work).toBeGreaterThan(0)
    expect(goOn(begun, 1).bell!.work).toBeUndefined()
    const once = holds(stuck, rules.goSteps + half)
    expect(once.bell!.work).toBeGreaterThan(rules.goSteps)
    expect(goOn(once, 20).bell!.work).toBe(rules.goSteps)
  })

  it("isn't held still by who walks", () => {
    const walks = { ...HOLD, moveX: 1 } as const
    const begun = holds(stuck, WORK_IN + 5)
    expect(goOn(begun, 1, { ann: walks }).bell!.work).toBeUndefined()
  })

  it("isn't held by who talks to a guest", () => {
    const [ann] = stuck.players
    const holdOf = (player: typeof ann) =>
      interactionsOf(world, stuck, player, CONFIG).hold
    expect(holdOf(ann)?.id).toBe(STUCK_BELL)
    const talk = { guest: "gus", line: "checksOut", since: 0 } as const
    expect(holdOf({ ...ann, talk })?.id).not.toBe(STUCK_BELL)
  })

  it("is freed sooner by two", () => {
    const both = withPlayer(stuck, "bob", {
      ...world.desk,
      x: world.desk.x + CONFIG.unitsPerTile / 2,
    })
    const steps = (rules.goes * rules.goSteps) / 2 + WORK_IN + 1
    expect(holds(both, steps, ["ann", "bob"]).bell).toBeNull()
    expect(holds(both, steps).bell).not.toBeNull()
  })

  it("comes loose by itself in the end, with nobody there", () => {
    const { playFrom: _, ...left } = stuck
    void _
    const late = {
      ...{ ...left, playFrom: stuck.playFrom },
      bell: { since: stuck.step - rules.lasts + 2 },
    }
    expect(goOn(late, 1).bell).not.toBeNull()
    expect(goOn(late, 2).bell).toBeNull()
  })

  it("is kept by a save, which can't have one from later", () => {
    const begun = goOn(holds(stuck, rules.goSteps + 20), 1)
    for (const state of [stuck, begun]) {
      expect(stateOf(state, world)).toBe(state)
      const read = readSave(writeSave(state), { world })
      expect(read).toMatchObject({ ok: true, state: { bell: state.bell } })
    }
    for (const bell of [
      { since: stuck.step + 1 },
      { since: 0, work: 0 },
      { since: 0, work: rules.goes * rules.goSteps },
    ])
      expect(stateOf({ ...stuck, bell }, world)).toBeNull()
  })
})

describe("the day on which it sticks", () => {
  it("has it stick at that time", () => {
    const asked = withAsked(quiet, "stuck-bell", 2, CONFIG)
    const [{ at: sticks }] = asked.troubles.due
    const due = at(asked, sticks - 1)
    expect(due.bell).toBeNull()
    expect(stateOf(due, world)).toBe(due)
    expect(goOn(due, 20).bell).not.toBeNull()
  })
})

/** Somebody who reads in bed, in a room of the inn, with nothing else on their mind. */
const [{ id: GUEST, room: ROOM }] = game.guests.filter(({ wasHere }) => wasHere)
const noon = 2 * DAY + 12 * HOUR
const withReader = (state: GameState): GameState => {
  const {
    craving: _,
    purpose: __,
    worksHere: ___,
    ...guest
  } = outOfBed(guestOf(game, GUEST))
  void [_, __, ___]
  const reads: Guest = {
    ...{ ...guest, ...awakeSince(noon - 4 * HOUR), ...atEase },
    ...{ purpose: "rest", doing: "reading", busyUntil: noon + 9 * HOUR },
    ...{ cameOn: 1, checksOut: 5, decided: 2 },
  }
  return {
    ...{ ...state, guests: [reads] },
    keys: { ...state.keys, [ROOM!]: { kind: "guest", id: GUEST } as const },
  }
}
/** With every door open on the way from their bed to the bell, or none. */
const withDoors = (state: GameState, isOpen: boolean): GameState => ({
  ...state,
  doors: Object.fromEntries(Object.keys(state.doors).map((id) => [id, isOpen])),
})

describe("who hears it", () => {
  const start = withReader(stuck)
  const [once, twice] = rules.annoysAfter
  /** The guest a step after they have heard it for so long. */
  const after = (bellSteps: number, isOpen = true) =>
    guestOf(
      goOn(withDoors(withGuest(start, GUEST, { bellSteps }), isOpen), 1),
      GUEST,
    )

  it("is angrier the longer it goes on, up to a point", () => {
    expect(stateOf(start, world)).toBe(start)
    const starsAfter = (steps: number) => stayOf(after(steps))!.stars
    const [calm, cross, crosser] = [0, once, twice - 1].map(starsAfter)
    expect(cross).toBe(calm + CONFIG.stars.heardBell)
    expect(crosser).toBe(cross + CONFIG.stars.heardBell)
    expect(after(twice).bellSteps).toBe(twice)
    expect(stayOf(after(once))!.reasons).toContain("heardBell")
    expect(stayOf(after(0))!.reasons).not.toContain("heardBell")
  })

  it("is spared behind shut doors", () => {
    expect(after(5).bellSteps).toBe(6)
    expect(after(5, false).bellSteps).toBe(5)
  })

  it("hears nothing of it while it is held still", () => {
    const held = holds(withDoors(start, true), WORK_IN + 10)
    const before = guestOf(held, GUEST).bellSteps
    expect(guestOf(goOn(held, 5, { ann: HOLD }), GUEST).bellSteps).toBe(before)
  })

  it("shouts about it now and then, and no more once it is free", () => {
    const loud = goOn(withDoors(start, true), rules.firstShout)
    const { says } = guestOf(loud, GUEST)
    expect(BELL_SHOUTS).toContain(says?.line)
    const free = goOn({ ...loud, bell: null }, 8 * CONFIG.stepsPerSecond)
    expect(BELL_SHOUTS).not.toContain(guestOf(free, GUEST).says?.line)
  })
})

describe("who comes to the desk with a wish while it rings", () => {
  // Nobody is there to talk to them on their way.
  const alone = withReader(stickBell(quiet))
  const until = (from: GameState, isSo: (guest: Guest) => boolean) => {
    let state = from
    for (let i = 0; !isSo(guestOf(state, GUEST)); i += 1) {
      if (i > 100 * CONFIG.stepsPerSecond) throw new Error("It never came")
      state = frozenTick(world, state)
      if (i % 20 === 0) expect(stateOf(state, world)).toBe(state)
    }
    return state
  }
  const asking = until(alone, ({ plan }) => plan === "ask")
  /** Somebody at the bell, as the guest comes to stand there. */
  const met = withPlayer(asking, "ann", world.desk)

  it("comes down by themselves, one of them after another", () => {
    const { place, asks, wants } = guestOf(asking, GUEST)
    expect(place.y).toBe(world.desk.y)
    expect(asks).toBeDefined()
    expect(wants).toBeUndefined()
  })

  it("interrupts who holds it still, until they have an answer", () => {
    const interrupted = holds(met, 8 * CONFIG.stepsPerSecond)
    const [ann] = interrupted.players
    expect(ann.talk?.guest).toBe(GUEST)
    expect(interrupted.bell!.work).toBeUndefined()
    const { asks } = guestOf(met, GUEST)
    const { choices } = DIALOGUE[ann.talk!.line]
    const answers = { ...NO_INPUT, choice: choices[0].id }
    let state = goOn(interrupted, 1, { ann: answers })
    state = until(state, ({ plan }) => plan === "goUp")
    const guest = guestOf(state, GUEST)
    expect(guest.wants?.what).toBe(asks)
    expect(guest.asks).toBeUndefined()
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    expect(read).toMatchObject({ ok: true })
    // And is back in their room, wanting it still.
    const back = until(state, ({ plan }) => plan === "stay")
    expect(guestOf(back, GUEST).wants?.what).toBe(asks)
  })

  it("has a bin be as full as it gets once they say that it is", () => {
    const big = withGuest({ ...met, innOwns: ["biggerBins"] }, GUEST, {
      asks: "bin",
    })
    const talking = holds(big, 8 * CONFIG.stepsPerSecond)
    const { choices } = DIALOGUE[talking.players[0].talk!.line]
    const answers = { ...NO_INPUT, choice: choices[0].id }
    const state = goOn(talking, 1, { ann: answers })
    const said = until(state, ({ wants }) => wants !== undefined)
    expect(guestOf(said, GUEST).wants?.what).toBe("bin")
    expect(said.bins[ROOM!]).toBe(CONFIG.innShop.biggerBins.holds)
  })

  it("gives up if nobody comes, and goes back to their room", () => {
    const left = until(asking, ({ plan }) => plan === "goUp")
    expect(guestOf(left, GUEST).wants).toBeUndefined()
    expect(guestOf(left, GUEST).asks).toBeUndefined()
    expect(left.step - asking.step).toBeGreaterThan(CONFIG.stepsPerSecond * 20)
    until(left, ({ plan }) => plan === "stay")
  })

  it("doesn't come again at once after that", () => {
    let state = until(asking, ({ plan }) => plan === "goUp")
    state = until(state, ({ plan }) => plan === "stay")
    state = goOn(state, 2 * rules.asks.every)
    expect(guestOf(state, GUEST).asks).toBeUndefined()
  })

  it("comes over from a seat in the lobby too", () => {
    const [seat] = world.seats
    const sits = withGuest(alone, GUEST, {
      ...{ plan: "sit", doing: "sitting", seat: seat.id, place: seat.down },
    })
    expect(stateOf(sits, world)).toBe(sits)
    const there = until(sits, ({ plan }) => plan === "ask")
    expect(guestOf(there, GUEST).seat).toBeUndefined()
    // Sooner than anybody from upstairs
    expect(there.step).toBeLessThan(asking.step)
  })

  it("is neither the night porter nor who has the hiccups, from a seat", () => {
    const [seat] = world.seats
    const sits = withGuest(alone, GUEST, {
      ...{ plan: "sit", doing: "sitting", seat: seat.id, place: seat.down },
    })
    const { look } = CONFIG.named.edgar
    const hiccups = { until: noon + HOUR, seen: [] }
    for (const change of [{ named: "edgar" as const, look }, { hiccups }]) {
      const state = goOn(withGuest(sits, GUEST, change), 2 * rules.asks.every)
      expect(guestOf(state, GUEST).asks).toBeUndefined()
    }
  })

  it("doesn't come if they want something meanwhile that was asked for by phone", () => {
    const setsOff = until(alone, ({ asks }) => asks !== undefined)
    expect(guestOf(setsOff, GUEST).plan).toBe("stay")
    const wants = { what: "towel", since: setsOff.step } as const
    const calledAt = Math.floor(minutesOf(setsOff))
    let state = withGuest(setsOff, GUEST, { wants, calledAt })
    for (let i = 0; i < 2 * CONFIG.riseSteps; i += 1) {
      state = goOn(state, 1)
      expect(guestOf(state, GUEST).plan).toBe("stay")
      expect(stateOf(state, world)).toBe(state)
    }
    expect(guestOf(state, GUEST).asks).toBeUndefined()
  })

  it("doesn't come once it is free", () => {
    const free = goOn({ ...alone, bell: null }, 5 * CONFIG.stepsPerSecond)
    expect(guestOf(free, GUEST).asks).toBeUndefined()
  })
})
