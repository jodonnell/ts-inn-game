import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedOf, wayToBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { doorOf } from "@/src/sim/doors"
import { bringDog, sinceBark } from "@/src/sim/dog"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { laterDay } from "@/src/sim/laterDay"
import { insideFrontDoor } from "@/src/sim/ways"
import { reasonsOf } from "@/src/sim/stays"
import { isInStreet, middleOf, roomAt, type Place } from "@/src/sim/world"
import { emptyInn } from "./sallysDay"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"

const DAY_OF = CONFIG.troubles.fromDay
const { dog: rules } = CONFIG
const HOME = "room-1"
const doorTo = (room: string) => doorOf(world, room)!.id
const HOME_DOOR = doorTo(HOME)
const OTHER = "room-2"
const OTHER_DOOR = doorTo(OTHER)
const OTHER_BED = bedOf(world, OTHER)!.id
/** All rooms but his own and that one, for him to go nowhere else. */
const REST = Object.keys(world.guestRooms).filter(
  (room) => room !== HOME && room !== OTHER,
)

/** Somebody who sits in their room all day, and wants nothing. */
const settled = (room: string, id = `guest of ${room}`): Guest => {
  const sleeper = fridayNight(world).guests.find(({ wasHere }) => wasHere)!
  const { craving: _, ...guest } = onlyResting(outOfBed(sleeper))
  void _
  return {
    ...{ ...guest, id, room, doing: "reading", plan: "stay" },
    ...{ cameOn: 1, checksOut: DAY_OF + 3, decided: DAY_OF },
    ...awakeSince(DAY_OF * DAY + 8 * HOUR),
    restless: { ...atEase.restless, at: DAY_OF * DAY + 12 * HOUR },
    walked: true,
    busyUntil: (DAY_OF + 1) * DAY,
    place: world.guestRooms[room].guestDestination,
  }
}
const OWNER = settled(HOME)

const NONE_DUE = { random: 1, day: DAY_OF, due: [], seen: [] }
/** The dog is to come from this time on. */
const dogDue = (at: number): GameState["troubles"] => ({
  ...NONE_DUE,
  ...{ due: [{ id: "dog", at }], seen: ["dog"] },
})

/** Noon of a later day in a clean inn, with these guests, and no trouble drawn. */
const inn = (
  guests: readonly Guest[] = [OWNER],
  open: readonly string[] = [HOME_DOOR],
): GameState => {
  const empty = emptyInn(DAY_OF, 12 * HOUR)
  const keys = guests.flatMap(({ id, room }) =>
    room === null ? [] : [[room, { kind: "guest", id }] as const],
  )
  return {
    ...{ ...empty, guests },
    troubles: NONE_DUE,
    maid: { ...empty.maid, day: DAY_OF },
    keys: { ...empty.keys, ...Object.fromEntries(keys) },
    doors: {
      ...empty.doors,
      ...Object.fromEntries(open.map((id) => [id, true])),
    },
  }
}
/** The dog lies at home, and would for a while. */
const withDog = (state = inn()): GameState => {
  const brought = bringDog(state, OWNER.id)
  const place = world.guestRooms[HOME].guestDestination
  const until = minutesOf(state) + 60
  return { ...brought, dog: { ...brought.dog!, place, does: "rests", until } }
}

type Play = Readonly<{
  minutes?: number
  inputs?: (state: GameState) => Inputs
}>
/** Every state until something is so, which it must be in time. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  { minutes = 120, inputs = () => ({}) }: Play = {},
): GameState[] => {
  const states = [start]
  for (let i = 0; !isSo(states.at(-1)!); i += 1) {
    if (i > stepsIn(minutes, CONFIG))
      throw new Error(`Never: ${JSON.stringify(states.at(-1)!.dog)}`)
    states.push(tick(world, states.at(-1)!, inputs(states.at(-1)!)))
  }
  return states
}
/** Every state for so long. */
const played = (start: GameState, minutes: number) => {
  const end = start.step + stepsIn(minutes, CONFIG)
  return until(start, ({ step }) => step >= end, { minutes: minutes + 1 })
}
const roomOfDog = ({ dog }: GameState) => dog && roomAt(world, dog.place)

describe("a dog that comes with a guest", () => {
  it("comes in with the next who is new, once it is due", () => {
    const now = minutesOf(inn())
    const start: GameState = {
      ...{ ...inn([], []), troubles: dogDue(now + 5) },
      arrivals: { day: DAY_OF, came: 1, due: [now + 1, now + 10] },
    }
    const came = until(start, ({ dog }) => dog !== undefined).at(-1)!
    // Not the first, as it was too early for him.
    expect(came.guests).toHaveLength(2)
    expect(came.dog!.owner).toBe(came.guests[1].id)
    expect(isInStreet(world, came.dog!.place)).toBe(true)
    expect(came).not.toHaveProperty("dogComesOn")
    const inside = until(
      came,
      (state) => roomOfDog(state) === roomAt(world, world.desk),
    )
    // He goes in with them, and stays by them.
    const waits = played(inside.at(-1)!, 5).at(-1)!
    expect(roomOfDog(waits)).toBe(roomAt(world, waits.guests[1].place))
    expect(waits.mud.length).toBeGreaterThan(0)
  })

  it("lies in the room of his owner for as long as its door is open", () => {
    for (const state of played(withDog(), 30)) {
      expect(state.dog!.does).toBe("rests")
      expect(roomOfDog(state)).toBe(HOME)
    }
  })

  it("barks at the door once he is shut in, until he has opened it himself", () => {
    const start = withDog(inn([OWNER], []))
    const barks = until(start, ({ dog }) => dog?.barks !== undefined)
    expect(barks.at(-1)!.dog!.barks!.door).toBe(HOME_DOOR)
    const opened = until(barks.at(-1)!, ({ doors }) => doors[HOME_DOOR])
    expect(opened.length).toBeGreaterThan(rules.opensAfter / 2)
    // And with that he is happy again.
    const rests = until(opened.at(-1)!, ({ dog }) => dog?.does === "rests")
    expect(roomOfDog(rests.at(-1)!)).toBe(HOME)
    expect(rests.at(-1)!.dog!.barks).toBeUndefined()
  })

  it("stops barking as soon as somebody opens the door", () => {
    const barks = until(
      withDog(inn([OWNER], [])),
      ({ dog }) => dog?.barks !== undefined,
    ).at(-1)!
    const doors = { ...barks.doors, [HOME_DOOR]: true }
    const after = tick(world, { ...barks, doors }, {})
    expect(after.dog!.barks).toBeUndefined()
  })

  it("leaves with his owner, by himself if he has to, for good", () => {
    const start = withDog(inn([OWNER], []))
    const alone = { ...start, guests: [], keys: inn([], []).keys }
    const states = until(alone, ({ dog }) => dog === undefined)
    expect(states.some((state) => isInStreet(world, state.dog!.place))).toBe(
      true,
    )
    expect(states.at(-1)).not.toHaveProperty("dog")
  })

  it("follows an owner who goes to check out", () => {
    const start = withDog()
    const leaving: Guest = { ...OWNER, plan: "leave" }
    const { doing: _, busyUntil: __, ...owner } = leaving
    void [_, __]
    const states = until(
      { ...start, guests: [owner], keys: inn([], []).keys },
      ({ dog }) => dog === undefined,
    )
    expect(states.length).toBeGreaterThan(20)
  })

  it("is asleep at home by the time the night goes by", () => {
    const start = withDog()
    const [ann] = start.players
    const night: GameState = {
      ...start,
      players: [{ ...ann, inBed: DAY_OF }],
      dog: { ...start.dog!, place: world.desk, does: "roams" },
    }
    const { dog } = tick(world, night, {})
    expect(dog).toMatchObject({ does: "rests" })
    expect(roomAt(world, dog!.place)).toBe(HOME)
  })

  it("is kept by a save, and is refused if he can't be", () => {
    const start = withDog(inn([OWNER], []))
    const states = until(start, ({ dog }) => dog?.barks !== undefined)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
    const last = states.at(-1)!
    const read = readSave(writeSave(last))
    expect(read).toMatchObject({ ok: true, state: { dog: last.dog } })
    const wrong = { ...last.dog!, leader: "nobody" }
    expect(stateOf({ ...last, dog: wrong }, world)).toBeNull()
  })
})

/** The players are at these places. */
const withPlayers = (state: GameState, ...places: Place[]): GameState => ({
  ...state,
  players: places.map((place, i) => ({ id: ["ann", "bob"][i], place })),
})
const besideDog = (state: GameState) => withPlayers(state, state.dog!.place)
const tapOf = (state: GameState, id = "ann") => {
  const player = state.players.find((each) => each.id === id)!
  return interactionsOf(world, state, player, CONFIG).tap?.kind
}
const OUTSIDE = world.rooms.street.markers["front-door"]
const FRONT_DOOR = world.rooms.street.doors[0].id
/** Everybody is where they stand, in the street with the dog, who is led by the first. */
const called = (state = withDog()) =>
  tick(world, besideDog(state), { ann: PRESS })

describe("a player and the dog", () => {
  it("can call him, and he follows them until they let him go", () => {
    const near = besideDog(withDog())
    expect(tapOf(near)).toBe("callDog")
    const led = tick(world, near, { ann: PRESS })
    expect(led.dog).toMatchObject({ does: "led", leader: "ann" })
    expect(led.players[0].said?.choice).toBe("comeHereDog")
    const { hallwayEntrance } = world.guestRooms[HOME]
    const hallway = roomAt(world, hallwayEntrance)
    const follows = until(
      withPlayers(led, hallwayEntrance),
      (state) => roomOfDog(state) === hallway,
    )
    const by = played(follows.at(-1)!, 5).at(-1)!
    expect(by.dog!.does).toBe("led")
    const free = {
      ...by,
      players: [{ ...by.players[0], place: by.dog!.place }],
    }
    expect(["letDogGo", "door"]).toContain(tapOf(free))
  })

  it("lets him go with nothing else to use there", () => {
    const led = called()
    // Away from all else that can be used
    const spot = world.rooms.street.markers["front-door"]
    const away = { x: spot.x + 5 * CONFIG.unitsPerTile, y: spot.y }
    const out = {
      ...withPlayers(led, away),
      dog: { ...led.dog!, place: away },
    }
    expect(tapOf(out)).toBe("letDogGo")
    expect(tick(world, out, { ann: PRESS }).dog!.does).toBe("homes")
  })

  it("makes him and his owner happy by a walk, after which he rests for long", () => {
    const led = called()
    const start: GameState = {
      ...withPlayers(led, OUTSIDE),
      doors: { ...led.doors, [FRONT_DOOR]: true, "hallway/lobby": true },
    }
    const walked = until(start, ({ guests }) => guests[0].dogWalked === true)
    expect(isInStreet(world, walked.at(-1)!.dog!.place)).toBe(true)
    expect(reasonsOf(walked.at(-1)!.guests[0], CONFIG)).toContain("dogWalked")
    // He goes home by himself as they are back in.
    const inside = withPlayers(walked.at(-1)!, insideFrontDoor(world)!)
    const rests = until(inside, ({ dog }) => dog?.does === "rests").at(-1)!
    expect(roomOfDog(rests)).toBe(HOME)
    expect(rests.dog!.until! - minutesOf(rests)).toBeGreaterThan(rules.rests.to)
    for (const state of walked) expect(stateOf(state, world)).toBe(state)
  })

  it("leaves him to himself as they drop out or go to bed", () => {
    const led = called()
    const gone = tick(world, led, { ann: { ...NO_INPUT, away: "briefly" } })
    expect(gone.dog!.does).toBe("homes")
  })

  it("hands him over to another who calls him", () => {
    const led = called()
    const both = withPlayers(led, led.dog!.place, led.dog!.place)
    expect(tapOf(both, "bob")).toBe("callDog")
    const { dog } = tick(world, both, { bob: PRESS })
    expect(dog!.leader).toBe("bob")
  })
})

/** He is to have a look round, with only one room for him to go to. */
const bored = (open: readonly string[], guests: readonly Guest[] = [OWNER]) => {
  const state = withDog({ ...inn(guests, open), closedRooms: REST })
  return { ...state, dog: { ...state.dog!, until: minutesOf(state) } }
}

describe("a dog who has rested", () => {
  it("climbs on a bed in a room whose door is open, which is to be washed then", () => {
    const states = until(
      bored([HOME_DOOR, OTHER_DOOR]),
      ({ dog }) => dog?.does === "naps",
    )
    const up = states.at(-1)!
    expect(up.fixtures[OTHER_BED]).toMatchObject({ done: false, linen: "used" })
    expect(roomOfDog(up)).toBe(OTHER)
    expect(up.mud.length).toBeGreaterThan(0)
    const home = until(up, ({ dog }) => dog?.does === "rests").at(-1)!
    expect(roomOfDog(home)).toBe(HOME)
    for (const state of [up, home]) expect(stateOf(state, world)).toBe(state)
  })

  it("barks at a shut door first, and gets it open", () => {
    const start = bored([HOME_DOOR])
    const states = until(start, ({ dog }) => dog?.does === "naps")
    expect(states.some(({ dog }) => dog?.barks?.door === OTHER_DOOR)).toBe(true)
    expect(states.at(-1)!.doors[OTHER_DOOR]).toBe(true)
  })

  it("only rumples the bed of somebody who is out, and gets off it for them", () => {
    const guest = settled(OTHER)
    const { doing: _, busyUntil: __, ...rest } = guest
    void [_, __]
    const out: Guest = {
      ...{ ...rest, plan: "out", place: world.wayOut! },
      busyUntil: (DAY_OF + 1) * DAY,
    }
    const start = bored([HOME_DOOR, OTHER_DOOR], [OWNER, out])
    const up = until(start, ({ dog }) => dog?.does === "naps").at(-1)!
    expect(up.fixtures[OTHER_BED]).toEqual({ done: false, work: 0 })
    const back = { ...up, guests: [OWNER, guest] }
    expect(tick(world, back, {}).dog!.does).toBe("homes")
  })

  it("goes to no bed with somebody in the room", () => {
    const start = bored([HOME_DOOR, OTHER_DOOR], [OWNER, settled(OTHER)])
    const states = played(start, 60)
    expect(states.every(({ dog }) => dog!.does !== "naps")).toBe(true)
  })

  it("gives up where a player stands in the doorway", () => {
    const { doorway } = doorOf(world, HOME)!
    const start = withPlayers(
      bored([HOME_DOOR, OTHER_DOOR]),
      middleOf(doorway!),
    )
    for (const state of played(start, 30)) expect(roomOfDog(state)).toBe(HOME)
  })
})

describe("a dog in an inn with what the shop sells", () => {
  it("has the door of his owner left open by what shuts all others", () => {
    const start: GameState = {
      ...withDog(inn([OWNER], [HOME_DOOR, OTHER_DOOR])),
      innOwns: ["doorClosers"],
    }
    const { doors, dog } = played(withPlayers(start, world.desk), 30).at(-1)!
    expect(doors[OTHER_DOOR]).toBe(false)
    expect(doors[HOME_DOOR]).toBe(true)
    expect(dog!.does).toBe("rests")
  })

  it("leaves the bed to the cat that lies on it", () => {
    const start = bored([HOME_DOOR, OTHER_DOOR])
    const later = minutesOf(start) + 1000
    const cat = { random: 1, on: OTHER_BED, until: later }
    const states = played({ ...start, innOwns: ["cat"], cat }, 60)
    expect(states.every(({ dog }) => dog!.does !== "naps")).toBe(true)
    expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
  })
})

describe("the barking", () => {
  const start = () => withDog(inn([OWNER, settled(OTHER)], []))
  it("bothers who hears it for long, once, but not his owner", () => {
    const heard = ({ guests }: GameState) =>
      guests.some(({ heardDog }) => heardDog)
    const states = until(start(), heard)
    const barks = states.filter(({ dog }) => dog?.barks)
    // There is time to do something about it.
    expect(barks.length).toBeGreaterThan(3 * CONFIG.stepsPerSecond)
    const [owner, other] = states.at(-1)!.guests
    expect(owner.heardDog).toBeUndefined()
    expect(reasonsOf(other, CONFIG)).toContain("heardDog")
    expect(other.says?.line).toBe("hearsDog")
    expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
  })

  it.each([
    ["who sleeps", {}],
    ["who sleeps it off", { purpose: "party", hungover: true }],
  ] as const)(
    "wakes %s, whose tiredness is then of somebody awake",
    (_, is) => {
      const { guestDestination } = world.guestRooms[OTHER]
      const bed = wayToBed(world, {}, OTHER, guestDestination, CONFIG)!
      const sleeper: Guest = {
        ...{ ...settled(OTHER), ...is },
        ...{ doing: "sleeping", abed: true, place: bed.down },
        tired: { ...settled(OTHER).tired, level: 90_000, isFalling: true },
      }
      const config = { ...CONFIG, dog: { ...rules, wakes: 100 } }
      const isWoken = ({ guests }: GameState) =>
        guests.some(({ heardDog }) => heardDog)
      let state = withDog(inn([OWNER, sleeper], []))
      expect(stateOf(state, world)).toBe(state)
      for (let i = 0; i < stepsIn(120, CONFIG) && !isWoken(state); i += 1)
        state = tick(world, state, {}, config)
      expect(state.guests[1].says?.line).toBe("hearsDog")
      expect(state.guests[1].tired.isFalling).toBe(false)
      expect(stateOf(state, world)).toBe(state)
    },
  )

  it("bothers nobody if the door is opened soon", () => {
    const barks = until(start(), ({ dog }) => dog?.barks !== undefined).at(-1)!
    const doors = { ...barks.doors, [HOME_DOOR]: true }
    const after = played({ ...barks, doors }, 30).at(-1)!
    expect(after.guests.some(({ heardDog }) => heardDog)).toBe(false)
  })
})

it("is no fault of players that the door of his owner stands open", () => {
  const { hallwayEntrance } = world.guestRooms[HOME]
  const start = withPlayers(withDog(inn([OWNER], [])), hallwayEntrance)
  const opened = tick(world, start, { ann: PRESS })
  expect(opened.doors[HOME_DOOR]).toBe(true)
  const left = played(withPlayers(opened, world.desk), 30).at(-1)!
  expect(left.guests[0].doorLeftOpen).toBeUndefined()
})

it("doesn't come any more once the day is over on which nobody new did", () => {
  const now = minutesOf(inn())
  const start = { ...inn([], []), troubles: dogDue(now + 1) }
  const waits = played(start, 5).at(-1)!
  expect(waits.dogComesOn).toBe(DAY_OF)
  expect(stateOf(waits, world)).toBe(waits)
  const next = at(waits, (DAY_OF + 1) * DAY + 12 * HOUR)
  const after = tick(world, next, {})
  expect(after).not.toHaveProperty("dogComesOn")
})

it("can be tried out, with somebody new soon who brings him", () => {
  const start = laterDay(world, { seed: 1, players: ["ann"], event: "dog" })
  expect(stateOf(start, world)).toBe(start)
  const came = until(start, ({ dog }) => dog !== undefined, { minutes: 180 })
  expect(stateOf(came.at(-1)!, world)).toBe(came.at(-1))
})

it("is said by his owner what he can't stand, as they come in", () => {
  const now = minutesOf(inn())
  const start: GameState = {
    ...inn([], []),
    troubles: dogDue(now + 1),
    arrivals: { day: DAY_OF, came: 1, due: [now + 3] },
  }
  until(start, ({ guests }) => guests[0]?.says?.line === "introducesDog", {
    minutes: 30,
  })
})

it("barks twice, and takes a breath, over and over", () => {
  const { dog } = withDog()
  const barks = { door: HOME_DOOR, since: 100 }
  const { every, at: times } = rules.barks
  const heard = Array.from({ length: 2 * every }, (_, i) => i).filter(
    (i) => sinceBark({ ...dog!, barks }, 100 + i, CONFIG) === 0,
  )
  expect(heard).toEqual([...times, ...times.map((time) => time + every)])
  expect(sinceBark(dog!, 100 + times[0], CONFIG)).toBeNull()
})

it("sleeps through the night once it is late, and has a look round again by day", () => {
  const start = withDog()
  const evening = at(start, DAY_OF * DAY + 22 * HOUR)
  const dog = { ...start.dog!, until: minutesOf(evening) + 1, does: "homes" }
  const home = { ...evening, dog: { ...dog, does: "homes" as const } }
  const rests = until(home, (state) => state.dog?.does === "rests").at(-1)!
  const morning = (DAY_OF + 1) * DAY + rules.sleeps.until
  expect(rests.dog!.until).toBe(morning)
})

it("is no disturbance to his owner that somebody comes in for him", () => {
  const { hallwayEntrance, interiorEntrance } = world.guestRooms[HOME]
  const start = withPlayers(withDog(), hallwayEntrance)
  const moveY = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1
  const enters = (state: GameState) =>
    until(state, ({ players }) => roomAt(world, players[0].place) === HOME, {
      inputs: () => ({ ann: { ...NO_INPUT, moveY } }),
    }).at(-1)!.guests[0]
  expect(enters(start).disturbed).toBeUndefined()
  const { dog: _, ...without } = start
  void _
  expect(enters(without).disturbed).toBe(true)
})
