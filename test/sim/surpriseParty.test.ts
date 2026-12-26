import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { wayToBed } from "@/src/sim/beds"
import type { Inputs } from "@/src/shared/sim/input"
import { stepsIn } from "@/src/sim/clock"
import { interactionsOf } from "@/src/sim/interaction"
import { laterDay } from "@/src/sim/laterDay"
import { moneyOf } from "@/src/sim/money"
import { isPowerOut, isPulled } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import { seatWith } from "@/src/sim/seats"
import type { GameState, Guest, Party } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { awaitParty, startParty } from "@/src/sim/surpriseParty"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { withHelenIn } from "./helenSits"
import { at, DAY, fridayNight, HOUR } from "./saturday"
import { guestOf, TAP } from "./states"
import { atEase, awakeSince, outOfBed } from "./tired"

const rules = CONFIG.surpriseParty
const LOBBY = roomAt(world, world.desk)
const SUNDAY = 2
const NOW = SUNDAY * DAY + 15 * HOUR

/** A guest who has read in bed for a while, and stays for days. */
const reading = (guest: Guest, doors: GameState["doors"]): Guest => {
  const { craving: _, hungover: __, ...awake } = outOfBed(guest)
  void [_, __]
  const room = guest.room!
  const spot = world.guestRooms[room].guestDestination
  return {
    ...{ ...awake, ...awakeSince(NOW - 6 * HOUR), ...atEase },
    ...{ purpose: "rest", doing: "reading", plan: "stay" },
    place: wayToBed(world, doors, room, spot, CONFIG)!.down,
    ...{ cameOn: 0, checksOut: SUNDAY + 3, decided: SUNDAY, walked: true },
    busyUntil: NOW + 5 * HOUR,
  }
}

/** Sunday afternoon, with one guest, who is up in their room. */
const afternoon = (players = ["ann"]): GameState => {
  const night = at(fridayNight(world, { players }), NOW)
  const one = night.guests.find(({ room }) => room === "room-3")!
  return {
    ...{
      ...night,
      troubles: { random: 1, day: SUNDAY, due: [], seen: [] },
      guests: [reading(one, night.doors)],
    },
    maid: { random: 1, day: SUNDAY },
    phone: { ...night.phone, day: SUNDAY, calls: [] },
    keys: Object.fromEntries(
      Object.entries(night.keys).map(([room, holder]) => [
        room,
        room === one.room ? holder : "rack",
      ]),
    ),
  }
}
const begin = (state = afternoon()): GameState =>
  startParty(world, state, CONFIG)
const partyOf = ({ party }: GameState): Party => party!

const run = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: (state: GameState) => Inputs = () => ({}),
): GameState => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 3 * rules.latestSteps) throw new Error("It never came to that")
    state = tick(world, state, inputs(state))
  }
  return state
}
const steps = (start: GameState, count: number) =>
  run(start, ({ step }) => step >= start.step + count)

/** With the first player there. */
const standing = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((player, i) =>
    i === 0 ? { ...player, place } : player,
  ),
})
const tapAt = (state: GameState, place: Place) =>
  tick(world, standing(state, place), { ann: TAP })
const hintAt = (state: GameState, place: Place) => {
  const there = standing(state, place)
  return interactionsOf(world, there, there.players[0], CONFIG).tap
}

const byFuses = {
  x: middleOf(world.fuseBox!).x,
  y: world.fuseBox!.y + world.fuseBox!.height + CONFIG.playerHalfSize + 1,
}
const areAllIn = (state: GameState) =>
  partyOf(state).friends.every(
    ({ place, through }) => roomAt(world, place) === LOBBY && !through,
  )
const areAllHidden = (state: GameState) =>
  partyOf(state).friends.every(({ hid }) => hid !== undefined)

/** Tells each who isn't hidden to hide. */
const hideAll = (start: GameState): GameState => {
  let state = start
  for (const { id } of partyOf(start).friends) {
    const { place, hid } = partyOf(state).friends.find(
      (each) => each.id === id,
    )!
    if (hid === undefined) state = tapAt(state, place)
  }
  return run(state, areAllHidden)
}
const isOver = ({ party }: GameState) => party?.ends !== undefined
const isGone = ({ party }: GameState) => party === null

const came = run(begin(), areAllIn)

describe("a surprise party", () => {
  it("has friends come in from the street, for a guest who is up in their room", () => {
    const start = begin()
    const { friends, guest } = partyOf(start)
    expect(start.guests.map(({ id }) => id)).toContain(guest)
    expect(friends).toHaveLength(rules.friends)
    for (const { place } of friends) expect(place).toEqual(world.wayOut)
    const looks = [...start.guests, ...friends].map(({ look }) => look)
    expect(new Set(looks).size).toBe(looks.length)
    expect(stateOf(start, world)).toBe(start)
    expect(stateOf(came, world)).toBe(came)
    expect(areAllHidden(came)).toBe(false)
  })

  it("isn't held if nobody is there to be surprised", () => {
    const empty = { ...afternoon(), guests: [] }
    expect(startParty(world, empty, CONFIG)).toBe(empty)
  })

  it("has them say what they are there for, one after another", () => {
    const said = new Set<string>()
    run(came, ({ step, party }) => {
      for (const { says } of party!.friends) if (says) said.add(says.line)
      return step > came.step + 400
    })
    for (const line of ["itsABirthday", "needsToHide", "lightsMustGo"])
      expect(said).toContain(line)
  })

  it("has a friend hide who is told to, each in a place of their own", () => {
    const [first] = partyOf(came).friends
    expect(hintAt(came, first.place)?.kind).toBe("hideFriend")
    const hidden = hideAll(came)
    const spots = partyOf(hidden).friends.map(({ spot }) => spot)
    expect(new Set(spots).size).toBe(spots.length)
    for (const { spot, place } of partyOf(hidden).friends)
      expect(place).toEqual(seatWith(world, spot)!.beside)
    expect(stateOf(hidden, world)).toBe(hidden)
  })

  it("has a friend hide elsewhere than in the seat of somebody of a story", () => {
    const [{ place }] = partyOf(came).friends
    const spotIn = (state: GameState) =>
      partyOf(tapAt(state, place)).friends.flatMap(({ spot }) => spot ?? [])[0]
    const spot = spotIn(came)
    expect(spotIn(withHelenIn(came, spot))).not.toBe(spot)
  })

  it("has them get up again after a while in the light, but not in the dark", () => {
    const hidden = hideAll(came)
    const up = run(hidden, (state) => !areAllHidden(state))
    const again = partyOf(up).friends.find(({ hid }) => hid === undefined)!
    const down = tapAt(up, again.place)
    expect(
      partyOf(down).friends.find(({ id }) => id === again.id)!.hid,
    ).toBeDefined()
    const dark = tapAt(hidden, byFuses)
    const later = steps(dark, 2 * rules.giggles.from)
    expect(isOver(later) || areAllHidden(later)).toBe(true)
  })

  it("lets a player pull the fuses, only while the friends wait", () => {
    expect(hintAt(came, byFuses)).toEqual({ kind: "pullFuses" })
    expect(isPulled(tapAt(came, byFuses))).toBe(true)
    expect(hintAt(afternoon(), byFuses)).toBeNull()
    expect(hintAt(tapAt(came, byFuses), byFuses)).toBeNull()
  })

  it("has the guest come down after a while, and stop for who stalls them", () => {
    const { guest } = partyOf(came)
    const isComing = (state: GameState) =>
      guestOf(state, guest).plan === "goSit" && !guestOf(state, guest).through
    let state = run(came, isComing)
    expect(state.step).toBeGreaterThanOrEqual(
      partyOf(came).since + rules.prepSteps,
    )
    const { stalls } = rules
    for (let i = 0; i < stalls.most; i += 1) {
      state = run(state, (now) => {
        const { place } = guestOf(now, guest)
        return hintAt(now, place)?.kind === "keepTalking"
      })
      const { place } = guestOf(state, guest)
      const stalled = tapAt(state, place)
      expect(stalled.players[0].said).toBeDefined()
      expect(stateOf(stalled, world)).toBe(stalled)
      const held = steps(stalled, stalls.steps - 2)
      expect(guestOf(held, guest).place).toEqual(guestOf(stalled, guest).place)
      state = steps(held, 6)
      expect(guestOf(state, guest).place).not.toEqual(place)
    }
    expect(hintAt(state, guestOf(state, guest).place)?.kind).not.toBe(
      "keepTalking",
    )
  })

  it("is right in a save in each step in which the guest gets up for it", () => {
    const { guest } = partyOf(came)
    const isUp = (state: GameState) =>
      guestOf(state, guest).doing !== "reading" && state.step > came.step
    const before = run(came, ({ step }) => {
      return step >= partyOf(came).since + rules.prepSteps - 2
    })
    expect(isUp(before)).toBe(false)
    run(before, (state) => {
      expect(stateOf(state, world)).toBe(state)
      return isUp(state) && partyOf(state).comes === true
    })
  })

  /** All is ready, until it has been seen. */
  const surprised = run(tapAt(hideAll(came), byFuses), isOver)

  it("works if all are hidden in the dark: everybody is happy, and there is a tip", () => {
    const { guest, ends } = partyOf(surprised)
    expect(ends!.went).toBe("well")
    expect(isPowerOut(surprised)).toBe(false)
    expect(moneyOf(surprised) - moneyOf(came)).toBe(rules.tip)
    expect(guestOf(surprised, guest).goodParty).toBe(true)
    expect(happinessOf(guestOf(surprised, guest))).toBeGreaterThan(
      happinessOf(guestOf(came, guest)),
    )
    expect(stateOf(surprised, world)).toBe(surprised)
  })

  it("has nobody take the light for the surprise", () => {
    const { guest } = partyOf(surprised)
    const later = steps(surprised, CONFIG.stepsPerSecond)
    for (const { id, says } of later.guests)
      expect(says?.line).toBe(id === guest ? "isSurprised" : undefined)
  })

  it.each([
    ["nobody has done anything", came],
    ["it is dark, and they stand there", tapAt(came, byFuses)],
  ])("is ruined if %s as the guest comes in", (_, start) => {
    const seen = run(start, isOver)
    const { guest, ends } = partyOf(seen)
    expect(ends!.went).toBe("badly")
    expect(isPowerOut(seen)).toBe(false)
    expect(moneyOf(seen)).toBe(moneyOf(came))
    expect(guestOf(seen, guest).partySpoiled).toBe(true)
    expect(happinessOf(guestOf(seen, guest))).toBeLessThan(
      happinessOf(guestOf(came, guest)),
    )
    expect(stateOf(seen, world)).toBe(seen)
  })

  it("ends with the friends off down the street, and the guest in a seat", () => {
    const { guest } = partyOf(surprised)
    run(surprised, (state) => guestOf(state, guest).plan === "sit")
    const gone = run(surprised, isGone)
    expect(stateOf(gone, world)).toBe(gone)
  })

  it("is called off if the guest never comes down, with the light back on", () => {
    const { guest } = partyOf(came)
    const kept = {
      ...tapAt(came, byFuses),
      guests: came.guests.filter(({ id }) => id !== guest),
    }
    const off = run(kept, isOver)
    expect(partyOf(off).ends!.went).toBe("off")
    expect(isPowerOut(off)).toBe(false)
    expect(run(off, isGone).party).toBeNull()
  })

  it("goes on from a save, wherever the inn has moved to on its map", () => {
    for (const state of [begin(), came, hideAll(came), surprised]) {
      const read = readSave(writeSave(state), { world })
      expect(read).toEqual({ ok: true, state })
      expect(writeSave(state)).not.toContain(
        `"x":${partyOf(state).friends[0].place.x},`,
      )
    }
  })

  it("must be of a guest and friends that there can be", () => {
    const party = partyOf(surprised)
    const [first, ...others] = party.friends
    for (const wrong of [
      { ...party, since: surprised.step + 1 },
      { ...party, friends: [{ ...first, spot: "throne" }, ...others] },
      { ...party, friends: [first, first] },
      { ...party, ends: { at: surprised.step + 1, went: "well" as const } },
    ])
      expect(stateOf({ ...surprised, party: wrong }, world)).toBeNull()
  })

  it("waits for a guest who can be surprised, comes once, and ends", () => {
    const { guests, ...others } = afternoon()
    const unwell = guests.map((guest) => ({
      ...guest,
      hungover: true as const,
    }))
    const start = { ...others, guests: unwell }
    const waits = steps(awaitParty(world, start, CONFIG), 100)
    expect(waits.party).toBeNull()
    expect(waits.partyWaits).not.toBeNull()
    const come = run({ ...waits, guests }, ({ party }) => party !== null)
    expect(come.partyWaits).toBeNull()
    expect(stateOf(come, world)).toBe(come)
    const left = run(come, isGone)
    run(left, ({ step, party }) => {
      expect(party).toBeNull()
      return step >= left.step + 1000
    })
  })

  it.each([1, 2, 3, 4, 5, 6])(
    "comes soon in any game made to try it out: seed %i",
    (seed) => {
      const event = "surprise-party"
      const start = laterDay(world, { seed, players: ["ann"], event })
      expect(start.party).toBeNull()
      expect(stateOf(start, world)).toBe(start)
      const come = run(start, ({ party }) => party !== null)
      const seconds = (come.step - start.step) / CONFIG.stepsPerSecond
      expect(seconds).toBeLessThan(60)
    },
  )

  it("is still to come in a save made as it begins", () => {
    const begun = awaitParty(world, afternoon(), CONFIG)
    expect(stateOf(begun, world)).toBe(begun)
    const read = readSave(writeSave(begun), { world })
    expect(read.ok && read.state.partyWaits).toBe(begun.partyWaits)
  })

  it("doesn't come any more if nobody can be surprised for long", () => {
    const { waits } = CONFIG.troubles.party
    const begun = awaitParty(world, { ...afternoon(), guests: [] }, CONFIG)
    const later = steps(begun, stepsIn(waits + 1, CONFIG))
    expect(later.party).toBeNull()
    expect(later.partyWaits).toBeNull()
  })
})
