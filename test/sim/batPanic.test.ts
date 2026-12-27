import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bringBat } from "@/src/sim/bat"
import { isInBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { doorOf, isBoardedUp } from "@/src/sim/doors"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, UP_ALL_NIGHT } from "./saturday"
import { guestOf, PRESS, withGuest } from "./states"

/*
 * What the guest does in whose room there is a bat, and what others do who see it.
 */

const { stepsPerSecond: SECOND, unitsPerTile: TILE } = CONFIG
const NIGHT = DAY + HOUR
const night = at(fridayNight(world), NIGHT)
const { id: ID, room: ROOM } = night.guests.find(({ wasHere }) => wasHere)!
const DOOR = doorOf(world, ROOM!)!.id
const { hallwayEntrance: FRONT, guestDestination: INSIDE } =
  world.guestRooms[ROOM!]
const HALLWAY = roomAt(world, FRONT)

const withBatAt = (
  state: GameState,
  place: Place,
  dark: readonly string[] = [],
): GameState => {
  const { bat } = state.bat ? state : bringBat(world, state, CONFIG)
  // It hangs there for as long as a test goes on.
  const { way: _, flees: __, ...flies } = bat!.flies
  void [_, __]
  return {
    ...state,
    bat: { ...bat!, dark, flies: { ...flies, place, sits: 1 } },
  }
}
const start: GameState = withBatAt(night, INSIDE)
const guestIn = (state: GameState): Guest => guestOf(state, ID)
const until = (
  from: GameState,
  isSo: (state: GameState) => boolean,
  seconds = 30,
  change = (state: GameState) => state,
) => {
  const states = [from]
  for (let i = 0; !isSo(states.at(-1)!); i += 1) {
    if (i > seconds * SECOND) throw new Error("It never came to that")
    states.push(tick(world, change(states.at(-1)!), {}, UP_ALL_NIGHT))
  }
  return states
}
const isOut = (state: GameState) =>
  roomAt(world, guestIn(state).place) === HALLWAY
/** From their bed into the hallway. */
const fleeing = until(start, isOut)
const out = fleeing.at(-1)!

describe("a guest with a bat in their room", () => {
  it("wakes, runs out into the hallway screaming, and leaves the door open", () => {
    expect(isInBed(guestIn(start))).toBe(true)
    expect(guestIn(out).doing).toBe("panics")
    expect(out.doors[DOOR]).toBe(true)
    const line = guestIn(out).says!.line
    expect(DIALOGUE[line].isPanicked).toBe(true)
    expect(fleeing.some((s) => guestIn(s).says?.line === "bat")).toBe(true)
  })

  it("is in a state that can be saved, all the way", () => {
    for (const state of fleeing) expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(out), { world })
    expect(read).toMatchObject({ ok: true })
  })

  it("won't go back while it is in there, however late it is", () => {
    const stays = (state: GameState) => withBatAt(state, INSIDE)
    const { lasts } = CONFIG.bat.fear
    const later = until(
      ...([
        out,
        (s: GameState) => s.step - out.step > stepsIn(lasts, CONFIG),
        120,
      ] as const),
      stays,
    ).at(-1)!
    expect(isOut(later)).toBe(true)
    expect(guestIn(later).doing).toBe("trembles")
  })

  it("tells a player who presses at them what a bat goes for", () => {
    const { place } = guestIn(out)
    const ann = { ...out.players[0], place: { ...place, y: place.y + 1 } }
    const asked = tick(
      world,
      { ...out, players: [ann] },
      { ann: PRESS },
      UP_ALL_NIGHT,
    )
    expect(guestIn(asked).says?.line).toBe("putOutTheLight")
  })

  it("runs home once it is out, shuts the door, and goes on with their night", () => {
    const FAR = { x: FRONT.x - 8 * TILE, y: FRONT.y }
    const gone = (state: GameState) => withBatAt(state, FAR, [ROOM!])
    const home = until(out, (s) => guestIn(s).doing === "calmsDown", 30, gone)
    const calm = home.at(-1)!
    expect(calm.doors[DOOR]).toBe(false)
    expect(roomAt(world, guestIn(calm).place)).toBe(ROOM)
    expect(["batOut", "batOutAtOnce"]).toContain(guestIn(calm).says?.line)
    const abed = until(calm, (s) => isInBed(guestIn(s)), 30, gone).at(-1)!
    expect(stateOf(abed, world)).toBe(abed)
    expect(stayOf(guestIn(abed))!.reasons).toContain("batOutAtOnce")
  })

  it("goes home as well once it is gone by itself", () => {
    const home = until({ ...out, bat: null }, (s) => isInBed(guestIn(s)))
    expect(home.at(-1)!.doors[DOOR]).toBe(false)
  })

  it("is frightened again if it is driven back in", () => {
    const home = until({ ...out, bat: null }, (s) => isInBed(guestIn(s)))
    const again = until(withBatAt(home.at(-1)!, INSIDE), isOut)
    expect(guestIn(again.at(-1)!).doing).toBe("panics")
  })
})

describe("what a bat costs", () => {
  const starsWith = (bat: Guest["bat"]) =>
    stayOf(guestOf(withGuest(night, ID, { bat }), ID))!
  const { fear } = CONFIG.bat

  it("is nothing at first, then a star, and in the end another", () => {
    const [soon, late, later] = [
      ...[fear.atOnceMinutes, fear.costsAfter, fear.costsMoreAfter],
    ].map((minutes) => starsWith({ steps: stepsIn(minutes, CONFIG) }))
    expect(soon.reasons).not.toContain("bat")
    expect(late.reasons).toContain("bat")
    expect(late.stars).toBe(soon.stars + CONFIG.stars.bat)
    expect(later.stars).toBe(soon.stars + 2 * CONFIG.stars.bat)
  })

  it("pleases them if it was out at once", () => {
    const soon = { steps: stepsIn(fear.atOnceMinutes, CONFIG), outAt: 5 }
    expect(starsWith(soon).reasons).toContain("batOutAtOnce")
    const late = { steps: stepsIn(fear.atOnceMinutes + 1, CONFIG), outAt: 5 }
    expect(starsWith(late).reasons).not.toContain("batOutAtOnce")
  })
})

describe("others who see it", () => {
  it("shriek once, which drives it back", () => {
    const place = { x: FRONT.x + 2 * TILE, y: FRONT.y }
    const other = night.guests.find(({ id }) => id !== ID)!
    const { doing: _, abed: __, ...up } = other
    void [_, __]
    const guest: Guest = {
      ...{ ...up, plan: "goOut", place },
      tired: { ...other.tired, isFalling: false },
    }
    const passes: GameState = {
      ...withBatAt(start, FRONT),
      guests: [guest],
      doors: { ...start.doors, [DOOR]: true },
    }
    const states = until(passes, (s) => s.step > passes.step + 2 * SECOND)
    const shrieks = states.filter(
      ({ step, guests }) =>
        guests[0]?.says?.line === "sawBat" && guests[0].says.since === step,
    )
    expect(shrieks).toHaveLength(1)
    expect(states.some(({ bat }) => bat!.flies.flees)).toBe(true)
  })
})

describe("one player alone", () => {
  /** Puts out the lamps of a room, from somewhere they reach, a while from now. */
  const putOut = (state: GameState, room: string, seconds: number) => {
    const waited = until(
      ...([
        state,
        (s: GameState) => s.step >= state.step + seconds * SECOND,
      ] as const),
    ).at(-1)!
    const lamp = world.rooms[room].lamps.at(-1)!
    const place = { x: lamp.x, y: lamp.y + CONFIG.playerHalfSize + 1 }
    const ann = { ...waited.players[0], place }
    const there = { ...waited, players: [ann] }
    const out = tick(world, there, { ann: PRESS }, UP_ALL_NIGHT)
    expect(out.bat!.dark).toContain(room)
    return out
  }
  const roomOfBat = ({ bat }: GameState) =>
    bat && roomAt(world, bat.flies.place)

  it("leads it out of the front door, in the time that there is", () => {
    const LOBBY = roomAt(world, world.desk)
    const begun = bringBat(world, night, CONFIG)
    const room = roomOfBat(begun)!
    const { id } = begun.guests.find((guest) => guest.room === room)!
    const fled = until(begun, (s) => s.doors[doorOf(world, room)!.id]).at(-1)!
    // They have to come up from the lobby first.
    const lampsOut = putOut(fled, room, 15)
    const inHall = until(lampsOut, (s) => roomOfBat(s) === HALLWAY).at(-1)!
    const isOpen = world.rooms[LOBBY].doors
      .filter(({ to }) => to.room !== "manager-room")
      .filter(({ id }) => !isBoardedUp(world, inHall, id, CONFIG))
      .map((door) => [door.id, true] as const)
    const ways = { ...inHall.doors, ...Object.fromEntries(isOpen) }
    const hallOut = putOut({ ...inHall, doors: ways }, HALLWAY, 12)
    const inLobby = until(hallOut, (s) => roomOfBat(s) === LOBBY).at(-1)!
    const lobbyOut = putOut(inLobby, LOBBY, 12)
    const end = until(lobbyOut, ({ bat }) => bat === null).at(-1)!
    expect(end.players[0].said?.choice).toBe("andStayOut")
    const guest = guestOf(end, id)
    expect(stayOf(guest)!.reasons).toContain("batOutAtOnce")
    const { lasts } = CONFIG.bat
    expect(end.step - begun.step).toBeLessThan(stepsIn(lasts, CONFIG) / 2)
  })
})
