import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { swapPlayers } from "@/src/save/swap"
import { bedOf, isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doorTapOf } from "@/src/sim/doors"
import { bedNight } from "./bedNight"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { wokenBy } from "@/src/sim/singing"
import { happinessOf, reasonsOf } from "@/src/sim/stays"
import type { BrokenBed, GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { whereItGoes } from "@/src/sim/whereTo"
import {
  distance,
  middleOf,
  placeOf,
  roomAt,
  type Place,
} from "@/src/sim/world"
import { at, DAY } from "./saturday"
import { TAP, guestOf, playerOf, withGuest } from "./states"

const { brokenBed: rules } = CONFIG
const SPARE = world.rooms["supply-closet"].markers["spare-bed"]
const ENTRANCE = world.rooms["supply-closet"].markers.entrance
/** In reach of it. */
const BY_SPARE = { ...SPARE, x: SPARE.x + CONFIG.unitsPerTile }

/** The night of the event, up to the step in which the bed breaks. */
const broken = (
  players: readonly string[] = ["ann"],
  seed = 1,
  change: (state: GameState) => GameState = (state) => state,
): GameState => {
  let state = change(bedNight(world, { seed, players }))
  for (let i = 0; !state.brokenBed; i += 1) {
    if (i > stepsIn(60, CONFIG)) throw new Error("No bed breaks")
    state = tick(world, state, {})
  }
  return state
}
const placed = (
  state: GameState,
  places: Readonly<Record<string, Place>>,
): GameState => ({
  ...state,
  players: state.players.map((each) => ({
    ...each,
    place: places[each.id] ?? each.place,
  })),
})
const owner = (start: GameState, state: GameState): Guest =>
  guestOf(state, start.brokenBed!.guest)
const bedIn = (state: GameState) => bedOf(world, state.brokenBed!.room)!

/** What to press to get from one place to the next in a straight line. */
const towards = (from: Place, to: Place): PlayerInput => {
  const sign = (by: number) =>
    Math.abs(by) < CONFIG.playerSpeed ? 0 : (Math.sign(by) as -1 | 0 | 1)
  return { ...NO_INPUT, moveX: sign(to.x - from.x), moveY: sign(to.y - from.y) }
}
/** The places on the way from the closet to the broken bed: before and behind each door. */
const wayFor = (state: GameState): readonly Place[] => {
  const { room } = state.brokenBed!
  const { hallwayEntrance } = world.guestRooms[room]
  const [closetDoor] = world.rooms["supply-closet"].doors
  const bed = bedIn(state)
  return [
    ENTRANCE,
    placeOf(world.rooms, closetDoor.to),
    hallwayEntrance,
    world.rooms[room].markers.entrance,
    middleOf(bed),
  ]
}
/** What players press who carry or drag the bed there. */
const haulers = (start: GameState) => {
  const way = wayFor(start)
  const reached: Record<string, number> = {}
  return (state: GameState, id: string): PlayerInput => {
    const { place } = playerOf(state, id)
    if (!state.brokenBed) return NO_INPUT
    const { tap } = interactionsOf(world, state, playerOf(state, id), CONFIG)
    if (tap?.kind === "holdBed" || tap?.kind === "door") return TAP
    if (!state.brokenBed.heldBy.includes(id)) return NO_INPUT
    const at = reached[id] ?? 0
    const next = way[Math.min(at, way.length - 1)]
    if (distance(place, next) < 2 * CONFIG.playerSpeed) reached[id] = at + 1
    return towards(place, next)
  }
}
const play = (
  start: GameState,
  inputs: (state: GameState) => Inputs,
  isSo: (state: GameState) => boolean,
  most = stepsIn(rules.atMost, CONFIG),
) => {
  const states = [start]
  for (let i = 0; !isSo(states.at(-1)!); i += 1) {
    if (i > most) throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
const isMended = ({ brokenBed }: GameState) => brokenBed === null

describe("a bed that breaks", () => {
  it("does so right before midnight, under somebody who shouts of it", () => {
    const state = broken()
    const { brokenBed } = state
    const { at: midnight } = CONFIG.bedtime.falls
    const minutes = minutesIntoDay(timeOf(state, CONFIG), CONFIG)
    expect(minutes).toBeLessThan(midnight)
    expect(minutes).toBeGreaterThan(midnight - 3)
    const guest = owner(state, state)
    expect(guest.room).toBe(brokenBed!.room)
    expect(guest.says?.line).toBe("bedBroke")
    expect(brokenBed!.spare).toEqual(SPARE)
    expect(brokenBed!.heldBy).toEqual([])
    expect(stateOf(state, world)).toBe(state)
  })

  it("waits for somebody to be in bed, but not for long", () => {
    const night = bedNight(world, { seed: 1, players: ["ann"] })
    const { guests, keys } = night
    const onRack = Object.keys(keys).map((room) => [room, "rack"] as const)
    let state: GameState = {
      ...{ ...night, guests: [], keys: Object.fromEntries(onRack) },
    }
    for (let i = 0; i < stepsIn(20, CONFIG); i += 1)
      state = tick(world, state, {})
    expect(state.brokenBed).toBeNull()
    expect(state.bedWaits).toBeGreaterThan(timeOf(state, CONFIG))
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toEqual({ ok: true, state })
    const back = { ...state, guests, keys }
    const breaks = tick(world, back, {})
    expect(breaks.brokenBed).not.toBeNull()
    expect(breaks.bedWaits).toBeUndefined()
    const late = tick(world, at(back, state.bedWaits! + 1), {})
    expect(late.brokenBed).toBeNull()
    expect(late.bedWaits).toBeUndefined()
  })

  it.each([1, 2, 3])(
    "can be tried out from right before it: game %i",
    (seed) => {
      const options = { seed, players: ["ann"], event: "broken-bed" }
      let state = laterDay(world, options)
      expect(stateOf(state, world)).toBe(state)
      expect(state.brokenBed).toBeNull()
      for (let i = 0; !state.brokenBed; i += 1) {
        if (i > stepsIn(20, CONFIG)) throw new Error("No bed breaks")
        state = tick(world, state, {})
      }
    },
  )

  it("gets players out of bed who sleep through the night", () => {
    const state = broken(["ann"], 1, (start) => ({
      ...start,
      players: start.players.map((each) => ({
        ...each,
        inBed: start.troubles.day,
      })),
    }))
    expect(playerOf(state).inBed).toBeUndefined()
  })

  it("keeps its guest up, who minds nobody coming in", () => {
    const start = broken()
    const { room } = start.brokenBed!
    const door = world.rooms[room].markers.entrance
    let state = placed(start, { ann: door })
    for (let i = 0; i < stepsIn(30, CONFIG); i += 1)
      state = tick(world, state, {})
    const guest = owner(start, state)
    expect(isAsleep(guest)).toBe(false)
    expect(guest.disturbed).toBeUndefined()
    expect(guest.woken).toBe(owner(start, start).woken)
  })
})

describe("the spare bed", () => {
  it("is taken hold of and let go of with E", () => {
    let state = placed(broken(), { ann: BY_SPARE })
    expect(interactionsOf(world, state, playerOf(state), CONFIG).tap).toEqual({
      kind: "holdBed",
    })
    state = tick(world, state, { ann: TAP })
    expect(state.brokenBed!.heldBy).toEqual(["ann"])
    expect(stateOf(state, world)).toBe(state)
    state = tick(world, state, { ann: TAP })
    expect(state.brokenBed!.heldBy).toEqual([])
  })

  it("is held by nobody with something in hand", () => {
    const start = placed(broken(), { ann: BY_SPARE })
    const id = Object.keys(start.litter)[0]
    const litter = {
      ...start.litter,
      [id]: { kind: "carried", by: "ann" } as const,
    }
    const { tap } = interactionsOf(
      ...([world, { ...start, litter }, playerOf(start), CONFIG] as const),
    )
    expect(tap?.kind).not.toBe("holdBed")
  })

  it("is dragged to the room by one, slowly, and mends all", () => {
    const start = placed(broken(), { ann: BY_SPARE })
    const hauling = haulers(start)
    const states = play(start, (s) => ({ ann: hauling(s, "ann") }), isMended)
    const end = states.at(-1)!
    const guest = owner(start, end)
    expect(guest.says?.line).toBe("bedIsHere")
    expect(guest.newBed?.came).toBe("soon")
    expect(reasonsOf(guest, CONFIG)).toContain("newBedSoon")
    for (const state of states.filter((_, i) => i % 20 === 0))
      expect(stateOf(state, world)).toBe(state)
    expect(stateOf(end, world)).toBe(end)
  })

  it("is carried by two, a lot faster", () => {
    const both = ["ann", "bob"]
    const stepsFor = (places: Readonly<Record<string, Place>>) => {
      const start = placed(broken(both), places)
      const hauling = haulers(start)
      return play(
        start,
        (s) => ({ ann: hauling(s, "ann"), bob: hauling(s, "bob") }),
        isMended,
      ).length
    }
    const beside = { ...BY_SPARE, x: BY_SPARE.x + 1000 }
    const far = world.rooms["manager-room"].markers["by-desk"]
    const together = stepsFor({ ann: BY_SPARE, bob: beside })
    expect(together).toBeLessThan(0.7 * stepsFor({ ann: BY_SPARE, bob: far }))
  })

  it("stays with who holds it, and never gets out of their reach", () => {
    const start = placed(broken(), { ann: BY_SPARE })
    let state = tick(world, start, { ann: TAP })
    for (const [moveX, moveY] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const)
      for (let i = 0; i < 60; i += 1) {
        state = tick(world, state, { ann: { ...NO_INPUT, moveX, moveY } })
        const { spare, heldBy } = state.brokenBed!
        expect(heldBy).toEqual(["ann"])
        expect(distance(spare, playerOf(state).place)).toBeLessThanOrEqual(
          rules.grip,
        )
      }
  })

  it("is let go of by who leaves", () => {
    const start = placed(broken(["ann", "bob"]), { ann: BY_SPARE })
    let state = tick(world, start, { ann: TAP })
    state = tick(world, state, { ann: { ...NO_INPUT, away: "briefly" } })
    state = tick(world, state, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(state.brokenBed!.heldBy).toEqual([])
  })

  it("has no door shut on it", () => {
    const start = broken()
    const door = world.rooms["supply-closet"].doors[0]
    const inside = { ...middleOf(door.doorway!) }
    const tapWith = (spare: Place) => {
      const state: GameState = {
        ...placed(start, { ann: ENTRANCE }),
        doors: { ...start.doors, [door.id]: true },
        brokenBed: { ...start.brokenBed!, spare },
      }
      return interactionsOf(world, state, playerOf(state), CONFIG).tap
    }
    const shuts = { kind: "door", door: door.id }
    expect(tapWith(SPARE)).toMatchObject(shuts)
    expect(tapWith(inside)).not.toMatchObject(shuts)
  })

  it("can wake those whom one drags it past, but not if two carry it", () => {
    const wokenBy = (heldBy: readonly string[]) =>
      Array.from({ length: 12 }, (_, seed) => {
        const start = broken(["ann", "bob"], seed)
        const other = start.guests.find(
          (each) =>
            each.id !== start.brokenBed!.guest && isAsleep(each) && each.room,
        )!
        const { x, y } = world.guestRooms[other.room!].hallwayEntrance
        const from = { x: x - 2 * CONFIG.unitsPerTile, y }
        let state: GameState = {
          ...placed(start, { ann: from, bob: from }),
          brokenBed: { ...start.brokenBed!, spare: from, heldBy },
        }
        const go = { ...NO_INPUT, moveX: 1 } as const
        for (let i = 0; i < 60; i += 1)
          state = tick(world, state, { ann: go, bob: go })
        return guestOf(state, other.id)
      }).filter(({ woken = 0 }) => woken > 0)
    const woken = wokenBy(["ann"])
    expect(woken.length).toBeGreaterThan(0)
    expect(woken[0].says?.line).toBe("whatIsThatNoise")
    expect(wokenBy(["ann", "bob"])).toEqual([])
  })
})

describe("where the spare bed goes", () => {
  const whereFor = (state: GameState) =>
    whereItGoes(world, state, playerOf(state), CONFIG)

  it("glows for who has hold of it, or else the door towards there", () => {
    const start = broken()
    const { room, spare } = start.brokenBed!
    const held = { ...start.brokenBed!, heldBy: ["ann"] }
    const inCloset = { ...placed(start, { ann: spare }), brokenBed: held }
    const [closetDoor] = world.rooms["supply-closet"].doors
    expect(whereFor(inCloset)).toEqual({ goals: [], door: closetDoor.id })
    const { guestDestination } = world.guestRooms[room]
    expect(whereFor(placed(inCloset, { ann: guestDestination }))).toEqual({
      ...{ goals: [{ kind: "bed", id: bedIn(start).id }], door: null },
    })
  })

  it("shows who has empty hands the door towards it", () => {
    const start = broken()
    const { room } = start.brokenBed!
    const { hallwayEntrance } = world.guestRooms[room]
    const [closetDoor] = world.rooms["supply-closet"].doors
    expect(whereFor(placed(start, { ann: hallwayEntrance })).door).toBe(
      closetDoor.id,
    )
  })
})

describe("with no new bed", () => {
  it("its guest takes the manager's in the end, and goes home in the morning", () => {
    const start = broken()
    const isTaken = ({ brokenBed }: GameState) => brokenBed?.takes === true
    const gone = play(start, () => ({}), isTaken, stepsIn(rules.atMost, CONFIG))
    expect(owner(start, gone.at(-1)!).says?.line).toBe("takesYourBed")
    expect(stateOf(gone.at(-1)!, world)).toBe(gone.at(-1))
    const there = play(
      gone.at(-1)!,
      () => ({}),
      (s) => isAsleep(owner(start, s)),
    )
    const sleeps = owner(start, there.at(-1)!)
    expect(roomAt(world, sleeps.place)).toBe("manager-room")
    const states = play(there.at(-1)!, () => ({}), isMended, 20 * 60 * 20)
    const end = states.at(-1)!
    const home = play(
      end,
      () => ({}),
      (s) => owner(start, s).plan === "stay",
    ).at(-1)!
    expect(roomAt(world, owner(start, home).place)).toBe(start.brokenBed!.room)
    const guest = owner(start, home)
    expect(reasonsOf(guest, CONFIG)).toContain("noNewBed")
    expect(happinessOf(guest)).toBeLessThan(happinessOf(owner(start, start)))
    for (const state of [...there, ...states].filter((_, i) => i % 50 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("has its guest sleep on in the manager's through what wakes others there", () => {
    const start = broken()
    const there = play(
      start,
      () => ({}),
      (state) => {
        const { plan, doing } = owner(start, state)
        return plan === "takesBed" && doing === "sleeping"
      },
      stepsIn(2 * rules.atMost, CONFIG),
    ).at(-1)!
    const { step } = there
    const guest = owner(start, there)
    const woken = withGuest(
      ...([there, guest.id] as const),
      wokenBy("heardSinging", guest, false, step),
    )
    const next = tick(world, woken, {})
    expect(owner(start, next).doing).toBe("sleeping")
    // They have heard it, and mind it.
    expect(owner(start, next).heardSinging).toBe(true)
    expect(stateOf(next, world)).toBe(next)
  })

  it("has its guest wait for the breakfast that they ordered all the same", () => {
    const start = broken()
    const { id } = owner(start, start)
    const by = (CONFIG.troubles.fromDay + 1) * DAY + CONFIG.breakfast.by.to
    const ordered: GameState = {
      ...withGuest(start, id, { breakfast: { what: "toast", by } }),
      ...{ innOwns: ["kitchen"], kitchen: { opensOn: 0 } },
    }
    const isBack = (state: GameState) =>
      state.brokenBed === null && owner(start, state).plan === "stay"
    const states = play(ordered, () => ({}), isBack, 20 * 60 * 20)
    expect(states.some(({ brokenBed }) => brokenBed?.takes)).toBe(true)
    expect(owner(start, states.at(-1)!).breakfast).toBeDefined()
    for (const state of states.filter((_, i) => i % 50 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("leaves no spare bed in the way of a door that it stood in", () => {
    const start = broken()
    const door = world.rooms["supply-closet"].doors[0]
    const brokenBed = {
      ...{ ...start.brokenBed!, spare: middleOf(door.doorway!) },
    }
    const open = { ...start, doors: { ...start.doors, [door.id]: true } }
    const tapWith = (more: Partial<BrokenBed>) =>
      doorTapOf(
        world,
        door,
        { ...open, brokenBed: { ...brokenBed, ...more } },
        CONFIG,
      )
    expect(tapWith({})).toBeNull()
    expect(tapWith({ takes: true })).toMatchObject({ opens: false })
  })

  it("waits a little longer for who is on the way with one", () => {
    const start = broken()
    const held: GameState = {
      ...placed(start, { ann: SPARE }),
      brokenBed: { ...start.brokenBed!, heldBy: ["ann"] },
    }
    let state = held
    for (let i = 0; i < stepsIn(rules.lasts + 5, CONFIG); i += 1)
      state = tick(world, state, {})
    expect(state.brokenBed!.takes).toBeUndefined()
    for (let i = 0; i < stepsIn(rules.atMost - rules.lasts, CONFIG); i += 1)
      state = tick(world, state, {})
    expect(state.brokenBed!.takes).toBe(true)
  })

  it("leaves players the daybed, so that the night can go by", () => {
    const start = broken(["ann", "bob"])
    let state = play(
      start,
      () => ({}),
      (s) => s.brokenBed?.takes === true,
    ).at(-1)!
    const { markers } = world.rooms["manager-room"]
    state = placed(state, {
      ann: markers["by-daybed"],
      bob: markers["by-daybed"],
    })
    state = tick(world, state, { ann: TAP, bob: TAP })
    expect(state.players.map(({ inBed }) => inBed !== undefined)).toEqual([
      ...[true, true],
    ])
  })
})

it("is over by the morning, with a new bed or without, and the day goes on", () => {
  const start = placed(broken(), { ann: BY_SPARE })
  const { guest: id } = start.brokenBed!
  const hauling = haulers(start)
  const mended = play(start, (s) => ({ ann: hauling(s, "ann") }), isMended).at(
    -1,
  )!
  for (const first of [mended, start]) {
    let state = first
    for (let i = 0; i < stepsIn(10 * 60, CONFIG); i += 1) {
      state = tick(world, state, {})
      if (i % 25 === 0) expect(stateOf(state, world)).toBe(state)
      if (first === mended && i === stepsIn(20, CONFIG))
        expect(isAsleep(guestOf(state, id))).toBe(true)
    }
    expect(state.brokenBed).toBeNull()
    expect(guestOf(state, id).plan).not.toBe("takesBed")
    expect(guestOf(state, id).woken).toBeUndefined()
  }
})

it("is kept by a save, and by one with the players the other way round", () => {
  const start = broken(["ann", "bob"])
  const state: GameState = {
    ...placed(start, { ann: SPARE }),
    brokenBed: { ...start.brokenBed!, heldBy: ["ann"] },
  }
  const read = readSave(writeSave(state), { world })
  expect(read).toMatchObject({
    ok: true,
    state: { brokenBed: state.brokenBed },
  })
  expect(swapPlayers(state).brokenBed!.heldBy).toEqual(["bob"])
})

it("comes out of a save clear of what stands where it was by now", () => {
  const start = broken(["ann"])
  const [piece] = world.rooms[world.cellar!].junk!
  const state: GameState = {
    ...start,
    brokenBed: { ...start.brokenBed!, spare: middleOf(piece) },
  }
  const read = readSave(writeSave(state), { world })
  if (!read.ok) throw new Error(read.problem)
  const { spare } = read.state.brokenBed!
  expect(roomAt(world, spare)).toBe(world.cellar)
  expect(isStuckIn(world, read.state.doors, spare, CONFIG)).toBe(false)
})
