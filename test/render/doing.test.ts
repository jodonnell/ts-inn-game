import { describe, expect, it } from "vitest"
import { carryingSide, deedOf } from "@/src/render/doing"
import { CONFIG } from "@/src/sim/config"
import { SERVED, startOf } from "../ending"
import { cutPower } from "@/src/sim/power"
import { stoveIn } from "@/src/sim/fire"
import { NO_INPUT } from "@/src/shared/sim/input"
import { toiletOf } from "@/src/sim/jobs"
import { patienceOf } from "@/src/sim/personalities"
import { besideToilet } from "@/src/sim/plumbing"
import { seatsIn } from "@/src/sim/seats"
import { insideFrontDoor } from "@/src/sim/ways"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import type { LineId } from "@/src/sim/dialogue"
import { tick } from "@/src/sim/tick"
import {
  middleOf,
  roomAt,
  type Place,
  type Point,
  type Rect,
} from "@/src/sim/world"
import { inRoom } from "../places"
import { leavingOf } from "@/src/sim/morningAfter"
import { bookedInn } from "../bookedInn"
import { at as atMinutes, DAY, fridayNight } from "../sim/saturday"
import { lyingOnly } from "../sim/lying"
import { towelsOf } from "../sim/towelsOf"
import { lineSteps } from "@/src/sim/speech"

const tile = CONFIG.unitsPerTile
const at = (room: string, x: number, y: number): Place =>
  inRoom(room, { x: x * tile, y: y * tile })
const started = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const [guest] = started.guests

/** A game in which these two stand at these places. */
const withPlayers = (ann: Place, bob: Place): GameState => ({
  ...started,
  players: [
    { id: "ann", place: ann },
    { id: "bob", place: bob },
  ],
})

const deed = (state: GameState, kind: "player" | "guest", id: string) =>
  deedOf(innWorld, state, { kind, id }, CONFIG)

describe("what someone is seen doing", () => {
  const apart = at("room-3", 12, 11)

  it("is standing about, facing nothing, if it is nothing else", () => {
    const state = withPlayers(guest.place, apart)
    for (const id of ["ann", "bob"]) {
      expect(deed(state, "player", id)).toEqual({
        ...{ pose: "stand", towards: null, holdsKey: false, job: null },
        holds: null,
      })
    }
  })

  it("is catching their breath, unless they talk meanwhile", () => {
    const beside = { ...guest.place, x: guest.place.x - tile }
    const state = withPlayers(beside, apart)
    const [ann, bob] = state.players.map((each) => ({ ...each, puffs: 9 }))
    const talk = { guest: guest.id, line: "needsRoom", since: 0 } as const
    const puffing = { ...state, players: [{ ...ann, talk }, bob] }
    expect(deed(puffing, "player", "ann").pose).toBe("talk")
    expect(deed(puffing, "player", "bob").pose).toBe("puff")
  })

  it("is throwing their hands up at the children, looking at them", () => {
    const step = startOf("children") + 2 * CONFIG.stepsPerSecond
    const beside = at("lobby", 9, 11)
    const [one] = started.guests
    const state = {
      ...withPlayers(at("lobby", 5, 6.5), beside),
      ...SERVED,
      step,
    }
    const now = { ...state, guests: [{ ...one, place: beside }] }
    for (const seen of [deed(now, "player", "ann"), deed(now, "guest", one.id)])
      expect(seen).toMatchObject({
        ...{ pose: "aghast", job: null },
        towards: { x: expect.any(Number) },
      })
  })

  it("is talking to each other, for both of the two who talk", () => {
    const beside = { ...guest.place, x: guest.place.x - tile }
    const state = tick(innWorld, withPlayers(beside, apart), {
      ann: { ...NO_INPUT, interactPressed: true },
    })
    expect(state.players[0].talk).toBeDefined()
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "talk", towards: guest.place },
    })
    expect(deed(state, "guest", guest.id)).toMatchObject({
      ...{ pose: "talk", towards: beside },
    })
    expect(deed(state, "player", "bob").pose).toBe("stand")
  })

  it("is holding the phone and facing it, while who calls does what they did", () => {
    const { x, y, width, height } = innWorld.phone!
    const place = { x: x + width / 2, y: y - 2000 }
    const caller: Guest = {
      ...{ ...guest, plan: "stay", doing: "reading", room: "room-3" },
      place: innWorld.guestRooms["room-3"].guestDestination,
    }
    const quiet = { ...withPlayers(place, apart), guests: [caller] }
    const talk = { guest: guest.id, line: "asksForTowel", since: 0 } as const
    const [ann, bob] = quiet.players
    const state = { ...quiet, players: [{ ...ann, talk }, bob] }
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "onPhone", towards: { x: x + width / 2, y: y + height / 2 } },
    })
    expect(deed(state, "guest", guest.id)).toEqual(
      deed(quiet, "guest", guest.id),
    )
  })

  it("is taking a call as a guest too, and telling the nearest player of it", () => {
    const near = at("lobby", 9, 11)
    const place = at("lobby", 5, 9.5)
    const onCall = { by: "gus", what: "towel", since: 0 } as const
    const says = { line: "promisedCoffee", since: 0, room: "room-3" } as const
    const { doing: _, ...idle } = guest
    void _
    const porter = { ...idle, named: "edgar", plan: "onPhone", place } as const
    const state = withPlayers(near, apart)
    const calls = { ...state, guests: [{ ...porter, onCall }] }
    expect(deed(calls, "guest", guest.id)).toMatchObject({
      ...{ pose: "onPhone", towards: middleOf(innWorld.phone!) },
    })
    const tells = { ...state, guests: [{ ...porter, says }] }
    expect(deed(tells, "guest", guest.id)).toMatchObject({
      ...{ pose: "talk", towards: near },
    })
  })

  it("is working on what interact is held for, and facing it", () => {
    const [bed] = innWorld.rooms["room-1"].fixtures
    // Out of reach of everything that a tap would pick up
    const beside = at("room-1", 13.875, 9.875)
    const hold = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    const before = withPlayers(beside, apart)
    const working = tick(innWorld, before, { ann: hold })
    const { pose, towards } = deed(working, "player", "ann")
    expect(pose).toBe("makeBed")
    expect(towards).toEqual({ x: beside.x, y: bed.y + bed.height })
    expect(deed(working, "player", "bob").pose).toBe("stand")

    const letGo = tick(innWorld, working, { ann: NO_INPUT })
    expect(deed(letGo, "player", "ann").pose).toBe("stand")
  })

  it("faces nothing new while working on what is underfoot", () => {
    const place = at("hallway", 10, 8)
    const mud = {
      ...{ id: "mud", work: 0, width: 2400, height: 1200 },
      ...{ x: place.x - 1200, y: place.y - 600 },
    }
    const state = {
      ...started,
      mud: [mud],
      players: [{ id: "ann", place, workIn: 0 }],
    }
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "scrub", towards: null },
    })
  })

  it("is plunging a toilet, for a plumber who has come to one", () => {
    const place = besideToilet(innWorld, "room-1", CONFIG)!
    const plumberWith = (steps: number): GameState => {
      const plumber = {
        isReal: false,
        knows: "askForTools",
        jobs: { rooms: ["room-1"], steps },
      } as const
      const him: Guest = { ...guest, plan: "plumb", place, plumber }
      return { ...withPlayers(apart, apart), guests: [him] }
    }
    const { pose, towards } = deed(plumberWith(1), "guest", guest.id)
    expect(pose).toBe("plunge")
    expect(towards).toEqual(middleOf(toiletOf(innWorld, "room-1")!))
    expect(deed(plumberWith(0), "guest", guest.id).pose).toBe("stand")
  })

  it("is making a bed, from the side they stand at", () => {
    const bed = innWorld.rooms["room-1"].fixtures.find(
      ({ type }) => type === "bed",
    )!
    const place = at("room-1", 14.2, 9.6)
    const state: GameState = {
      ...withPlayers(place, apart),
      players: [{ id: "ann", place, workIn: 0 }],
      fixtures: { ...started.fixtures, [bed.id]: { done: false, work: 20 } },
    }
    const { pose, towards, job } = deed(state, "player", "ann")
    expect(pose).toBe("makeBed")
    expect(towards).toEqual({ x: place.x, y: bed.y + bed.height })
    expect(job).toEqual({ x: bed.x + bed.width / 2, y: bed.y + bed.height / 2 })
  })

  it("is making coffee, facing the machine", () => {
    const machine = innWorld.rooms.lobby.fixtures.find(
      ({ type }) => type === "coffee",
    )!
    const x = machine.x + machine.width / 2 - 1
    const south = machine.y + machine.height
    const place = { x, y: south + CONFIG.playerHalfSize + 1 }
    const state = {
      ...started,
      players: [{ id: "ann", place, workIn: 0 }],
    }
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "refill", towards: { x, y: south } },
    })
  })

  it("is seeing to the fuse box, with both hands up to it", () => {
    const box = innWorld.fuseBox!
    const x = box.x + box.width / 2
    const wall = box.y + box.height
    const place = { x, y: wall + CONFIG.playerHalfSize + 1 }
    const state = cutPower({
      ...started,
      players: [{ id: "ann", place, workIn: 0 }],
    })
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "refill", towards: { x, y: wall } },
    })
  })

  it("jumps at lightning right outside while the power is out, for a moment", () => {
    const place = at("hallway", 10, 8)
    const players = [{ id: "ann", place }]
    const cut = cutPower({ ...started, players })
    const poseAfter = (steps: number, state = cut) =>
      deed({ ...state, step: cut.step + steps }, "player", "ann").pose
    expect(poseAfter(2)).toBe("jolt")
    expect(deed(cut, "player", "ann").calm).toBe("stand")
    expect(poseAfter(CONFIG.stepsPerSecond)).toBe("stand")
    expect(poseAfter(2, { ...started, players })).toBe("stand")
  })

  it("jumps as the wind throws the front door open, in the lobby alone", () => {
    const poseIn = (room: string, after: number) => {
      const place = at(room, 10, 8)
      const { step } = started
      const wind = { blows: step - after }
      const players = [{ id: "ann", place }]
      return deed({ ...started, players, wind }, "player", "ann").pose
    }
    expect(poseIn("lobby", 2)).toBe("jolt")
    expect(poseIn("lobby", CONFIG.stepsPerSecond)).toBe("stand")
    expect(poseIn("hallway", 2)).toBe("stand")
  })

  describe("a guest in the lobby as the wind throws the front door open", () => {
    const place = at("lobby", 10, 8)
    const poseOf = (change: Partial<Guest>, seconds: number) => {
      const guest: Guest = {
        ...{ ...started.guests[0], id: "gus", plan: "wait", place },
        ...{ room: null, unanswered: 1_000_000, ...change },
      }
      const wind = { blows: started.step - seconds * CONFIG.stepsPerSecond }
      const state = { ...started, players: [], guests: [guest], wind }
      return deed(state, "guest", "gus")
    }

    it("jumps, gapes at it, and gets over it, also if they were cross", () => {
      expect(poseOf({}, 0.3).pose).toBe("jolt")
      const { pose, towards } = poseOf({}, 1.2)
      expect(pose).toBe("aghast")
      expect(towards).toEqual(insideFrontDoor(innWorld))
      expect(poseOf({}, 10).pose).toBe("cross")
    })

    it("throws up their hands at once if they sit", () => {
      const [{ id: seat }] = seatsIn(innWorld.rooms.lobby, CONFIG)
      const sits = { plan: "sit", doing: "sitting", seat } as const
      expect(poseOf(sits, 0.3).pose).toBe("aghast")
      expect(poseOf(sits, 10).pose).toBe("stand")
    })
  })

  it("complains at the desk of a day indoors, out loud and in between", () => {
    const { step } = started
    const poseWith = (since: number) => {
      const says = { line: "saidJustAShower", since } as const
      const change = { plan: "protest", place: innWorld.desk, says } as const
      const guest = { ...started.guests[0], ...change, id: "gus" }
      return deed({ ...started, players: [], guests: [guest] }, "guest", "gus")
    }
    expect(poseWith(step).pose).toBe("scold")
    expect(poseWith(step - 1000).pose).toBe("cross")
    expect(poseWith(step).towards!.y).toBeLessThan(innWorld.desk.y)
  })

  it("is mopping mud, and faces its middle from anywhere beside it", () => {
    const mud = {
      ...{ id: "mud", work: 10, width: 2400, height: 1200 },
      ...at("hallway", 10, 8),
    }
    const place = at("hallway", 10.1, 9.1)
    const players = [{ id: "ann", place, workIn: 0 }]
    const { pose, towards, job } = deed(
      { ...started, mud: [mud], players },
      "player",
      "ann",
    )
    const middle = { x: mud.x + 1200, y: mud.y + 600 }
    expect({ pose, towards }).toEqual({ pose: "scrub", towards: middle })
    expect(job).toEqual(middle)
  })

  it("is plunging a blocked toilet, not mopping it", () => {
    const { x, y, width, height } = toiletOf(innWorld, "room-1")!
    const middle = { x: x + width / 2, y: y + height / 2 }
    const place = {
      x: middle.x + 1,
      y: y + height + CONFIG.playerHalfSize + 1,
    }
    const wants = { what: "toilet", since: 0 } as const
    const state: GameState = {
      ...withPlayers(place, apart),
      players: [{ id: "ann", place, workIn: 0 }],
      guests: [{ ...guest, room: "room-1", plan: "stay", wants }],
    }
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "plunge", towards: middle, job: middle },
    })
  })

  it("is seeing to the fire, turned to the door of the stove, not mopping it", () => {
    const { x, y, width, height } = stoveIn(innWorld.rooms.lobby)!
    const place = {
      x: x + width / 2,
      y: y + height + CONFIG.playerHalfSize + 1,
    }
    const { startMinute, fire } = CONFIG
    const state: GameState = {
      ...withPlayers(place, apart),
      players: [{ id: "ann", place, workIn: 0 }],
      fire: { fed: startMinute - fire.lasts, work: 0 },
    }
    const { pose, towards, job } = deed(state, "player", "ann")
    expect(pose).toBe("feedFire")
    expect(job).toEqual(towards)
    expect(towards!.x).toBeCloseTo(x + width / 2)
    // In the front of it, on the side that they come from
    expect(towards!.y).toBeGreaterThan(y + height / 2)
    expect(towards!.y).toBeLessThan(y + height)
  })

  it("is at the same job as a friend who helps", () => {
    const [bed] = innWorld.rooms["room-1"].fixtures
    const beside = at("room-1", 14, 9.6)
    const state = {
      ...started,
      players: ["ann", "bob"].map((id) => ({ id, place: beside, workIn: 0 })),
    }
    const [ann, bob] = ["ann", "bob"].map((id) => deed(state, "player", id))
    expect(ann).toMatchObject({
      pose: "makeBed",
      job: { x: bed.x + bed.width / 2, y: bed.y + bed.height / 2 },
    })
    expect(bob).toEqual(ann)
  })

  describe("as a guest", () => {
    const guestWith = (changes: Partial<GameState["guests"][number]>) =>
      deed(
        { ...started, guests: [{ ...guest, ...changes }] },
        "guest",
        guest.id,
      )
    const told = (line: LineId, plan: typeof guest.plan = "wait") => {
      const [ann, bob] = started.players
      const talk = { guest: guest.id, line, since: 0 }
      const state = {
        ...started,
        players: [{ ...ann, talk }, bob],
        guests: [{ ...guest, plan }],
      }
      return deed(state, "guest", guest.id)
    }

    it("is shivering while they wait soaked, and not when dry", () => {
      expect(guestWith({ plan: "wait", wet: true }).pose).toBe("shiver")
      expect(guestWith({ plan: "wait", wet: false }).pose).toBe("stand")
      expect(guestWith({ plan: "stay", room: "room-3" }).pose).toBe("stand")
    })

    it("is scolding whoever wants the same room, and cross in between", () => {
      const { x, y } = guest.place
      const says = { line: "wasHereFirst", since: 0 } as const
      const other = { ...guest, id: "pat", place: { x: x + tile, y } }
      const guests = [guest, other].map((each): Guest => ({
        ...{ ...each, plan: "wait", cameLater: true, wet: true, says },
      }))
      const at = (step: number, those = guests) =>
        deed({ ...started, step, guests: those }, "guest", guest.id)
      const over = lineSteps(says.line, CONFIG)
      expect(at(0)).toMatchObject({ pose: "scold", towards: other.place })
      expect(at(over)).toMatchObject({ pose: "cross", towards: other.place })
      expect(at(0, guests.slice(0, 1)).pose).toBe("shiver")
    })

    it("is facing the counter while they wait in front of it", () => {
      const { x, y } = guest.place
      const around = { x: x - 2 * tile, width: 6 * tile, height: 2 * tile }
      const counter = {
        room: roomAt(innWorld, guest.place),
        behind: { ...around, y: y - 4 * tile },
        front: { ...around, y: y - tile },
      }
      const towardsOf = (change: Partial<Guest>) => {
        const state = { ...started, guests: [{ ...guest, ...change }] }
        const who = { kind: "guest", id: guest.id } as const
        return deedOf({ ...innWorld, counter }, state, who, CONFIG).towards
      }
      const across = { x, y: y - 2 * tile }
      expect(towardsOf({ plan: "wait" })).toEqual(across)
      expect(towardsOf({ plan: "complain", room: "room-1" })).toEqual(across)
      expect(towardsOf({ plan: "walk", room: "room-1" })).toBeNull()
      const aside = { ...guest.place, y: y + 2 * tile }
      expect(towardsOf({ plan: "wait", place: aside })).toBeNull()
    })

    it("is dismayed at the first thing wrong that they look at", () => {
      const room = innWorld.rooms["room-1"]
      const place = innWorld.guestRooms["room-1"].guestDestination
      const looking = {
        ...guest,
        plan: "inspect",
        room: "room-1",
        place,
      } as const
      const [bed] = room.fixtures
      const tray = room.litter.find(({ kind }) => kind === "tray")!
      /** With only these still to do. */
      const seen = (wrong: readonly { id: string }[], looked = 5) => {
        const isWrong = (id: string) => wrong.some((each) => each.id === id)
        const state: GameState = {
          ...started,
          guests: [{ ...looking, looked }],
          fixtures: Object.fromEntries(
            Object.keys(started.fixtures).map((id) => [
              id,
              { done: !isWrong(id), work: 0 },
            ]),
          ),
          litter: lyingOnly(started.litter, isWrong),
        }
        return deed(state, "guest", guest.id)
      }
      const middle = ({ x, y, width, height }: Rect) => ({
        ...{ x: x + width / 2, y: y + height / 2 },
      })
      for (const thing of [bed, tray]) {
        expect(seen([thing])).toMatchObject({
          ...{ pose: "dismay", towards: middle(thing) },
        })
      }
      expect(seen([tray, bed]).towards).toEqual(middle(bed))
      // Nobody has seen anything yet.
      expect(seen([bed], 0).pose).toBe("stand")
    })

    it("has their arms crossed once nobody has answered them for long", () => {
      const patience = patienceOf(guest, CONFIG)
      const { pose } = guestWith({ plan: "wait", unanswered: patience - 1 })
      expect(pose).toBe("cross")
      expect(told("needsRoomImpatient").pose).toBe("cross")
      expect(told("needsRoomAngry").pose).toBe("cross")
    })

    it("has their arms crossed to complain, listened to or not", () => {
      expect(guestWith({ plan: "complain" }).pose).toBe("cross")
      const { pose, towards } = told("complaint", "complain")
      expect(pose).toBe("cross")
      expect(towards).toBe(started.players[0].place)
    })

    describe("on their last morning", () => {
      const room = "room-1"
      const checkingOut = (change: Partial<Guest> = {}): GameState => ({
        ...withPlayers(apart, apart),
        guests: [
          {
            ...{ ...guest, plan: "checkOut", room, wet: false, waited: 0 },
            ...change,
          },
        ],
      })

      it("is facing the counter with their key, and cross once ignored for long", () => {
        const counter = innWorld.counter!.behind
        const { x } = guest.place
        expect(deed(checkingOut(), "guest", guest.id)).toMatchObject({
          pose: "stand",
          towards: { x: Math.max(x, counter.x) },
        })
        const unanswered = patienceOf(guest, CONFIG) - 1
        const ignored = checkingOut({ unanswered })
        expect(deed(ignored, "guest", guest.id).pose).toBe("cross")
      })

      it.each([
        ["goodbyeHappy", "relief"],
        ["goodbye", "talk"],
        ["goodbyeUnhappy", "cross"],
      ] as const)("shows how it was as they say %s: %s", (line, pose) => {
        const state = checkingOut({ plan: "leave" })
        const [ann, bob] = state.players
        const talk = { guest: guest.id, line, since: 0 }
        const saying = { ...state, players: [{ ...ann, talk }, bob] }
        expect(deed(saying, "guest", guest.id).pose).toBe(pose)
      })
    })

    it("is still put out as they say that they will wait, but not to look again", () => {
      expect(told("willWaitUntilReady", "complain").pose).toBe("cross")
      expect(told("willLookAgain", "complain").pose).toBe("talk")
      expect(told("isBetter", "stay").pose).toBe("relief")
      expect(told("settledIn", "stay").pose).toBe("relief")
      expect(told("isBetterToday", "stay").pose).toBe("relief")
      expect(told("settledInToday", "stay").pose).toBe("relief")
    })

    it.each([
      ["needsRoom", "talk"],
      ["willWait", "talk"],
      ["turnedAway", "slump"],
      ["assigned", "relief"],
      ["reassigned", "relief"],
      ["turnedAwayToday", "slump"],
      ["turnedAwayFull", "slump"],
      ["assignedToday", "relief"],
      ["reassignedToday", "relief"],
    ] as const)("takes %s with %s, facing who says it", (line, pose) => {
      expect(told(line)).toMatchObject({
        ...{ pose, towards: started.players[0].place },
      })
    })
  })

  it("is holding the key they have", () => {
    const state: GameState = {
      ...withPlayers(apart, apart),
      keys: {
        "room-3": { kind: "guest", id: guest.id },
        "room-1": { kind: "player", id: "bob" },
      },
    }
    expect(deed(state, "player", "ann").holdsKey).toBe(false)
    expect(deed(state, "player", "bob").holdsKey).toBe(true)
    expect(deed(state, "guest", guest.id).holdsKey).toBe(true)
  })

  it("is holding the thing they carry, a key besides", () => {
    const state: GameState = {
      ...withPlayers(apart, apart),
      keys: { "room-3": "rack", "room-1": { kind: "player", id: "bob" } },
      litter: { ...started.litter, "pillow-1": { kind: "carried", by: "bob" } },
    }
    expect(deed(state, "player", "ann").holds).toBeNull()
    expect(deed(state, "player", "bob")).toMatchObject({
      ...{ holds: "pillow", holdsKey: true },
    })
  })

  it("is holding a towel from the closet", () => {
    const state = withPlayers(apart, apart)
    const held = { ...state, towels: towelsOf("bob") }
    expect(deed(held, "player", "ann").holds).toBeNull()
    expect(deed(held, "player", "bob").holds).toBe("towel")
  })

  it("is holding a bag of rubbish", () => {
    const bags = { "bag-a": { kind: "carried", by: "ann" } } as const
    const state: GameState = { ...withPlayers(apart, apart), bags }
    expect(deed(state, "player", "ann").holds).toBe("bag")
    expect(deed(state, "player", "bob").holds).toBeNull()
  })
})

it("has a key in the hand that the body doesn't hide from the camera", () => {
  // The camera looks from the south-east: the body hides what is north-west.
  for (let turn = 0; turn < 64; turn += 1) {
    const heading = (turn / 64) * 2 * Math.PI
    const sign = carryingSide(heading) === "left" ? 1 : -1
    const towardsCamera =
      (sign * Math.cos(heading) - sign * Math.sin(heading)) * Math.SQRT1_2
    expect(towardsCamera).toBeGreaterThan(-0.2)
  }
})

describe("someone with a mouse in their room", () => {
  const [room, { hallwayEntrance, interiorEntrance }] = Object.entries(
    innWorld.guestRooms,
  ).find(([, each]) => each.mouse)!
  const near = innWorld.guestRooms["room-1"].hallwayEntrance
  const far = at("lobby", 8, 10)
  const deedAs = (doing: Guest["doing"], place = hallwayEntrance) =>
    deed(
      {
        ...withPlayers(far, near),
        guests: [{ ...guest, plan: "stay", room, place, doing }],
      },
      "guest",
      guest.id,
    )

  it("panics at whoever is nearest, and then shivers", () => {
    expect(deedAs("panics")).toMatchObject({ pose: "panic", towards: near })
    expect(deedAs({ flees: 1 }).pose).toBe("panic")
    expect(deedAs("trembles")).toMatchObject({ pose: "shiver", towards: near })
  })

  it("is relieved once they are behind their door again", () => {
    expect(deedAs("calmsDown", interiorEntrance).pose).toBe("relief")
  })
})

it("has guests who wait tremble at a goose that is near, and only then", () => {
  const near = { ...guest.place, x: guest.place.x + tile }
  const withGoose = (goose: GameState["goose"]): GameState => ({
    ...{ ...started, guests: [{ ...guest, wet: false }], goose },
  })
  const goose = { place: near, does: "stalks", since: 0 } as const
  expect(deed(withGoose(goose), "guest", guest.id)).toMatchObject({
    ...{ pose: "shiver", towards: near },
  })
  const calm = deed(withGoose("notYet"), "guest", guest.id)
  const far = { ...goose, place: at("hallway", 10, 8) }
  expect(calm.pose).not.toBe("shiver")
  expect(deed(withGoose(far), "guest", guest.id)).toEqual(calm)
})

it("has whom the goose has bitten hold their bum, whatever else they do", () => {
  const place = innWorld.desk
  const talk = { guest: guest.id, line: "needsRoom", since: 0 } as const
  const bitten = { left: 5, moveX: 0, moveY: 0 } as const
  const state = {
    ...started,
    guests: [{ ...guest, bitten: { steps: 0 }, gooseBit: "first" as const }],
    players: [{ id: "ann", place, talk, bitten }],
  }
  expect(deed(state, "player", "ann").pose).toBe("yowch")
  expect(deed(state, "guest", guest.id).pose).toBe("yowch")
})

it("has a guest who has just slipped hold their bum too, for a moment", () => {
  const poseAfter = (steps: number) =>
    deed(
      {
        ...{ ...started, step: 1000 },
        guests: [{ ...guest, slipped: 1000 - steps }],
      },
      "guest",
      guest.id,
    ).pose
  expect(poseAfter(0)).toBe("yowch")
  expect(poseAfter(CONFIG.hen.downSteps)).not.toBe("yowch")
})

it("has a player sweep a cobweb, up close if there is room", () => {
  const [web] = innWorld.rooms.lobby.webs!
  const place = { x: web.x + web.width, y: web.y + web.height }
  const state = {
    ...{ ...started, guests: [], mud: [], mice: {} },
    players: [{ id: "ann", place, workIn: 0 }],
  }
  const { pose, from, job } = deed(state, "player", "ann")
  expect(pose).toBe("sweep")
  expect(job?.up).toBeGreaterThan(1)
  const offOf = ({ x, y }: Point) => Math.hypot(x - web.on.x, y - web.on.y)
  expect(offOf(from!)).toBeLessThanOrEqual(offOf(place))
})

it("has players breathe in deep and let it all go once the children have left", () => {
  const morning = atMinutes(
    { ...fridayNight(bookedInn), visit: { served: SERVED.visit.served } },
    DAY + CONFIG.bedtime.wakeAt,
  )
  const { left } = leavingOf(bookedInn, { ...morning, players: [] }, CONFIG)!
  const player = { id: "ann", place: bookedInn.desk }
  const poseAfter = (seconds: number) =>
    deedOf(
      bookedInn,
      {
        ...{ ...morning, players: [player] },
        step:
          morning.step + Math.ceil((left + seconds) * CONFIG.stepsPerSecond),
      },
      { kind: "player", id: "ann" },
      CONFIG,
    ).pose
  expect(poseAfter(0)).toBe("stand")
  const poses = [1, 2.6, 8].map(poseAfter)
  expect(poses).toEqual(["breatheIn", "letGo", "stand"])
})

it("has who sits in at the desk sit there, and shout, and get up for good news", () => {
  const { desk } = innWorld
  const claims = { room: "room-5", proof: "napkin", sitsIn: true } as const
  const says = { line: "chantsRoom", since: started.step } as const
  const sitting: Guest = {
    ...{ ...guest, place: desk, plan: "wait", waited: 0 },
    ...{ claims, satIn: true, answer: "told" },
  }
  const poseOf = (change: Partial<Guest>, talk?: LineId) => {
    const [ann, bob] = withPlayers(desk, desk).players
    const talks = talk && { talk: { guest: guest.id, line: talk, since: 0 } }
    const state = {
      ...{ ...started, guests: [{ ...sitting, ...change }] },
      players: [{ ...ann, ...talks }, bob],
    }
    return deed(state, "guest", guest.id).pose
  }
  expect(poseOf({})).toBe("sitIn")
  expect(poseOf({ says })).toBe("chant")
  expect(poseOf({}, "sitsIn")).toBe("sitIn")
  expect(poseOf({}, "willWait")).toBe("talk")
  expect(poseOf({}, "concedes")).toBe("slump")
})
