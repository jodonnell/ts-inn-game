import { describe, expect, it } from "vitest"
import { UP_ALL_NIGHT } from "./saturday"
import { isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import { SONG, WOKEN_BY_NOISE } from "@/src/sim/singing"
import type { GameState, Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt, type Place } from "@/src/sim/world"
import { PASSED, partyNight, singerOf, SINGERS_ROOM, wakesBy } from "./party"
import { isSaidBy } from "@/src/sim/speech"
import { PRESS } from "./states"

/*
 * Whoever comes home from a party sings on their way to their room: see
 * singing.ts.
 */

const LOBBY = roomAt(world, world.desk)
const STREET = roomAt(world, world.wayOut!)
const roomOf = (state: GameState) => roomAt(world, singerOf(state).place)

/** Every state from one until the singer is in bed. */
const untilBed = (
  start: GameState,
  config: Config = UP_ALL_NIGHT,
): GameState[] => {
  const states = [start]
  while (!isAsleep(singerOf(states.at(-1)!))) {
    if (states.length > 2000) throw new Error("They never got to bed")
    states.push(tick(world, states.at(-1)!, {}, config))
  }
  return states
}
const saysIn = (states: readonly GameState[]) =>
  states
    .flatMap((state) => singerOf(state).says ?? [])
    .filter((says, i, all) => says.since !== all[i - 1]?.since)

const night = untilBed(partyNight(world), wakesBy(0))

describe("who comes home from a party", () => {
  it("sings from the front door to their own room, one line after another", () => {
    const sung = saysIn(night)
    const lines = sung.map(({ line }) => line)
    expect(lines.length).toBeGreaterThan(SONG.loudly.length)
    lines.forEach((line, i) =>
      expect(line).toBe(SONG.loudly[i % SONG.loudly.length]),
    )
    for (const line of SONG.loudly) expect(DIALOGUE[line].sung).toBeDefined()
    const first = night.find((state) => singerOf(state).says)!
    expect(roomOf(first)).toBe(LOBBY)
    // From one end to the other, but for a breath
    for (const state of night) {
      const isInside = ![STREET, SINGERS_ROOM].includes(roomOf(state))
      expect(singerOf(state).says !== undefined).toBe(isInside)
    }
    sung.slice(1).forEach(({ since }, i) => {
      const before = sung[i]
      expect(isSaidBy(before, since, CONFIG)).toBe(true)
      expect(since - before.since).toBeLessThan(10 * CONFIG.stepsPerSecond)
    })
  })

  it("is drunk only until they are in their room, and then goes to bed", () => {
    for (const state of night.slice(1)) {
      const { tipsy, plan, hungover } = singerOf(state)
      expect(tipsy !== undefined).toBe(
        plan === "comeBack" && roomOf(state) !== SINGERS_ROOM,
      )
      if (plan !== "out") expect(hungover).toBe(true)
    }
    expect(singerOf(night.at(-1)!)).toMatchObject({ plan: "stay", abed: true })
  })

  it("walks more slowly than others do, and faster than the day after", () => {
    const { speed } = CONFIG.singing
    expect(speed).toBeLessThan(CONFIG.guestSpeed)
    expect(speed).toBeGreaterThan(CONFIG.hangover.speed)
    const drunk = night.filter((state) => singerOf(state).tipsy)
    const steps = drunk.slice(1).map((state, i) => {
      const [was, is] = [drunk[i], state].map((each) => singerOf(each).place)
      return Math.hypot(is.x - was.x, is.y - was.y)
    })
    expect(Math.max(...steps)).toBeLessThan(speed + 2)
    expect(Math.max(...steps)).toBeGreaterThan(speed - 2)
  })

  it("isn't so after any other outing", () => {
    const start = partyNight(world)
    const guests = start.guests.map((guest): Guest => ({
      ...guest,
      ...(guest.plan === "out" && { purpose: "rest" }),
    }))
    for (const state of untilBed({ ...start, guests })) {
      const { tipsy, says } = singerOf(state)
      expect(tipsy).toBeUndefined()
      expect(says && DIALOGUE[says.line].sung).toBeUndefined()
    }
  })
})

const inRoom = ({ guests }: GameState, name: string) =>
  guests.find(({ room }) => room === name)!
const woken = (states: readonly GameState[], name: string) =>
  states.filter(
    (state, i) =>
      i > 0 &&
      isAsleep(inRoom(states[i - 1], name)) &&
      !isAsleep(inRoom(state, name)),
  )
/** The door of a guest room, in the hallway. */
const doorOf = (name: string) =>
  world.rooms.hallway.doors.find(({ to }) => to.room === name)!

describe("singing past the doors of others", () => {
  const loud = untilBed(partyNight(world), wakesBy(100))

  it("wakes each who is asleep, as they pass their door, who shouts and sleeps again", () => {
    for (const name of PASSED) {
      const [state, ...more] = woken(loud, name)
      expect(more).toEqual([])
      const { doing, says, abed, place } = inRoom(state, name)
      expect(doing).toEqual({ upset: 0 })
      expect(says?.since).toBe(state.step)
      expect(DIALOGUE[says!.line].isShouted).toBe(true)
      expect(abed).toBe(true)
      expect(place).toEqual(inRoom(loud[0], name).place)
      const { x, width } = doorOf(name)
      const off = Math.abs(singerOf(state).place.x - (x + width / 2))
      expect(off).toBeLessThanOrEqual(CONFIG.singing.speed)
      expect(isAsleep(inRoom(loud.at(-1)!, name))).toBe(true)
      expect(inRoom(loud.at(-1)!, name).says).toBeUndefined()
    }
  })

  it("costs a star, once a stay, and less than noise in their room", () => {
    const { heardSinging, woken, ready } = CONFIG.stars
    expect(heardSinging).toBe(-1)
    expect(heardSinging).toBeGreaterThan(woken)
    const once = loud.at(-1)!
    for (const name of PASSED) {
      const guest = inRoom(once, name)
      expect(stayOf(guest)).toEqual({
        ...{ stars: ready + heardSinging, reasons: ["heardSinging"] },
      })
      // It isn't the noise of a player as well.
      expect(guest.woken).toBeUndefined()
    }
    const next = partyNight(world)
    const guests = next.guests.map((guest) =>
      guest.plan === "out"
        ? guest
        : { ...guest, heardSinging: true as const, woken: 1 },
    )
    const twice = untilBed({ ...next, guests }, wakesBy(100)).at(-1)!
    expect(happinessOf(inRoom(twice, PASSED[0]))).toBe(
      ready + heardSinging + woken,
    )
  })

  it("gives each one chance, by the random numbers of the game", () => {
    const { loudly } = CONFIG.singing.wakes
    const nights = Array.from({ length: 40 }, (_, seed) =>
      untilBed(partyNight(world, { seed })),
    )
    const wakings = nights.flatMap((states) =>
      PASSED.map((name) => woken(states, name).length),
    )
    const share = wakings.filter((each) => each > 0).length / wakings.length
    expect(Math.abs(share - loudly / 100)).toBeLessThan(0.15)
    expect(Math.max(...wakings)).toBe(1)
    expect(untilBed(partyNight(world, { seed: 3 }))).toEqual(nights[3])
  })

  it("wakes nobody whose door they don't pass, or who is up", () => {
    const start = partyNight(world)
    const { tired } = start.guests.find(({ plan }) => plan === "out")!
    const guests = start.guests.map((guest): Guest => {
      if (guest.room === PASSED[0]) {
        const { abed: _, ...up } = guest
        void _
        return {
          ...up,
          doing: "reading",
          busyUntil: 9999,
          tired: { ...tired, level: 0 },
        }
      }
      return guest
    })
    // It is to the first room of the hallway now, past nobody's door.
    const states = untilBed({ ...start, guests }, wakesBy(100))
    expect(inRoom(states.at(-1)!, PASSED[0]).heardSinging).toBeUndefined()
    const near = start.guests.map((guest) => {
      if (guest.room === SINGERS_ROOM) return { ...guest, room: PASSED[0] }
      if (guest.room === PASSED[0]) return { ...guest, room: "room-5" }
      return guest
    })
    let state: GameState = {
      ...start,
      guests: near.filter(({ room }) => room !== "room-5"),
    }
    for (let i = 0; i < 1000; i += 1)
      state = tick(world, state, {}, wakesBy(100))
    for (const { heardSinging } of state.guests)
      expect(heardSinging).toBeUndefined()
  })
})

/** The state with players at these places. */
const withPlayers = (
  state: GameState,
  places: Readonly<Record<string, Place>>,
): GameState => ({
  ...state,
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
})
/** Someone beside the singer, who was at this place. */
const beside = (state: GameState): Place => {
  const { x, y } = singerOf(state).place
  return { x, y: y + CONFIG.unitsPerTile / 2 }
}
/** With what is drawn as they set off home: whether they begin again. */
const singing = (again?: number): GameState[] => {
  const seed = Array.from({ length: 100 }, (_, each) => each).find((each) => {
    const [, home] = untilHome(partyNight(world, { seed: each }))
    return (singerOf(home).tipsy?.again !== undefined) === (again !== undefined)
  })!
  const [, home] = untilHome(partyNight(world, { seed }))
  const guests = home.guests.map((guest) =>
    guest.tipsy && again !== undefined
      ? { ...guest, tipsy: { ...guest.tipsy, again } }
      : guest,
  )
  return untilBed({ ...home, guests }, wakesBy(0))
}
const untilHome = (start: GameState): [GameState, GameState] => {
  let [was, state] = [start, start]
  while (singerOf(state).plan === "out") {
    was = state
    state = tick(world, state, {}, UP_ALL_NIGHT)
  }
  return [was, state]
}
const inLobby = (states: readonly GameState[]) => {
  const there = states.filter((state) => roomOf(state) === LOBBY)
  return there[Math.floor(there.length / 2)]
}
const { again } = CONFIG.singing

describe("asking a singer to keep it down", () => {
  const start = inLobby(singing())
  const ann = beside(start)
  const near = withPlayers(start, { ann, bob: world.playerStarts[1] })
  const hushed = tick(world, near, { ann: PRESS }, UP_ALL_NIGHT)
  const after = untilBed(hushed)

  it("is what E does beside one, and shuts them up at once", () => {
    expect(interactionsOf(world, near, near.players[0], CONFIG).tap).toEqual({
      ...{ kind: "hush", guest: singerOf(near).id },
    })
    const { step } = hushed
    expect(hushed.players[0].said).toEqual({
      choice: "keepItDown",
      since: step,
    })
    expect(singerOf(hushed).says).toBeUndefined()
    expect(singerOf(hushed).tipsy).toEqual({ hushed: step })
    expect(saysIn(after)).toEqual([
      { line: "saysSorry", since: step + CONFIG.replySteps },
    ])
  })

  it("holds up neither of them", () => {
    const { players } = hushed
    expect(players[0].talk).toBeUndefined()
    const sings = untilBed(near, wakesBy(0))
    after.slice(0, 200).forEach((state, i) => {
      expect(singerOf(state).place).toEqual(singerOf(sings[i + 1]).place)
    })
  })

  it("wakes nobody from then on", () => {
    for (const { heardSinging } of untilBed(hushed, wakesBy(100)).at(-1)!
      .guests)
      expect(heardSinging).toBeUndefined()
  })

  it("is over with one press, and then there is only something kind to say", () => {
    const tapOf = (state: GameState) =>
      interactionsOf(world, state, state.players[0], CONFIG).tap?.kind
    expect(tapOf(hushed)).toBe("greet")
    // Nor is there anything to it before they sing, or once they are silent
    const street = night.find(
      (state) => roomOf(state) === STREET && singerOf(state).tipsy,
    )!
    expect(tapOf(withPlayers(street, { ann: beside(street) }))).not.toBe("hush")
    const far = { ...ann, x: ann.x + 3 * CONFIG.unitsPerTile }
    expect(tapOf(withPlayers(start, { ann: far }))).not.toBe("hush")
  })

  it("goes after what lies in reach, but before a door and putting things down", () => {
    const tapOf = (state: GameState) =>
      interactionsOf(world, state, state.players[0], CONFIG).tap?.kind
    const bag = { kind: "floor", x: ann.x, y: ann.y } as const
    expect(tapOf({ ...near, bags: { bag } })).toBe("pickUp")
    const held = { kind: "carried", by: "ann" } as const
    expect(tapOf({ ...near, bags: { bag: held } })).toBe("hush")
    const { x, width } = doorOf(PASSED[0])
    const passing = singing().find(
      (state) =>
        roomOf(state) === "hallway" && singerOf(state).place.x < x + width / 2,
    )!
    const { hallwayEntrance } = world.guestRooms[PASSED[0]]
    const atDoor = { ann: hallwayEntrance }
    // With no mud from the singer there, which would be cleaned first
    const by = withPlayers({ ...passing, mud: [] }, atDoor)
    expect(tapOf(by)).toBe("hush")
    expect(tapOf(tick(world, by, { ann: PRESS }, UP_ALL_NIGHT))).toBe("door")
  })

  it("does one thing for two who ask in the same step", () => {
    const both = withPlayers(start, { ann, bob: ann })
    const next = tick(world, both, { ann: PRESS, bob: PRESS }, UP_ALL_NIGHT)
    expect(singerOf(next)).toEqual(singerOf(hushed))
    for (const { said } of next.players) expect(said?.choice).toBe("keepItDown")
    expect(saysIn(untilBed(next))).toEqual(saysIn(after))
  })

  it("works as a friend opens a door", () => {
    const { hallwayEntrance: bob } = world.guestRooms[PASSED[0]]
    const next = tick(
      world,
      withPlayers(start, { ann, bob }),
      { ann: PRESS, bob: PRESS },
      UP_ALL_NIGHT,
    )
    expect(singerOf(next).tipsy?.voice).toBeUndefined()
    expect(next.doors[doorOf(PASSED[0]).id]).toBe(true)
  })
})

describe("who begins again", () => {
  const later = 100
  const start = inLobby(singing(later))
  const near = withPlayers(start, { ann: beside(start) })
  const hushed = tick(world, near, { ann: PRESS }, UP_ALL_NIGHT)
  const after = untilBed(hushed, wakesBy(0))

  it("does so softly, a while after they said sorry", () => {
    const softly = after.filter((state) => singerOf(state).tipsy?.voice)
    expect(softly[0].step).toBe(hushed.step + later)
    const said = saysIn(after)
    expect(said[0].line).toBe("saysSorry")
    expect(isSaidBy(said[0], softly[0].step, CONFIG)).toBe(true)
    expect(said.length).toBeGreaterThan(2)
    said
      .slice(1)
      .forEach(({ line }, i) =>
        expect(line).toBe(SONG.softly[i % SONG.softly.length]),
      )
    for (const line of SONG.softly)
      expect(DIALOGUE[line].sung?.isSoft).toBe(true)
  })

  it("is asked once more, and then is quiet for good", () => {
    const soft = after.find((state) => singerOf(state).tipsy?.voice)!
    const by = withPlayers(soft, { ann: beside(soft) })
    const next = tick(world, by, { ann: PRESS }, UP_ALL_NIGHT)
    expect(singerOf(next).tipsy).toEqual({ hushed: next.step })
    expect(saysIn(untilBed(next)).map(({ line }) => line)).toEqual([
      "saysSorry",
    ])
  })

  it("is one in three, within a few seconds", () => {
    const nights = Array.from({ length: 150 }, (_, seed) => {
      const [, home] = untilHome(partyNight(world, { seed }))
      return singerOf(home).tipsy!
    })
    const all = nights.flatMap((tipsy) => tipsy.again ?? [])
    expect(Math.abs(all.length / nights.length - 1 / again.oneIn)).toBeLessThan(
      0.12,
    )
    for (const each of all) {
      expect(each).toBeGreaterThanOrEqual(again.after.from)
      expect(each).toBeLessThan(again.after.to)
    }
  })

  it("hardly ever wakes anybody", () => {
    const { loudly, softly } = CONFIG.singing.wakes
    expect(softly).toBeLessThan(loudly / 2)
    const only = {
      ...UP_ALL_NIGHT,
      singing: { ...CONFIG.singing, wakes: { loudly: 0, softly: 100 } },
    }
    const heard = ({ guests }: GameState) =>
      guests.filter(({ heardSinging }) => heardSinging).length
    expect(heard(untilBed(near, only).at(-1)!)).toBe(0)
    expect(heard(untilBed(hushed, only).at(-1)!)).toBeGreaterThan(0)
  })
})

describe("who sings or was asked not to", () => {
  it("says nothing in passing, and minds nothing that lies about", () => {
    const start = inLobby(singing())
    const { x, y } = singerOf(start).place
    const ahead = { x: x - 2 * CONFIG.unitsPerTile, y }
    const bag = { kind: "floor", ...ahead } as const
    const around = { ...withPlayers(start, { ann: ahead }), bags: { bag } }
    const quiet = tick(
      world,
      { ...withPlayers(start, { ann: beside(start) }), bags: { bag } },
      { ann: PRESS },
      UP_ALL_NIGHT,
    )
    const passing = { ...quiet, players: around.players }
    for (const [begin, lines] of [
      [around, SONG.loudly],
      [passing, ["saysSorry"]],
    ] as const) {
      const states = untilBed(begin, wakesBy(0))
      for (const { line } of saysIn(states)) expect(lines).toContain(line)
      expect(singerOf(states.at(-1)!).sawLitter).toBeUndefined()
      expect(singerOf(states.at(-1)!).passed).toBeUndefined()
    }
  })
})

describe("a night with a singer", () => {
  it("is made of states that others take", () => {
    const start = inLobby(singing(100))
    const near = withPlayers(start, { ann: beside(start) })
    const hushed = tick(world, near, { ann: PRESS }, UP_ALL_NIGHT)
    for (const states of [
      untilBed(partyNight(world), wakesBy(100)),
      untilBed(hushed, wakesBy(100)),
    ])
      for (const state of states) expect(stateOf(state, world)).toBe(state)
  })
})

describe("a guest whom the song wakes", () => {
  const [name] = PASSED
  const { bathroom, interiorEntrance } = world.guestRooms[name]
  const passes = woken(untilBed(partyNight(world), wakesBy(100)), name)[0]
  const before = untilBed(partyNight(world), wakesBy(0)).find(
    ({ step }) => step === passes.step - 1,
  )!
  const shoutAfter = CONFIG.shoutEvery + 1
  /** What they shout with Ann in one place as they wake, and then in another. */
  const shoutsWith = (
    first: Place,
    then: Place = first,
    change: Partial<Guest> = {},
  ) => {
    const guests = before.guests.map((guest) =>
      guest.room === name ? { ...guest, ...change } : guest,
    )
    const start = withPlayers({ ...before, guests }, { ann: first })
    const states = [tick(world, start, {}, wakesBy(100))]
    const later = withPlayers(states[0], { ann: then })
    states.push(tick(world, later, {}, wakesBy(100)))
    for (let i = 0; i < shoutAfter; i += 1)
      states.push(tick(world, states.at(-1)!, {}, wakesBy(100)))
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    const lines = states.map((state) => inRoom(state, name).says?.line)
    return {
      lines: lines.filter((line, i) => line !== lines[i - 1]),
      guest: inRoom(states.at(-1)!, name),
    }
  }
  const { x, y, width, height } = world.rooms[bathroom!].floors[0]
  const inBathroom = { x: x + width / 2, y: y + height / 2 }

  it("tells a player who is in their room or bathroom to get out first", () => {
    for (const place of [interiorEntrance, inBathroom]) {
      const { lines, guest } = shoutsWith(place)
      expect(lines).toEqual(["getOut", "stillThere"])
      // The star is still the song's.
      expect(guest.heardSinging).toBe(true)
      expect(guest.woken).toBeUndefined()
      expect(stayOf(guest)?.reasons).toEqual(["heardSinging"])
    }
    const { lines } = shoutsWith(interiorEntrance, interiorEntrance, {
      woken: 1,
    })
    expect(lines).toEqual(["getOutAgain", "stillThere"])
  })

  it("tells who comes in after that to get out too, before saying that they said so", () => {
    const { lines } = shoutsWith(world.desk, interiorEntrance)
    expect(WOKEN_BY_NOISE).toContain(lines[0])
    expect(lines[1]).toBe("getOut")
  })

  it("minds it more with a hangover, once a stay", () => {
    const { heardSinging, hungover, ready, woken } = CONFIG.stars
    const ill = { purpose: "party", hungover: true } as const
    const { guest } = shoutsWith(world.desk, world.desk, ill)
    expect(guest.wantedQuiet).toBe(true)
    expect(happinessOf(guest)).toBe(ready + heardSinging + hungover)
    // As it does if a player had woken them before.
    const again = { ...ill, woken: 1, wantedQuiet: true } as const
    const { guest: both } = shoutsWith(world.desk, world.desk, again)
    expect(happinessOf(both)).toBe(ready + woken + heardSinging + hungover)
  })
})

describe("a player's noise as they sing", () => {
  it("wakes in place of the song, and not on top of it", () => {
    const [name] = PASSED
    const passes = woken(untilBed(partyNight(world), wakesBy(100)), name)[0]
    const states = untilBed(partyNight(world), wakesBy(0))
    const before = states.find(({ step }) => step === passes.step - 1)!
    // Bob runs in there as the singer goes by.
    const { interiorEntrance: bob } = world.guestRooms[name]
    const config = { ...wakesBy(100), noise: { door: 0, runStep: 100 } }
    const runs = { bob: { ...NO_INPUT, moveX: 1, runs: true } } as const
    const next = tick(world, withPlayers(before, { bob }), runs, config)
    const { woken: byNoise, heardSinging } = inRoom(next, name)
    expect([byNoise, heardSinging]).toEqual([1, undefined])
  })
})
