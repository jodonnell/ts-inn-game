import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, SENTENCE_LENGTHS } from "@/src/sim/dialogue"
import {
  NO_INPUT,
  type Direction,
  type Inputs,
  type PlayerInput,
} from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { keyCarriedBy } from "@/src/sim/keys"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { askedOf } from "@/src/sim/report"
import { quietInn as innWorld } from "../quietInn"
import {
  createGame,
  type GameState,
  type Guest,
  type Keys,
  type Player,
} from "@/src/sim/state"
import { keyToGive, toldTo } from "@/src/sim/talking"
import { tick } from "@/src/sim/tick"
import { walk } from "@/src/sim/walking"
import {
  box,
  findRoom,
  roomAt,
  type Counter,
  type GuestRoom,
  type InnDoor,
  type Place,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import { areasOf } from "./areas"
import { askedAt, heardOut, saidOut as saidOutAt, type Said } from "./heard"
import { deepFreeze, frozenTick } from "./frozen"
import { lyingOnly } from "./lying"
import { innBefore } from "./oldHallway"
import { inRoom } from "../places"
import { NOBODY_COMES, PILE_UP_OVER } from "./saturday"
import { asleepSince, atEase, wornOut } from "./tired"
import { heardAt } from "@/src/sim/hearing"
import { NO_SCENERY, doorIdOf } from "@/src/sim/buildWorld"

const size = { y: 0, width: 60000, height: 60000 }
/** The den is to the right of the hall, with a gap. */
const DEN_X = 100000
/** And the loft to the right of that. */
const LOFT_X = 2 * DEN_X
const inHall = (x: number, y: number): Place => ({ x, y })
/** A spot in the den, from its top left corner. */
const inDen = (x: number, y: number): Place => ({ x: DEN_X + x, y })
const inside: Place = inDen(5000, 5000)

const guestRoom = (hookX: number, label: string): GuestRoom => ({
  hallwayEntrance: inHall(31000, 23000),
  interiorEntrance: inside,
  guestDestination: inside,
  keySlot: { ...box(hookX, 20000, 2000, 2000), room: "hall", label },
})

const door: InnDoor = {
  ...box(28000, 20000, 6400, 2000),
  to: { room: "den", marker: "inside" },
  id: "den/hall",
}

/** In the hall, from left to right: the den's hook, the loft's and a door. */
const world: World = {
  rooms: {
    hall: {
      ...size,
      x: 0,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      litter: [],
      markers: {},
      doors: [door],
      fixtures: [],
    },
    den: {
      ...size,
      x: DEN_X,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      litter: [],
      markers: { inside },
      doors: [],
      fixtures: [],
    },
    loft: {
      ...size,
      x: LOFT_X,
      walls: [],
      furniture: [],
      floors: [],
      windows: [],
      lamps: [],
      scenery: NO_SCENERY,
      litter: [],
      markers: { inside },
      doors: [],
      fixtures: [],
    },
  },
  playerStarts: [inHall(5000, 5000)],
  desk: inHall(5000, 5000),
  seats: [],
  guestRooms: { den: guestRoom(20000, "1"), loft: guestRoom(24000, "2") },
}

/**
 * Their feet are here, so their box is 29400 to 32600 by 24800 to 28000. They
 * wait for a room, and have been answered, so they don't speak first.
 */
const gus: Guest = {
  id: "gus",
  look: 0,
  personality: "ordinary",
  cameOn: 0,
  checksOut: 1,
  ...{ trait: "ordinary", purpose: "rest", ...wornOut, ...atEase },
  place: inHall(31000, 28000),
  plan: "wait",
  room: null,
  asked: false,
  moved: false,
  wrong: null,
  looked: 0,
  wet: false,
  sinceMud: 0,
  waited: 0,
  unanswered: 0,
  answer: "given",
}

/** Gus, who has asked nobody yet for a room, or anybody since he set off. */
const { answer: _, ...asking }: Guest = gus
void _

// The door is in reach of both, and nearer. The second has a hook in reach too.
const atGus = inHall(31000, 23500)
const atAll = inHall(28500, 23000)
// Only the guest is in reach.
const below = inHall(31000, 30000)

type Change = Partial<GameState>

/** The step a new game starts on. */
const START = createGame(world, { seed: 1, players: [] }).step

const gameOf = (places: Record<string, Place>, change: Change = {}) => ({
  ...createGame(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]): Player => ({ id, place })),
  guests: [gus],
  ...change,
})

/** What interact would do for each player, by id. */
const answersIn = (state: GameState, config = CONFIG) => {
  deepFreeze([world, state, config])
  return Object.fromEntries(
    state.players.map((player) => [
      player.id,
      interactionsOf(world, state, player, config),
    ]),
  )
}
const tapsIn = (state: GameState, config = CONFIG) =>
  Object.fromEntries(
    Object.entries(answersIn(state, config)).map(([id, { tap }]) => [id, tap]),
  )

const talkTo = (guest: string) => ({ kind: "talk", guest })
const open = { kind: "door", door: "den/hall", opens: true }

describe("what a tap near a guest would do", () => {
  it("is to talk, for whoever is near them in the same room", () => {
    const places = {
      ann: below,
      bob: inDen(below.x, below.y),
      cid: inHall(50000, 50000),
    }
    expect(tapsIn(gameOf(places))).toEqual({
      ann: talkTo("gus"),
      bob: null,
      cid: null,
    })
  })

  it("comes after the rack's hooks and before doors", () => {
    expect(tapsIn(gameOf({ ann: atAll, bob: atGus }))).toEqual({
      ann: { kind: "takeKey", room: "loft" },
      bob: talkTo("gus"),
    })
  })

  // Their box ends at 32600 across, and at 28000 down.
  it.each([
    [inHall(35800, 26000), talkTo("gus")],
    [inHall(35801, 26000), null],
    [inHall(31000, 31200), talkTo("gus")],
    [inHall(31000, 31201), null],
  ])("counts reach from the edge of their body: %#", (place, tap) => {
    expect(tapsIn(gameOf({ ann: place })).ann).toEqual(tap)
  })

  it("has the guest's size in the config", () => {
    const state = gameOf({ ann: inHall(31000, 22000) })
    const tapWith = (guestSize: number) =>
      tapsIn(state, { ...CONFIG, guestSize }).ann
    expect(tapWith(2800)).toEqual(talkTo("gus"))
    expect(tapWith(2799)).toEqual(open)
  })

  it("is to talk to the nearest of several", () => {
    const pat = { ...gus, id: "pat", place: inHall(35000, 28000) }
    const places = { ann: inHall(32999, 26000), bob: inHall(33001, 26000) }
    expect(tapsIn(gameOf(places, { guests: [pat, gus] }))).toEqual({
      ann: talkTo("gus"),
      bob: talkTo("pat"),
    })
  })

  it("isn't to talk to a guest someone else is talking to", () => {
    const state = gameOf(
      {},
      {
        players: [
          { id: "ann", place: below },
          { id: "bob", place: atGus },
          {
            id: "cid",
            place: inside,
            talk: { guest: "gus", line: "needsRoom", since: START },
          },
        ],
      },
    )
    expect(tapsIn(state)).toEqual({ ann: null, bob: open, cid: null })
  })
})

describe("what interact would do for someone talking", () => {
  const talk = { guest: "gus", line: "needsRoom", since: START } as const
  const talkingAt = (place: Place, change: Change = {}) =>
    gameOf({}, { players: [{ id: "ann", place, talk }], ...change })

  it("is what it would be without the talk, but for the guest", () => {
    const mud = { ...atAll, width: 2000, height: 1000, id: "mud", work: 0 }
    const change = { mud: [mud] }
    expect(answersIn(talkingAt(atAll, change))).toEqual(
      answersIn(gameOf({ ann: atAll }, change)),
    )
    expect(tapsIn(talkingAt(atGus)).ann).toEqual(open)
    expect(tapsIn(talkingAt(below)).ann).toBeNull()
  })

  it("is to give the guest a key that they can have", () => {
    const keys: Keys = { den: { kind: "player", id: "ann" }, loft: "rack" }
    expect(tapsIn(talkingAt(below, { keys })).ann).toEqual(talkTo("gus"))
  })

  it("isn't to talk to another guest", () => {
    const pat = { ...gus, id: "pat" }
    const state = talkingAt(below, { guests: [gus, pat] })
    expect(tapsIn(state).ann).toBeNull()
  })

  it("is to answer only beside the guest, with nothing else to do there", () => {
    const answers = (state: GameState) =>
      askedOf(world, { ...state, step: asked("needsRoom") }, "ann")
    const far = inHall(below.x, below.y + 5 * CONFIG.unitsPerTile)
    expect(answers(talkingAt(below))?.interactActs).toBe(false)
    expect(answers(talkingAt(atGus))?.interactActs).toBe(true)
    expect(answers(talkingAt(far))?.interactActs).toBe(true)
  })

  it("is to answer beside the guest, not to close a door further off", () => {
    const place = inHall(atGus.x, door.y + door.height + CONFIG.closeReach)
    const doors = { [door.id]: true }
    const close = { kind: "door", door: door.id, opens: false }
    expect(tapsIn(gameOf({ ann: place }, { doors, guests: [] })).ann).toEqual({
      ...{ ...close, isFar: true },
    })
    expect(tapsIn(talkingAt(place, { doors })).ann).toBeNull()
    const gone = { ...gus, place: inHall(5000, 5000) }
    expect(tapsIn(talkingAt(place, { doors, guests: [gone] })).ann).toEqual({
      ...{ ...close, isFar: true },
    })
  })
})

const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const hold = { ...NO_INPUT, interactHeld: true }
const tap = { ...NO_INPUT, interactPressed: true }
const pick = (choice: string): PlayerInput => ({ ...NO_INPUT, choice })

const roomPrices = { den: 50, loft: 90 }
const config = { ...CONFIG, roomPrices }

const run = (state: GameState, ...steps: Inputs[]) =>
  steps.reduce(
    (current, inputs) => frozenTick(world, current, inputs, config),
    state,
  )

type Line = NonNullable<Player["talk"]>["line"]

/** The step on which a line said from `since` has had its last sentence said. */
const saidOut = (said: Said, since = START) => saidOutAt(said, since, config)

/** The last step before a line said from the first step has all been said. */
const lastOf = (line: Line): Change => ({ step: saidOut(line) - 1 })

/** So many steps in which nobody presses anything. */
const idle = (steps: number): Inputs[] =>
  Array.from({ length: steps }, () => ({}))

const saying = (line: Line, since: number, guest = "gus") => ({
  talk: { guest, line, since },
})

/** The step on which a line said from `since` can be answered, if it can. */
const asked = (line: Line, since = START) =>
  DIALOGUE[line].choices.length > 0 ? askedAt(line, since, config) : since

/**
 * Ann beside gus and talking to him, and bob beside the den's hook. Gus has
 * just asked his question, if the line has one.
 */
const talking = (line: Line, change: Change = {}): GameState =>
  gameOf(
    {},
    {
      step: asked(line),
      players: [
        { id: "ann", place: below, ...saying(line, START) },
        { id: "bob", place: inHall(19000, 23000) },
      ],
      ...change,
    },
  )

describe("a tap at a guest", () => {
  it("starts a conversation, and changes nothing else", () => {
    const start = gameOf({ ann: below, bob: inside })
    const next = run(start, { ann: tap, bob: tap })
    expect(next).toStrictEqual({
      ...start,
      step: 1,
      players: [
        { id: "ann", place: below, ...saying("waitsForKey", next.step) },
        { id: "bob", place: inside },
      ],
    })
    expect(next.guests).toBe(start.guests)
  })

  it.each<[string, Partial<Guest>, Line]>([
    ["going to their first room", { plan: "walk", room: "den" }, "assigned"],
    [
      "going to another room",
      { plan: "walk", room: "den", moved: true },
      "reassigned",
    ],
    ["in their room", { plan: "stay", room: "den" }, "settledIn"],
    [
      "in another room",
      { plan: "stay", room: "den", moved: true, wrong: "bed" },
      "settledIn",
    ],
    ["on the way back", { plan: "return", room: "den" }, "complaint"],
    ["complaining", { plan: "complain", room: "den" }, "complaint"],
    [
      "complaining again",
      { plan: "complain", room: "den", moved: true },
      "complaint",
    ],
    ["waiting for a key, once answered", { answer: "given" }, "waitsForKey"],
    [
      "waiting for their room to be made ready, once answered",
      { plan: "complain", room: "den", answer: "given" },
      "asksIfReady",
    ],
    [
      "told someone will be right with them",
      { answer: "told" },
      "needsRoomAgain",
    ],
    ["left with no answer", { answer: "none" }, "needsRoomAgain"],
    [
      "left with no answer to a complaint",
      { plan: "complain", room: "den", answer: "none" },
      "complaintAgain",
    ],
  ])("starts with what they say when %s", (_, change, line) => {
    const guests = [{ ...asking, ...change }]
    const start = gameOf({ ann: below }, { guests })
    const next = run(start, { ann: press })
    expect(next.players).toStrictEqual([
      { id: "ann", place: below, ...saying(line, next.step) },
    ])
    expect(next.guests).toBe(start.guests)
    expect(next.payments).toBe(start.payments)
  })

  it("is settled in the order of the players when two start at once", () => {
    const both = { ann: press, bob: press }
    const start = gameOf({ ann: below, bob: atGus })
    const next = run(start, both)
    expect(next.players).toStrictEqual([
      { id: "ann", place: below, ...saying("waitsForKey", next.step) },
      // He doesn't go through the door beside him instead.
      { id: "bob", place: atGus },
    ])
    const players = start.players.toReversed()
    const reversed = run({ ...start, players }, both)
    expect(reversed.players).toStrictEqual([
      { id: "bob", place: atGus, ...saying("waitsForKey", reversed.step) },
      { id: "ann", place: below },
    ])
    // Now that she is talking, his next press is at the door.
    const opened = run(next, { bob: press })
    expect(opened.doors).toEqual({ "den/hall": true })
    expect(opened.players[1].place).toEqual(atGus)
  })

  it("lets two players talk to a guest each, in different rooms", () => {
    // Told someone will be right with them, they ask again, in short.
    const told = { ...gus, answer: "told" } as const
    const pat = { ...told, id: "pat", place: inside }
    const start = gameOf({ ann: below, bob: inside }, { guests: [told, pat] })
    const next = run(start, { ann: press, bob: press })
    expect(next.players.map(({ talk }) => talk)).toEqual([
      saying("needsRoomAgain", next.step).talk,
      saying("needsRoomAgain", next.step, "pat").talk,
    ])
    const heard = run(
      next,
      ...idle(asked("needsRoomAgain", next.step) - next.step),
    )
    const later = run(heard, { bob: pick("offerRoom5") })
    expect(later.players.map(({ talk }) => talk?.line)).toEqual([
      "needsRoomAgain",
      "willWait",
    ])
  })

  it("has each line said from the step it starts on, for each of two apart", () => {
    const told = { ...gus, answer: "told" } as const
    const pat = { ...told, id: "pat", place: inside }
    const start = gameOf({ ann: below, bob: inside }, { guests: [told, pat] })
    const annFirst = run(start, { ann: press })
    const both = run(annFirst, { bob: press })
    const sinces = (state: GameState) =>
      state.players.map(({ talk }) => talk?.since)
    expect(sinces(annFirst)).toEqual([annFirst.step, undefined])
    expect(sinces(both)).toEqual([annFirst.step, both.step])
    const annAsked = asked("needsRoomAgain", annFirst.step)
    const later = run(both, ...idle(annAsked - both.step))
    const answered = run(later, { ann: pick("offerRoom5") })
    expect(answered.players[0].talk).toEqual(
      saying("willWait", answered.step + config.replySteps).talk,
    )
    expect(sinces(answered)[1]).toBe(both.step)
  })

  it("beside mud is a quick tap, where holding cleans", () => {
    const mud = { ...below, width: 2000, height: 1000, id: "mud", work: 0 }
    const start = gameOf({ ann: below }, { mud: [mud] })
    const waiting = run(start, { ann: press })
    expect(waiting.players[0].talk).toBeUndefined()
    const tapped = run(waiting, {})
    expect(tapped.players).toStrictEqual([
      { id: "ann", place: below, ...saying("waitsForKey", tapped.step) },
    ])
    const held = Array.from({ length: CONFIG.tapSteps }, () => ({ ann: hold }))
    const cleaned = run(waiting, ...held, {})
    expect(cleaned.players).toStrictEqual(start.players)
  })
})

describe("a player who is talking", () => {
  it("opens doors, takes keys and works, and the talk goes on", () => {
    const talk = saying("needsRoom", START)
    const talkingAt = (place: Place, change: Change = {}) =>
      gameOf({}, { players: [{ id: "ann", place, ...talk }], ...change })
    const opened = run(talkingAt(atGus), { ann: press })
    expect(opened.doors).toEqual({ "den/hall": true })
    expect(opened.players[0]).toMatchObject(talk)
    const taken = run(talkingAt(inHall(19000, 23000)), { ann: press })
    expect(taken.keys.den).toEqual({ kind: "player", id: "ann" })
    expect(taken.players[0]).toMatchObject(talk)
    const mud = { ...below, width: 2000, height: 1000, id: "mud", work: 0 }
    const cleaned = run(
      talkingAt(below, { mud: [mud] }),
      { ann: press },
      { ann: hold },
    )
    expect(cleaned.mud[0].work).toBeGreaterThan(0)
    expect(cleaned.players[0]).toMatchObject(talk)
  })

  it("gives the guest the key they carry, who thanks them", () => {
    const keys: Keys = { den: { kind: "player", id: "ann" }, loft: "rack" }
    const next = run(talking("needsRoom", { keys }), { ann: press })
    expect(next.keys.den).toEqual({ kind: "guest", id: "gus" })
    expect(next.players[0]).toMatchObject(saying("assigned", next.step))
  })

  it("is still known to have let them choose if a key cuts that short", () => {
    const keys: Keys = { den: { kind: "player", id: "ann" }, loft: "rack" }
    const next = run(talking("choosesMaster", { keys }), { ann: press })
    expect(next.guests[0]).toMatchObject({ room: "den", asked: true })
  })

  it("can't give a key to one they have just turned away", () => {
    const keys: Keys = { den: { kind: "player", id: "ann" }, loft: "rack" }
    const next = run(talking("turnedAway", { keys }), { ann: press })
    expect(next.keys).toBe(keys)
  })

  it("goes on with the work in hand as a guest starts to talk", () => {
    const mud = { ...below, width: 2000, height: 1000, id: "mud", work: 0 }
    const start = gameOf({ ann: below }, { mud: [mud], guests: [asking] })
    const spoke = run(start, { ann: press })
    expect(spoke.players[0].talk).toBeDefined()
    const next = run(spoke, ...idle(CONFIG.tapSteps).map(() => ({ ann: hold })))
    expect(next.mud[0].work).toBeGreaterThan(spoke.mud[0].work)
  })

  it("doesn't stop anyone else", () => {
    const start = talking("needsRoom")
    const taken = run(start, { bob: press })
    expect(taken.keys.den).toEqual({ kind: "player", id: "bob" })
    const right = { ...NO_INPUT, moveX: 1 } as const
    const walked = run(taken, { ann: right, bob: right })
    expect(walked.players).toStrictEqual([
      walk(world, start.doors, start.players[0], right, config),
      { id: "bob", place: inHall(19600, 23000) },
    ])
    expect(walked.players[0].talk).toBe(start.players[0].talk)
  })

  it("stays on a line with choices until one is picked", () => {
    const start = talking("needsRoom")
    const next = run(start, { ann: press }, { ann: hold }, {}, { ann: press })
    expect(next.players).toBe(start.players)
  })

  it.each<[string, PlayerInput]>([
    ["alone", pick("offerRoom5")],
    ["with E", { ...press, choice: "offerRoom5" }],
  ])("gets the answer to the choice they pick, %s", (_, input) => {
    const answered = run(talking("needsRoom"), { ann: input })
    const next = run(answered, { ann: hold })
    expect(next.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      ...saying("willWait", answered.step + config.replySteps),
      said: { choice: "offerRoom5", since: answered.step },
    })
  })

  it("is told that the guest waits for the key of the master bedroom", () => {
    const next = run(talking("needsRoom"), { ann: pick("offerMaster") })
    expect(next.players[0].talk).toEqual(
      saying("willWaitLonger", next.step + config.replySteps).talk,
    )
    expect(next.guests).toEqual([gus])
  })

  it("hears which room the guest would like, if they may choose", () => {
    const next = run(talking("needsRoom"), { ann: pick("letThemChoose") })
    expect(next.players[0].talk).toEqual(
      saying("choosesMaster", next.step + config.replySteps).talk,
    )
  })

  it.each(["", "toString", "__proto__", "0", "willWait"])(
    "stays where they are after a choice of %o, which isn't there",
    (choice) => {
      const start = talking("needsRoom")
      const input = { ...press, choice }
      expect(run(start, { ann: input }).players).toBe(start.players)
    },
  )

  it("isn't moved on by a choice that comes late", () => {
    // Pressing E twice before the screen shows the answer sends it twice.
    const start = talking("willWait")
    const late = { ...tap, choice: "noRoomTonight" }
    expect(run(start, { ann: late }).players).toBe(start.players)
    const guests = [{ ...gus, waited: null }]
    const notTalking = gameOf({ ann: below, bob: inside }, { guests })
    const inputs = { ann: pick("noRoomTonight"), bob: late }
    const next = run(notTalking, inputs)
    expect(next.players).toStrictEqual(notTalking.players)
    expect(next.guests).toBe(notTalking.guests)
  })

  it.each<Line>(["willWait", "assigned", "reassigned", "complaint"])(
    "ends the line %s by itself, once its last sentence has been said",
    (line) => {
      const start = talking(line)
      const before = run(start, ...idle(saidOut(line) - 1 - start.step))
      expect(before.players).toStrictEqual(start.players)
      const next = run(before, {})
      expect(next.step).toBe(saidOut(line))
      expect(next.players).toStrictEqual([
        { id: "ann", place: below },
        start.players[1],
      ])
    },
  )

  it("isn't ended by a press, on a line without answers", () => {
    const start = talking("willWait")
    const next = run(start, { ann: press }, { ann: hold }, {}, { ann: tap })
    expect(next.players).toStrictEqual(start.players)
  })

  it("ends each line on its own step, for two in different rooms", () => {
    const dan: Guest = { ...gus, id: "dan", place: inDen(5000, 8000) }
    const later = START + config.stepsPerSecond
    const start = gameOf(
      {},
      {
        guests: [gus, dan],
        players: [
          { id: "ann", place: below, ...saying("willWait", START) },
          {
            id: "bob",
            place: inDen(5000, 10000),
            ...saying("settledIn", later, "dan"),
          },
        ],
      },
    )
    const states = idle(saidOut("settledIn", later)).reduce(
      (all, inputs) => [...all, run(all.at(-1)!, inputs)],
      [start],
    )
    /** The first step on which they talk no more. */
    const ends = (index: number) =>
      states.find(({ players }) => !players[index].talk)?.step
    expect(ends(0)).toBe(saidOut("willWait"))
    expect(ends(1)).toBe(saidOut("settledIn", later))
  })

  describe("walking out of earshot of the guest", () => {
    const { unitsPerTile, playerSpeed } = config
    const { noneTiles } = config.earshot
    /** A step's walk short of earshot's far end, down the hall from gus. */
    const atEdge = inHall(
      gus.place.x,
      gus.place.y + noneTiles * unitsPerTile - playerSpeed / 2,
    )
    const away = { ...NO_INPUT, moveY: 1 } as const
    const back = { ...NO_INPUT, moveY: -1 } as const
    const dan: Guest = { ...gus, id: "dan", place: inDen(5000, 8000) }
    const atDan = inDen(5000, 10000)

    it("ends the talk with no answer, and the guest goes on, unanswered and ignored", () => {
      const start = talking("needsRoom", {
        players: [{ id: "ann", place: atEdge, ...saying("needsRoom", START) }],
      })
      const kept = run(start, { ann: back })
      expect(kept.players[0].talk).toEqual(start.players[0].talk)
      const next = run(start, { ann: away })
      expect(next.players).toStrictEqual([
        { id: "ann", place: { ...atEdge, y: atEdge.y + playerSpeed } },
      ])
      const untalked = gameOf({ ann: atEdge })
      const [left] = run(untalked, { ann: away }).guests
      const { unanswered } = next.guests[0]
      expect(unanswered).toBeGreaterThan(left.unanswered)
      const { kept: _, ...rest } = left
      void _
      expect(next.guests).toStrictEqual([
        { ...rest, answer: "none", ignored: true, unanswered },
      ])
      expect(next.payments).toBe(start.payments)
    })

    it("ends a line that has been answered with what comes of it", () => {
      const talkingAt = (line: Line) =>
        talking(line, {
          players: [{ id: "ann", place: atEdge, ...saying(line, START) }],
        })
      expect(run(talkingAt("turnedAway"), { ann: away }).guests).toEqual([])
      const chose = run(talkingAt("choosesMaster"), { ann: away })
      expect(chose.guests[0].asked).toBe(true)
      const complaining = { ...gus, plan: "complain", room: "den" } as const
      const back = talking("willLookAgain", {
        guests: [complaining],
        players: [
          { id: "ann", place: atEdge, ...saying("willLookAgain", START) },
        ],
      })
      const sent = run(back, { ann: away })
      expect(sent.players[0].talk).toBeUndefined()
      expect(sent.guests[0].plan).toBe("walk")
    })

    it("ignores the guest once, however often", () => {
      const ignored = { ...gus, ignored: true } as const
      const start = talking("needsRoom", {
        guests: [ignored],
        players: [{ id: "ann", place: atEdge, ...saying("needsRoom", START) }],
      })
      const [left] = run(start, { ann: away }).guests
      expect(left).toMatchObject({ answer: "none", ignored: true })
    })

    it("doesn't ignore a guest whose line has no answers", () => {
      const start = talking("willWait", {
        players: [{ id: "ann", place: atEdge, ...saying("willWait", START) }],
      })
      const next = run(start, { ann: away })
      expect(next.players[0].talk).toBeUndefined()
      expect(next.guests[0].ignored).toBeUndefined()
    })

    it("ends only that player's talk, with another talking in another room", () => {
      const start = gameOf(
        {},
        {
          guests: [gus, dan],
          players: [
            { id: "ann", place: atEdge, ...saying("needsRoom", START) },
            { id: "bob", place: atDan, ...saying("needsRoom", START, "dan") },
          ],
        },
      )
      const next = run(start, { ann: away, bob: away })
      expect(next.players[0].talk).toBeUndefined()
      expect(next.guests.map(({ ignored }) => ignored)).toEqual([
        true,
        undefined,
      ])
      expect(next.players[1]).toStrictEqual({
        id: "bob",
        place: { ...atDan, y: atDan.y + playerSpeed },
        ...saying("needsRoom", START, "dan"),
      })
    })

    it("ends it even with another player by the guest, who is asked next", () => {
      const start = gameOf(
        {},
        {
          players: [
            { id: "ann", place: atEdge, ...saying("needsRoom", START) },
            { id: "bob", place: below },
          ],
        },
      )
      expect(tapsIn(start).bob).toBeNull()
      const next = run(start, { ann: away, bob: tap })
      // Now that nobody talks to gus, he asks bob again at once, in short.
      expect(next.players).toStrictEqual([
        { id: "ann", place: { ...atEdge, y: atEdge.y + playerSpeed } },
        { id: "bob", place: below, ...saying("needsRoomAgain", next.step) },
      ])
    })
  })

  it("goes on with what they hold E for as it ends, and needs a new press to talk", () => {
    const mud = { ...below, width: 2000, height: 1000, id: "mud", work: 0 }
    const start = talking("willWait", { mud: [mud], ...lastOf("willWait") })
    const ended = run(start, { ann: press })
    expect(ended.players[0].talk).toBeUndefined()
    const held = Array.from({ length: 10 }, () => ({ ann: hold }))
    const later = run(ended, ...held, {})
    expect(later.players[0]).toEqual({ id: "ann", place: below })
    expect(later.mud[0].work).toBeGreaterThan(0)
    const again = run(later, { ann: tap })
    expect(again.players[0].talk).toEqual(
      saying("waitsForKey", again.step).talk,
    )
  })
})

describe("an answer that a player picks", () => {
  const { answerSteps } = config

  it("is over their head from the next step, for as long as the config says", () => {
    const answered = run(talking("needsRoom"), { ann: pick("offerRoom5") })
    const said = { choice: "offerRoom5", since: answered.step }
    expect(answered.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      ...saying("willWait", answered.step + config.replySteps),
      said,
    })
    const last = run(answered, ...idle(answerSteps - 1))
    expect(last.players[0].said).toEqual(said)
    const gone = run(last, {})
    expect(gone.step).toBe(said.since + answerSteps)
    expect(gone.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      ...saying("willWait", answered.step + config.replySteps),
    })
  })

  it("stays as long after the talk has ended, out of earshot", () => {
    const { unitsPerTile, playerSpeed } = config
    const atEdge = inHall(
      gus.place.x,
      gus.place.y + config.earshot.noneTiles * unitsPerTile - playerSpeed / 2,
    )
    const start = talking("needsRoom", {
      players: [{ id: "ann", place: atEdge, ...saying("needsRoom", START) }],
    })
    const answered = run(start, { ann: pick("offerRoom5") })
    const away = { ann: { ...NO_INPUT, moveY: 1 } } as const
    const walked = run(answered, away)
    expect(walked.players[0].talk).toBeUndefined()
    expect(walked.players[0].said).toEqual({
      choice: "offerRoom5",
      since: answered.step,
    })
    const gone = run(walked, ...idle(answered.step + answerSteps - walked.step))
    expect(gone.players[0].said).toBeUndefined()
  })

  it("is each player's own, for two in different rooms", () => {
    const dan: Guest = { ...gus, id: "dan", place: inDen(5000, 8000) }
    const start = gameOf(
      {},
      {
        step: asked("needsRoom"),
        guests: [gus, dan],
        players: [
          { id: "ann", place: below, ...saying("needsRoom", START) },
          {
            id: "bob",
            place: inDen(5000, 10000),
            ...saying("needsRoom", START, "dan"),
          },
        ],
      },
    )
    const first = run(start, { ann: pick("offerMaster") })
    const second = run(first, { bob: pick("letThemChoose") })
    expect(second.players.map(({ said }) => said)).toEqual([
      { choice: "offerMaster", since: first.step },
      { choice: "letThemChoose", since: second.step },
    ])
    const later = run(second, ...idle(first.step + answerSteps - second.step))
    expect(later.players.map(({ said }) => said)).toEqual([
      undefined,
      { choice: "letThemChoose", since: second.step },
    ])
  })
})

const annHas = { kind: "player", id: "ann" } as const
const bobHas = { kind: "player", id: "bob" } as const
const gusHas = { kind: "guest", id: "gus" } as const

it("knows what each player is being told", () => {
  const talk = { guest: "soaked-guest", line: "needsRoom", since: 0 } as const
  const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
  const { players } = game
  const state = {
    ...game,
    step: asked("needsRoom", 0),
    players: [{ ...players[0], talk }, players[1]],
  }
  expect(toldTo(innWorld, state, "ann")).toEqual({
    line: "needsRoom",
    choices: ["cleanFirst"],
  })
  expect(toldTo(innWorld, state, "bob")).toBeNull()
  expect(toldTo(innWorld, state, "cid")).toBeNull()
})

describe("a guest's question", () => {
  const allAnswers = [
    "offerRoom5",
    "offerMaster",
    "letThemChoose",
    "noRoomTonight",
  ]

  it("has its answers only once its last sentence has typed out", () => {
    const start = talking("needsRoom", { step: START })
    const asked = askedAt("needsRoom", START, config)
    const before = run(start, ...idle(asked - 1 - start.step))
    expect(toldTo(world, before, "ann")).toEqual({
      line: "needsRoom",
      choices: [],
    })
    const tooSoon = run(before, { ann: pick("offerRoom5") })
    expect(tooSoon.step).toBe(asked)
    expect(tooSoon.players).toStrictEqual(start.players)
    expect(toldTo(world, tooSoon, "ann")?.choices).toEqual(allAnswers)
  })

  it("is answered once the player's answer has been said", () => {
    const answered = run(talking("needsRoom"), { ann: pick("offerRoom5") })
    expect(answered.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      ...saying("willWait", answered.step + config.replySteps),
      said: { choice: "offerRoom5", since: answered.step },
    })
  })

  it("ends a reply without answers once it has been said, after the wait", () => {
    const answered = run(talking("needsRoom"), { ann: pick("offerRoom5") })
    const end = saidOut("willWait", answered.step + config.replySteps)
    const before = run(answered, ...idle(end - 1 - answered.step))
    expect(before.players[0].talk).toBeDefined()
    expect(run(before, {}).players[0].talk).toBeUndefined()
  })

  it("is only a reminder, with nothing to answer, from one who was answered and waits for a key", () => {
    const next = run(gameOf({ ann: below }), { ann: press })
    expect(next.players[0].talk).toEqual(saying("waitsForKey", next.step).talk)
    const later = run(
      next,
      ...idle(askedAt("waitsForKey", next.step) - next.step),
    )
    expect(toldTo(world, later, "ann")?.choices).toEqual([])
  })
})

describe('"I\'ll be right with you"', () => {
  const later = pick("rightWithYou")
  const { unitsPerTile, playerSpeed } = config
  const { allTiles, noneTiles } = config.earshot
  const away = { ...NO_INPUT, moveY: 1 } as const
  const dan: Guest = { ...asking, id: "dan", place: inDen(5000, 8000) }
  const atDan = inDen(5000, 10000)

  it("is said over their head, and ends the talk, with the guest told", () => {
    const start = talking("needsRoom", { guests: [asking] })
    const told = run(start, { ann: later })
    expect(told.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      said: { choice: "rightWithYou", since: told.step },
    })
    expect(told.guests).toStrictEqual([
      {
        ...{ ...asking, waited: told.guests[0].waited, answer: "told" },
        kept: 1,
      },
    ])
    const gone = run(told, ...idle(config.answerSteps))
    expect(gone.players[0]).toStrictEqual({ id: "ann", place: below })
  })

  it("lets them walk on as they say it", () => {
    const start = talking("needsRoom", { guests: [asking] })
    const told = run(start, { ann: { ...later, moveX: 1 } })
    expect(told.players[0].talk).toBeUndefined()
    const right = { ...NO_INPUT, moveX: 1 } as const
    expect(told.players[0].place).toEqual(
      walk(world, start.doors, start.players[0], right, config).place,
    )
    expect(told.players[0].place).not.toEqual(below)
    expect(told.guests[0].answer).toBe("told")
  })

  it("keeps their patience as it was", () => {
    // As for one who was answered, and is left to wait as long
    const start = talking("needsRoom", { guests: [asking] })
    const told = run(start, { ann: later }, ...idle(10))
    const answered = gameOf({ ann: atGus }, { guests: [gus] })
    const left = run(answered, ...idle(11))
    expect(told.guests[0].waited).toBe(left.guests[0].waited)
    expect(told.guests[0].waited).toBeGreaterThan(0)
  })

  it("does nothing on a line with no answers, or for one who isn't talking", () => {
    const start = talking("willWait")
    const next = run(start, { ann: later })
    expect(next.players).toBe(start.players)
    const idleGame = gameOf({ ann: atGus }, { guests: [gus] })
    expect(run(idleGame, { ann: later }).players).toBe(idleGame.players)
  })

  it("isn't ignoring them, once one walks off", () => {
    const start = talking("needsRoom", { guests: [asking] })
    const told = run(start, { ann: later })
    const far = Math.ceil((noneTiles * unitsPerTile) / playerSpeed) + 1
    const gone = run(
      told,
      ...Array.from({ length: far }, () => ({ ann: away })),
    )
    expect(gone.guests[0].ignored).toBeUndefined()
    expect(gone.guests[0].answer).toBe("told")
  })

  it("comes before walking out of earshot in the same step", () => {
    const atEdge = inHall(
      gus.place.x,
      gus.place.y + noneTiles * unitsPerTile - playerSpeed / 2,
    )
    const start = talking("needsRoom", {
      guests: [asking],
      players: [{ id: "ann", place: atEdge, ...saying("needsRoom", START) }],
    })
    const next = run(start, { ann: { ...later, moveY: 1 } })
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests[0]).toMatchObject({ answer: "told" })
    expect(next.guests[0].ignored).toBeUndefined()
  })

  it("keeps them from speaking first with anyone, until someone taps them", () => {
    const near = inHall(
      asking.place.x,
      asking.place.y + allTiles * unitsPerTile,
    )
    const start = gameOf(
      {},
      {
        guests: [asking],
        players: [
          { id: "ann", place: below, ...saying("needsRoom", START) },
          { id: "bob", place: near },
        ],
      },
    )
    const told = run(start, { ann: later })
    const waited = run(told, ...idle(saidOut("needsRoom") - START))
    expect(waited.players.map(({ talk }) => talk)).toEqual([
      undefined,
      undefined,
    ])
    // In short, as they have asked already
    const tapped = run(waited, { ann: tap })
    expect(tapped.players[0].talk).toEqual(
      saying("needsRoomAgain", tapped.step).talk,
    )
  })

  it("leaves a guest who is talked to again ignored, if they are walked off from", () => {
    const told = { ...asking, answer: "told" } as const
    const atEdge = inHall(
      gus.place.x,
      gus.place.y + noneTiles * unitsPerTile - playerSpeed / 2,
    )
    const start = gameOf(
      {},
      {
        guests: [told],
        players: [
          { id: "ann", place: atEdge, ...saying("needsRoomAgain", START) },
        ],
      },
    )
    const next = run(start, { ann: away })
    expect(next.guests[0]).toMatchObject({ answer: "none", ignored: true })
  })

  it("is each player's own, for two in different rooms", () => {
    const start = gameOf(
      {},
      {
        guests: [asking, dan],
        players: [
          { id: "ann", place: below, ...saying("needsRoom", START) },
          { id: "bob", place: atDan, ...saying("needsRoom", START, "dan") },
        ],
      },
    )
    const next = run(start, { ann: later })
    expect(next.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      said: { choice: "rightWithYou", since: next.step },
    })
    expect(next.players[1]).toStrictEqual(start.players[1])
    expect(next.guests.map(({ answer }) => answer)).toEqual(["told", undefined])
    const both = run(start, { ann: later, bob: later })
    expect(both.guests.map(({ answer }) => answer)).toEqual(["told", "told"])
    expect(both.players.map(({ said }) => said?.choice)).toEqual([
      "rightWithYou",
      "rightWithYou",
    ])
  })
})

describe("letting a guest choose", () => {
  it("is remembered of them once the conversation ends", () => {
    const pat = { ...gus, id: "pat", waited: null }
    const start = talking("choosesMaster", {
      guests: [pat, gus],
      ...lastOf("choosesMaster"),
    })
    const next = run(start, {})
    expect(next).toStrictEqual({
      ...start,
      step: start.step + 1,
      players: [{ id: "ann", place: below }, start.players[1]],
      guests: [pat, { ...gus, asked: true, waited: 1, kept: 1 }],
    })
  })
})

describe("turning a guest away", () => {
  it("sends them off once the conversation ends", () => {
    const start = talking("needsRoom")
    const told = run(start, { ann: pick("noRoomTonight") })
    expect(told.players[0]).toEqual({
      id: "ann",
      place: below,
      ...saying("turnedAway", told.step + config.replySteps),
      said: { choice: "noRoomTonight", since: told.step },
    })
    expect(told.guests).toBe(start.guests)
    const said = saidOut("turnedAway", told.step + config.replySteps)
    const before = run(told, ...idle(said - 1 - told.step))
    expect(before.guests).toBe(start.guests)
    const next = run(before, {})
    expect(next).toStrictEqual({
      ...start,
      step: said,
      players: [{ id: "ann", place: below }, start.players[1]],
      guests: [],
    })
  })

  it("leaves the other guests", () => {
    const pat = { ...gus, id: "pat", waited: null }
    const start = talking("turnedAway", {
      guests: [pat, gus],
      ...lastOf("turnedAway"),
    })
    expect(run(start, {}).guests).toEqual([pat])
  })

  it.each<Partial<Guest>>([
    { plan: "walk", room: "den" },
    { plan: "complain", room: "den" },
  ])("only works on one who is still waiting: %#", (change) => {
    const guests = [{ ...gus, ...change }]
    const start = talking("turnedAway", { guests, ...lastOf("turnedAway") })
    const next = run(start, {})
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests).toMatchObject([{ id: "gus", ...change }])
  })

  it("ends the conversation even if they are gone", () => {
    const start = talking("turnedAway", {
      guests: [],
      ...lastOf("turnedAway"),
    })
    const next = run(start, {})
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests).toEqual([])
  })

  it("leaves the key with a friend who stands there with one", () => {
    const keys = { den: "rack", loft: bobHas } as const
    const players = [
      { id: "ann", place: below, ...saying("turnedAway", START) },
      { id: "bob", place: atGus },
    ]
    for (const each of [players, players.toReversed()]) {
      const start = gameOf({}, { players: each, keys, ...lastOf("turnedAway") })
      const next = run(start, { bob: press })
      expect(next.guests).toEqual([])
      expect(next.keys).toBe(keys)
      expect(next.payments).toEqual([])
      // His tap was at the door, as she was still talking to the guest.
      expect(next.doors).toEqual({ "den/hall": true })
      expect(next.players.find(({ id }) => id === "bob")?.place).toEqual(atGus)
    }
  })
})

describe("a tap at a guest while carrying a key", () => {
  const complaining: Guest = { ...gus, plan: "complain", room: "den" }

  it("gives a waiting guest the key and the room, to pay for later", () => {
    const keys = { den: "rack", loft: annHas } as const
    const start = gameOf({ ann: below, bob: inside }, { keys })
    const next = run(start, { ann: press })
    expect(next).toStrictEqual({
      ...start,
      step: 1,
      players: [
        { id: "ann", place: below, ...saying("assigned", next.step) },
        { id: "bob", place: inside },
      ],
      keys: { den: "rack", loft: gusHas },
      guests: [{ ...asking, plan: "walk", room: "loft" }],
    })
  })

  it("swaps a complaining guest's key and room", () => {
    const keys = { den: annHas, loft: gusHas }
    const guests = [{ ...complaining, room: "loft" }]
    const start = gameOf({ ann: below }, { keys, guests })
    const next = run(start, { ann: press })
    expect(next).toStrictEqual({
      ...start,
      step: 1,
      players: [
        { id: "ann", place: below, ...saying("reassigned", next.step) },
      ],
      keys: { den: gusHas, loft: "rack" },
      guests: [{ ...asking, plan: "walk", room: "den", moved: true }],
    })
  })

  it.each([
    ["walk", "assigned"],
    ["stay", "settledIn"],
    ["return", "complaint"],
  ] as const)("keeps the key from a guest whose plan is %s", (plan, line) => {
    const keys = { den: gusHas, loft: annHas } as const
    const guests = [{ ...gus, plan, room: "den" }]
    const start = gameOf({ ann: below }, { keys, guests })
    const next = run(start, { ann: press })
    expect(next.players[0].talk).toEqual(saying(line, next.step).talk)
    expect([next.keys, next.guests]).toEqual([keys, guests])
    expect(next.payments).toEqual([])
  })

  it.each<[Guest, Line]>([
    [gus, "waitsForKey"],
    [complaining, "asksIfReady"],
  ])("keeps the key to a room that already has a guest: %#", (guest, line) => {
    const pat: Guest = {
      ...gus,
      id: "pat",
      place: inside,
      plan: "stay",
      ...asleepSince(CONFIG.startMinute),
      room: "loft",
    }
    const keys = { den: "rack", loft: annHas } as const
    const guests = [guest, pat]
    const start = gameOf({ ann: below }, { keys, guests })
    const next = run(start, { ann: press })
    expect(next.players[0].talk).toEqual(saying(line, next.step).talk)
    expect([next.keys, next.guests]).toEqual([keys, guests])
    expect(next.payments).toEqual([])
  })

  it("does nothing with a key someone else carries", () => {
    const keys = { den: "rack", loft: bobHas } as const
    const start = gameOf({ ann: below, bob: inside }, { keys })
    const next = run(start, { ann: press })
    expect(next.players[0].talk).toEqual(saying("waitsForKey", next.step).talk)
    expect(next.keys).toBe(start.keys)
  })

  it.each<[Guest, Line]>([
    [gus, "assigned"],
    [{ ...complaining, room: "attic" }, "reassigned"],
  ])(
    "gives one key when two players hand one each at once: %#",
    (guest, line) => {
      const attic: Keys = guest.room ? { attic: gusHas } : {}
      const keys: Keys = { ...attic, den: annHas, loft: bobHas }
      const start = gameOf(
        { ann: below, bob: atGus },
        { keys, guests: [guest] },
      )
      const both = { ann: press, bob: press }
      const rackedAttic = guest.room ? { attic: "rack" } : {}

      const next = run(start, both)
      expect(next.keys).toEqual({ ...rackedAttic, den: gusHas, loft: bobHas })
      expect(next.guests[0].room).toBe("den")
      expect(next.players).toStrictEqual([
        { id: "ann", place: below, ...saying(line, next.step) },
        { id: "bob", place: atGus },
      ])

      const players = start.players.toReversed()
      const reversed = run({ ...start, players }, both)
      expect(reversed.keys).toEqual({
        ...rackedAttic,
        den: annHas,
        loft: gusHas,
      })
      expect(reversed.guests[0].room).toBe("loft")
    },
  )

  it("gives nothing when a friend without a key gets to the guest first", () => {
    const keys = { den: "rack", loft: bobHas } as const
    const start = gameOf({ ann: below, bob: atGus }, { keys })
    const both = { ann: press, bob: press }
    const next = run(start, both)
    expect(next.players).toStrictEqual([
      { id: "ann", place: below, ...saying("waitsForKey", next.step) },
      { id: "bob", place: atGus },
    ])
    expect(next.keys).toEqual(keys)
    expect(next.guests).toEqual([gus])
    expect(next.payments).toEqual([])

    const players = start.players.toReversed()
    const reversed = run({ ...start, players }, both)
    expect(reversed.players).toStrictEqual([
      { id: "bob", place: atGus, ...saying("assigned", reversed.step) },
      { id: "ann", place: below },
    ])
    expect(reversed.keys).toEqual({ den: "rack", loft: gusHas })
    expect(reversed.guests).toEqual([{ ...asking, plan: "walk", room: "loft" }])
  })

  it("works in the step a friend turns another guest away", () => {
    const pat: Guest = { ...gus, id: "pat", place: inside }
    const keys = { den: "rack", loft: bobHas } as const
    const players = [
      { id: "ann", place: below, ...saying("turnedAway", START) },
      { id: "bob", place: inside },
    ]
    for (const each of [players, players.toReversed()]) {
      const start = gameOf(
        {},
        { players: each, keys, guests: [gus, pat], ...lastOf("turnedAway") },
      )
      const next = run(start, { bob: press })
      const { answer: _, ...setOff } = pat
      void _
      expect(next.guests).toEqual([{ ...setOff, plan: "walk", room: "loft" }])
      expect(next.keys).toEqual({
        den: "rack",
        loft: { kind: "guest", id: "pat" },
      })
      const talks = Object.fromEntries(
        next.players.map(({ id, talk }) => [id, talk]),
      )
      expect(talks).toEqual({
        ann: undefined,
        bob: saying("assigned", next.step, "pat").talk,
      })
    }
  })

  it("can be a friend's, once the one who was talking is done", () => {
    const keys = { den: "rack", loft: bobHas } as const
    const players = [
      { id: "ann", place: below, ...saying("willWait", START) },
      { id: "bob", place: below },
    ]
    const both = { ann: tap, bob: tap }
    const ended = run(
      gameOf({}, { players, keys, ...lastOf("willWait") }),
      both,
    )
    // She was still talking as the step began, so his tap had nothing to do.
    expect(ended.players.map(({ talk }) => talk)).toEqual([
      undefined,
      undefined,
    ])
    const given = run(ended, { bob: tap })
    expect(given.players[1].talk).toEqual(saying("assigned", given.step).talk)
    expect(given.keys.loft).toEqual(gusHas)
    const said = saidOut("assigned", given.step)
    const after = run(given, ...idle(said - given.step))
    expect(after.players[1].talk).toBeUndefined()
  })
})

/** Where the opening guest waits. */
const atDesk = innBefore.desk

/** With the guest waiting, and every key on the rack. */
it("talks from all around a guest in the hallway, past keys and doors", () => {
  const game = {
    ...createGame(innBefore, { seed: 1, players: ["ann"] }),
    guests: [{ ...gus, place: atDesk }],
  }
  const taps = areasOf(innBefore.rooms.hallway, (x, y) => {
    const place = inRoom("hallway", { x, y }, innBefore)
    // Its right and bottom edges are in no room.
    if (findRoom(innBefore, place) !== "hallway") return null
    const ann = { id: "ann", place }
    return interactionsOf(innBefore, game, ann, CONFIG).tap?.kind ?? null
  })
  expect(taps).toEqual({
    takeKey: [
      "y 144-144: x 544-560 584-600",
      "y 152-152: x 528-616",
      "y 160-168: x 520-624",
      "y 176-192: x 512-632",
      "y 200-208: x 520-624",
      "y 216-216: x 528-616",
      "y 224-224: x 544-560 584-600",
    ],
    door: [
      "y 160-160: x 96-160 352-416 632-672",
      "y 168-168: x 80-176 336-432 632-688",
      "y 176-184: x 72-184 328-440 640-696",
      "y 192-192: x 64-192 320-448 640-704",
      "y 200-208: x 64-192 320-448 632-704",
      "y 216-216: x 64-192 320-448 624-704",
      "y 224-224: x 64-192 320-448 608-704",
      "y 232-240: x 72-184 328-440 600-696",
      "y 248-248: x 80-176 336-432 600-688",
      "y 256-256: x 96-160 352-416 608-672",
    ],
    talk: [
      "y 200-200: x 512-512",
      "y 208-208: x 504-512",
      "y 216-216: x 504-520",
      "y 224-224: x 496-536 568-576",
      "y 232-256: x 496-592",
      "y 264-272: x 504-584",
      "y 280-280: x 512-576",
      "y 288-288: x 528-560",
    ],
  })
})

describe("the key a tap at a guest would give", () => {
  const complaining: Guest = { ...gus, plan: "complain", room: "den" }
  const pat: Guest = { ...gus, id: "pat", place: inside, room: "loft" }
  const withLoft: Keys = { den: "rack", loft: annHas }

  it.each<[string, Change, string | null]>([
    ["the one carried", { keys: withLoft }, "loft"],
    ["none carried", {}, null],
    ["a friend's", { keys: { den: "rack", loft: bobHas } }, null],
    ["to a complaint", { keys: withLoft, guests: [complaining] }, "loft"],
    [
      "to someone staying",
      {
        keys: withLoft,
        guests: [{ ...complaining, plan: "stay" }],
      },
      null,
    ],
    ["to a taken room", { keys: withLoft, guests: [gus, pat] }, null],
  ])("is what the tap then gives: %s", (_, change, room) => {
    const start = gameOf({ ann: below, bob: inside }, change)
    expect(keyToGive(start, "ann", "gus")).toBe(room)
    const { keys } = run(start, { ann: press })
    const given = Object.keys(keys).filter(
      (each) => keys[each] !== start.keys[each] && keys[each] !== "rack",
    )
    expect(given).toEqual(room ? [room] : [])
  })

  it("is none for a guest who isn't there", () => {
    expect(
      keyToGive(gameOf({ ann: below }, { keys: withLoft }), "ann", "pat"),
    ).toBeNull()
  })
})

describe("talking across a counter", () => {
  /** Staff stand south of it here, and guests north of it. */
  const counter: Counter = {
    room: "hall",
    behind: box(20000, 36000, 20000, 6000),
    front: box(20000, 26000, 20000, 4000),
  }
  const withCounter: World = { ...world, counter }
  // Nearly four tiles from gus, where nothing else is in reach
  const behind = inHall(30000, 40000)

  const tapFrom = (
    place: Place,
    change: Change = {},
    inWorld: World = withCounter,
  ) => {
    const state = gameOf({ ann: place }, change)
    deepFreeze([inWorld, state])
    return interactionsOf(inWorld, state, state.players[0], CONFIG).tap
  }

  it("reaches a guest who waits or complains there, from all over behind", () => {
    const complaining: Guest = { ...gus, plan: "complain", room: "den" }
    const { x, y, width, height } = counter.behind
    for (const guests of [[gus], [complaining]]) {
      for (const place of [
        behind,
        inHall(x, y),
        inHall(x + width, y + height),
      ]) {
        expect(tapFrom(place, { guests })).toEqual(talkTo("gus"))
      }
    }
    // Only a counter does that.
    expect(tapFrom(behind, {}, world)).toBeNull()
  })

  it("reaches nobody from anywhere else", () => {
    const { x, y, height } = counter.behind
    expect(tapFrom(inHall(x - 1, y + 10))).toBeNull()
    expect(tapFrom(inHall(x + 10, y - 1))).toBeNull()
    expect(tapFrom(inHall(x + 10, y + height + 1))).toBeNull()
    expect(tapFrom(inDen(behind.x, behind.y))).toBeNull()
  })

  it("reaches nobody who is elsewhere, on their way or talked to", () => {
    const { x, y } = counter.front
    const away = [
      { ...gus, place: inHall(x - 1, y) },
      { ...gus, place: inHall(x, y - 1) },
      { ...gus, place: inDen(gus.place.x, gus.place.y) },
      { ...gus, plan: "walk", room: "den" },
      { ...gus, plan: "return", room: "den" },
    ] as const
    for (const guest of away)
      expect(tapFrom(behind, { guests: [guest] })).toBeNull()

    const talk = { guest: "gus", line: "needsRoom", since: START } as const
    const players = [
      { id: "ann", place: behind },
      { id: "bob", place: behind, talk },
    ]
    expect(tapFrom(behind, { players })).toBeNull()
  })

  it("picks the nearest of several who wait", () => {
    const pat = { ...gus, id: "pat", place: inHall(27000, 28000) }
    const guests = [gus, pat]
    expect(tapFrom(inHall(29001, 40000), { guests })).toEqual(talkTo("gus"))
    expect(tapFrom(inHall(28999, 40000), { guests })).toEqual(talkTo("pat"))
  })

  it("goes ahead of the keys and doors, which are for who stands past it", () => {
    // Over the hooks and the door, with gus further down
    const near: World = {
      ...withCounter,
      counter: { ...counter, behind: box(20000, 22000, 20000, 1500) },
    }
    const low = [{ ...gus, place: inHall(31000, 29900) }]
    for (const x of [21000, 33000]) {
      const at = inHall(x, 23000)
      expect(tapFrom(at, { guests: low }, near)).toEqual(talkTo("gus"))
      expect(tapFrom(at, { guests: [] }, near)).toBeNull()
      // Only in the counter's own room
      const elsewhere = { ...near.counter!, room: "den" }
      const tap = tapFrom(at, { guests: [] }, { ...near, counter: elsewhere })
      expect(tap?.kind).toBe(x === 21000 ? "takeKey" : "door")
    }
    expect(tapFrom(inHall(21000, 23501), { guests: low }, near)).toEqual({
      ...{ kind: "takeKey", room: "den" },
    })
    expect(tapFrom(inHall(33000, 23501), { guests: low }, near)).toEqual(open)
  })

  it("starts a talk, and hands over the key one carries", () => {
    const keys: Keys = { den: { kind: "player", id: "ann" }, loft: "rack" }
    const start = gameOf({ ann: behind }, { keys })
    const input = { ...NO_INPUT, interactPressed: true }
    const next = frozenTick(withCounter, start, { ann: input }, config)
    expect(toldTo(withCounter, next, "ann")?.line).toBe("assigned")
    expect(next.players[0].place).toEqual(behind)
    expect(next.keys.den).toEqual({ kind: "guest", id: "gus" })
  })
})

describe("a guest who speaks first", () => {
  const { unitsPerTile } = config
  const { allTiles } = config.earshot
  /** So many tiles and units down the hall from gus. */
  const downFrom = ({ place }: Guest, tiles: number, units = 0) =>
    inHall(place.x, place.y + tiles * unitsPerTile + units)

  it("starts with a player who comes within earshot's near end", () => {
    const start = gameOf(
      { ann: downFrom(asking, allTiles), bob: downFrom(asking, allTiles, 1) },
      { guests: [asking] },
    )
    const next = run(start, {})
    expect(next.players).toStrictEqual([
      {
        id: "ann",
        place: start.players[0].place,
        ...saying("needsRoom", next.step),
      },
      start.players[1],
    ])
    expect(
      run(
        gameOf({ bob: downFrom(asking, allTiles, 1) }, { guests: [asking] }),
        {},
      ).players[0].talk,
    ).toBeUndefined()
  })

  it("starts with the nearer of two, or the first listed of two as near", () => {
    const far = downFrom(asking, allTiles)
    const near = downFrom(asking, allTiles - 1)
    const talkerIn = (places: Record<string, Place>) =>
      run(gameOf(places, { guests: [asking] }), {}).players.flatMap(
        ({ id, talk }) => (talk ? [id] : []),
      )
    expect(talkerIn({ ann: far, bob: near })).toEqual(["bob"])
    expect(talkerIn({ bob: near, ann: far })).toEqual(["bob"])
    const across = inHall(
      asking.place.x,
      asking.place.y - (near.y - asking.place.y),
    )
    expect(talkerIn({ ann: across, bob: near })).toEqual(["ann"])
    expect(talkerIn({ bob: near, ann: across })).toEqual(["bob"])
  })

  it("starts with nobody who is talking, reading the report or away", () => {
    const near = downFrom(asking, allTiles - 1)
    // Beside bob, who is talking to him
    const pat: Guest = { ...gus, id: "pat", place: near, answer: "given" }
    const far = downFrom(asking, allTiles)
    const busy: Player[] = [
      { id: "bob", place: near, ...saying("settledIn", START, "pat") },
      { id: "cid", place: near, reads: 0 },
      { id: "dee", place: near, away: true },
    ]
    const players = [...busy, { id: "ann", place: far }]
    const gone = { dee: { ...NO_INPUT, away: "briefly" } } as const
    const next = run(gameOf({}, { guests: [asking, pat], players }), gone)
    expect(next.players.map(({ talk }) => talk?.guest)).toEqual([
      "pat",
      undefined,
      undefined,
      "gus",
    ])
  })

  it.each<[string, Partial<Guest>]>([
    ["walking to their room", { plan: "walk", room: "den" }],
    ["looking at their room", { plan: "inspect", room: "den" }],
    ["settled in", { plan: "stay", room: "den" }],
    ["on the way back", { plan: "return", room: "den", wrong: "bed" }],
    ["answered, and waiting for a key", { answer: "given" }],
  ])("doesn't start when %s", (_, change) => {
    const guests = [{ ...asking, ...change }]
    const start = gameOf({ ann: below }, { guests })
    expect(run(start, {}).players).toStrictEqual(start.players)
  })

  it("starts again with nobody after they have been answered", () => {
    const start = gameOf({ ann: below }, { guests: [asking] })
    const spoke = run(start, {})
    const since = spoke.players[0].talk!.since
    const heardAll = run(spoke, ...idle(asked("needsRoom", since) - spoke.step))
    const answered = run(heardAll, { ann: pick("offerRoom5") })
    expect(answered.guests[0].answer).toBe("given")
    const heard = heardOut(world, answered, "ann", config)
    expect(heard.players[0].talk).toBeUndefined()
    const later = run(heard, ...idle(saidOut("needsRoom") - START))
    expect(later.players).toStrictEqual(heard.players)
  })

  it("has something to say again once they set off for a room", () => {
    const given = { ...asking, answer: "given" } as const
    const keys = { den: annHas, loft: "rack" } as const
    const keyed = run(gameOf({ ann: below }, { keys, guests: [given] }), {
      ann: press,
    })
    expect(keyed.guests).toStrictEqual([
      { ...asking, plan: "walk", room: "den" },
    ])
    const complaining = { ...given, plan: "complain", room: "den" } as const
    const back = talking("willLookAgain", {
      guests: [complaining],
      ...lastOf("willLookAgain"),
    })
    const sent = run(back, {})
    expect(sent.guests).toStrictEqual([
      { ...asking, plan: "walk", room: "den" },
    ])
  })

  it("leaves a player who brings a key for them to give it", () => {
    const keys = { den: annHas, loft: "rack" } as const
    const places = { ann: below, bob: downFrom(asking, allTiles) }
    const start = gameOf(places, { keys, guests: [asking] })
    const next = run(start, {})
    expect(next.players.map(({ talk }) => talk?.line)).toEqual([
      undefined,
      "needsRoom",
    ])
    const alone = gameOf({ ann: below }, { keys, guests: [asking] })
    const given = run(alone, {}, { ann: press })
    expect(given.guests[0]).toMatchObject({ plan: "walk", room: "den" })
    expect(given.players[0].talk).toEqual(saying("assigned", given.step).talk)
  })

  it("starts with one player each, for two guests in two rooms", () => {
    const dan: Guest = { ...asking, id: "dan", place: inside }
    const places = { ann: below, bob: inDen(inside.x - DEN_X, inside.y + 2000) }
    const next = run(gameOf(places, { guests: [asking, dan] }), {})
    expect(next.players.map(({ talk }) => talk)).toEqual([
      saying("needsRoom", next.step).talk,
      saying("needsRoom", next.step, "dan").talk,
    ])
  })

  it("is ignored when a door that someone else shuts ends the talk", () => {
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "lobby",
    )!
    // Ann in the hallway, talking through the open door to a guest a little
    // into the lobby, and bob in front of the door, to shut it.
    // Both are a little off its doorway, as it can't be shut on them.
    const ann = { x: door.x + door.width / 2 - 1, y: door.y + door.height / 2 }
    const place = { ...ann, x: ann.x + (allTiles - 1 / 2) * unitsPerTile }
    const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
    const talk = {
      guest: game.guests[0].id,
      line: "needsRoom",
      since: 0,
    } as const
    const start: GameState = {
      ...game,
      players: [
        { id: "ann", place: ann, talk },
        { id: "bob", place: ann },
      ],
      guests: [{ ...game.guests[0], place }],
      doors: { ...game.doors, [door.id]: true },
    }
    const shut = frozenTick(innWorld, start, { bob: tap })
    expect(shut.doors[door.id]).toBe(false)
    const next = frozenTick(innWorld, shut, {})
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests[0]).toMatchObject({ answer: "none", ignored: true })
  })

  it("never starts through a wall, but does through an open door", () => {
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === "lobby",
    )!
    // In front of the door in the hallway, and a little into the lobby
    const ann = { x: door.x + door.width / 2, y: door.y + door.height / 2 }
    const place = { ...ann, x: ann.x + (allTiles - 1 / 2) * unitsPerTile }
    expect([findRoom(innWorld, ann), findRoom(innWorld, place)]).toEqual([
      "hallway",
      "lobby",
    ])
    const game = createGame(innWorld, { seed: 1, players: ["ann"] })
    const start = {
      ...game,
      players: [{ id: "ann", place: ann }],
      guests: [{ ...game.guests[0], place }],
    }
    const shut = frozenTick(innWorld, start, {})
    expect(shut.players[0].talk).toBeUndefined()
    const doors = { ...start.doors, [door.id]: true }
    const open = frozenTick(innWorld, { ...start, doors }, {})
    expect(open.players[0].talk?.line).toBe("needsRoom")
  })

  it("does nothing with a press that was still waiting to be a tap or a hold, once it is let go", () => {
    // Mud under her, by the door, so that E waits to tell a tap from a hold.
    const mud = { ...atGus, width: 2000, height: 1000, id: "mud", work: 0 }
    const near = { ...asking, place: downFrom(gus, -1) }
    const start = gameOf({ ann: atGus }, { guests: [near], mud: [mud] })
    const spoke = run(start, { ann: press })
    expect(spoke.players[0]).toStrictEqual({
      id: "ann",
      place: atGus,
      workIn: 0,
      ...saying("needsRoom", spoke.step),
    })
    const heardAll = run(
      spoke,
      ...idle(asked("needsRoom", spoke.step) - spoke.step),
    )
    const answered = run(heardAll, { ann: pick("offerRoom5") })
    const heard = heardOut(world, answered, "ann", config)
    const after = run(heard, {}, {})
    expect(after.players[0].talk).toBeUndefined()
    expect(after.doors).toBe(start.doors)
    expect(after.mud).toEqual(start.mud)
  })

  it("leaves one who taps the guest to talk, and asks nobody else", () => {
    const places = { ann: below, bob: downFrom(asking, 0, 1000) }
    const start = gameOf(places, { guests: [asking] })
    const next = run(start, { ann: tap })
    expect(next.players).toStrictEqual([
      { id: "ann", place: below, ...saying("needsRoom", next.step) },
      { id: "bob", place: places.bob },
    ])
  })

  describe("left with no answer", () => {
    const { playerSpeed } = config
    const { noneTiles } = config.earshot
    const atEdge = downFrom(asking, noneTiles, -playerSpeed / 2)
    const away = { ann: { ...NO_INPUT, moveY: 1 } } as const
    const complaining: Guest = {
      ...{ ...asking, plan: "complain", room: "den", wrong: "bed" },
    }

    it("is what walking off from their question leaves them", () => {
      const players = [
        { id: "ann", place: atEdge, ...saying("needsRoom", START) },
      ]
      const left = run(gameOf({}, { guests: [asking], players }), away)
      expect(left.players[0].talk).toBeUndefined()
      expect(left.guests[0].answer).toBe("none")
    })

    it.each<[Guest, Line, Line]>([
      [asking, "needsRoom", "needsRoomAgain"],
      [complaining, "complaint", "complaintAgain"],
    ])(
      "has them ask only the short question of whoever comes near: %#",
      (guest, line, again) => {
        const left = { ...guest, answer: "none" } as const
        const near = downFrom(guest, allTiles)
        const asked = run(gameOf({ ann: near }, { guests: [left] }), {})
        expect(asked.players[0].talk).toEqual(saying(again, asked.step).talk)
        expect(DIALOGUE[again].choices).toEqual(DIALOGUE[line].choices)
      },
    )
  })
})

describe("guests and keys in random play", () => {
  const ids = ["ann", "bob", "cid", "dee"]
  const { "room-3": one, "room-1": two } = innBefore.guestRooms
  const { "room-3": ready, "room-1": messy } = innBefore.rooms
  /** The two more rooms are as far below rooms 3 and 1, clear of the inn. */
  const below = 40 * CONFIG.unitsPerTile
  const lower = <T extends Place>(thing: T): T => ({
    ...thing,
    y: thing.y + below,
  })
  /** A copy of a room, lower down, with its fixtures renamed. */
  const copied = (room: RoomMap, end: string): RoomMap => ({
    ...lower(room),
    walls: room.walls.map(lower),
    furniture: room.furniture.map(lower),
    floors: room.floors.map(lower),
    windows: room.windows.map(lower),
    lamps: room.lamps.map(lower),
    scenery: {
      rugs: room.scenery.rugs.map(lower),
      standing: room.scenery.standing.map(lower),
      hanging: room.scenery.hanging.map(lower),
      onTop: room.scenery.onTop.map(lower),
    },
    markers: Object.fromEntries(
      Object.entries(room.markers).map(([name, at]) => [name, lower(at)]),
    ),
    doors: room.doors.map((door) => ({
      ...lower(door),
      id: `hallway/room${end}`,
    })),
    ...(room.frontDoor && { frontDoor: lower(room.frontDoor) }),
    fixtures: room.fixtures.map((each) => ({
      ...lower(each),
      id: `${each.id}${end}`,
    })),
    litter: room.litter.map(lower),
  })
  const { hallway } = innBefore.rooms
  /**
   * A room like room 1, and a hook so far along the hallway's rack. It is the
   * copy of this one, so its spots are as far from its corner as room 1's.
   */
  const hook = (of: RoomMap, x: number, label: string): GuestRoom => {
    const moved = (place: Place) =>
      lower({ ...place, x: place.x - messy.x + of.x })
    return {
      ...two,
      interiorEntrance: moved(two.interiorEntrance),
      guestDestination: moved(two.guestDestination),
      atDesk: moved(two.atDesk!),
      keySlot: { ...two.keySlot, x: hallway.x + x, label },
    }
  }
  /** A door that guests take, and that is too far from the floor for players. */
  const guestsDoorTo = (room: string): InnDoor => ({
    ...hallway.doors[0],
    ...{ y: hallway.y, to: { room, marker: "entrance" } },
    id: doorIdOf("hallway", { to: { room, marker: "entrance" } }),
  })
  /**
   * That inn with two more rooms, one made up, so a complaint can be settled. No door
   * leads to the manager's room, where wanderers would only lose time.
   */
  const bigInn: World = {
    ...innBefore,
    rooms: {
      ...innBefore.rooms,
      hallway: {
        ...hallway,
        doors: [
          ...hallway.doors.map((door) =>
            door.to.room === "manager-room"
              ? { ...door, to: hallway.doors[0].to, id: hallway.doors[0].id }
              : door,
          ),
          guestsDoorTo("room-5"),
          guestsDoorTo("room-2"),
        ],
      },
      "room-5": copied(messy, "-3"),
      // Its door is where room 1's is.
      "room-2": copied(
        {
          ...ready,
          doors: messy.doors.map((door) => ({
            ...door,
            x: door.x - messy.x + ready.x,
          })),
        },
        "-4",
      ),
    },
    guestRooms: {
      "room-3": one,
      "room-1": two,
      "room-5": hook(messy, 50400, "3"),
      "room-2": hook(ready, 46400, "4"),
    },
  }
  const roomPrices = { "room-3": 50, "room-1": 90, "room-5": 20, "room-2": 70 }
  const config = { ...CONFIG, roomPrices }
  const spots = [
    atDesk,
    { ...atDesk, x: hallway.x + 48000 },
    { ...atDesk, y: hallway.y + 30000 },
  ]

  it.each([1, 2, 3, 6, 8])("are never lost or doubled, seed %i", (seed) => {
    let random = seedRandom(seed)
    const draw = (max: number) => {
      const next = randomBelow(random, max)
      random = next.random
      return next.value
    }
    let arrivals = 0
    const arrive = (spot: number): Guest => {
      arrivals += 1
      const id = `guest-${arrivals}`
      const wet = arrivals % 2 === 1
      const rained = wet && { wet, mudLeft: CONFIG.mudPatches }
      return { ...asking, id, place: spots[spot], ...rained }
    }
    const isAt = (spot: number) => (guest: Guest) =>
      guest.place.x === spots[spot].x && guest.place.y === spots[spot].y

    let state: GameState = {
      ...{ ...createGame(bigInn, { seed, players: ids }), ...NOBODY_COMES },
      ...PILE_UP_OVER,
      guests: spots.map((_, spot) => arrive(spot)),
    }
    state = {
      ...state,
      players: ids.map((id) => ({
        id,
        place: { ...atDesk, y: hallway.y + 28000 },
      })),
    }
    const ways = new Map<string, Pick<PlayerInput, "moveX" | "moveY">>()
    const choices = [
      ...[null, null, "offerRoom5", "offerRoom", "offerMaster"],
      ...["letThemChoose", "noRoomTonight", "toString"],
      ...["getItReady", "roomIsReady", "roomIsReady", "offerOther"],
    ]
    const seen = {
      asked: 0,
      given: 0,
      moved: 0,
      complained: 0,
      sentBack: 0,
      turnedAway: 0,
      contested: 0,
      ended: 0,
    }
    const mudIds = new Set<string>()

    for (let step = 0; step < 8000; step += 1) {
      // Guests arrive, and leave after a stay, but never while someone is
      // talking to them. The game has no rules for either yet.
      const guest = state.guests[draw(state.guests.length || 1)]
      const isFree =
        guest?.plan === "stay" &&
        !state.players.some(({ talk }) => talk?.guest === guest.id)
      if (isFree && guest.room !== null && draw(50) === 0) {
        state = {
          ...state,
          guests: state.guests.filter((each) => each !== guest),
          keys: { ...state.keys, [guest.room]: "rack" },
        }
      }
      // Now and then every room is made up, or none of those that weren't.
      if (draw(100) === 0) {
        const isReady = draw(4) === 0
        const { fixtures, litter } = createGame(bigInn, {
          seed,
          players: ids,
        })
        const made = Object.keys(fixtures).map((id) => [
          id,
          { done: isReady || fixtures[id].done, work: 0 },
        ])
        state = {
          ...state,
          fixtures: Object.fromEntries(made),
          litter: lyingOnly(litter, () => !isReady),
        }
      }
      const empty = spots.findIndex((_, spot) => !state.guests.some(isAt(spot)))
      if (empty >= 0) {
        state = { ...state, guests: [...state.guests, arrive(empty)] }
      }

      const inputs = Object.fromEntries(
        ids.map((id): [string, PlayerInput] => {
          if (step === 0 || draw(8) === 0) {
            // Wanders, but always back towards the guests or a room's door:
            // in the hallway, up to the rack without a key or down to the
            // guests with one.
            const { place } = state.players.find((each) => each.id === id)!
            // In a room, its door is where room 3's is from its corner, in
            // its front wall.
            const name = roomAt(bigInn, place)
            const { x } = bigInn.rooms[name]
            const goal =
              name === "hallway"
                ? atDesk
                : { x: x + one.interiorEntrance.x - ready.x }
            const back = Math.sign(goal.x - place.x) as Direction
            const way = () => ([-1, 0, 1] as const)[draw(3)]
            const toKeys = keyCarriedBy(state.keys, id) === undefined ? -1 : 1
            const forth = name === "hallway" ? toKeys : 1
            ways.set(id, {
              moveX: draw(2) ? back : way(),
              moveY: draw(2) ? forth : way(),
            })
          }
          const interactPressed = draw(4) === 0
          const interactHeld = draw(2) === 0
          const choice = choices[draw(choices.length)]
          const buttons = { interactPressed, interactHeld, choice }
          return [id, { ...ways.get(id)!, ...buttons }]
        }),
      )
      // Comparing the whole state as JSON is slow, so only some steps do it.
      const isCompared = step % 20 === 0
      const next = isCompared
        ? frozenTick(bigInn, state, inputs, config)
        : tick(bigInn, deepFreeze(state), inputs, config)

      // Every key is in one place: on the rack, with one player who carries no
      // other, or with the guest whose room it is.
      expect(Object.keys(next.keys)).toEqual(Object.keys(bigInn.guestRooms))
      const holders = Object.entries(next.keys).flatMap(([room, holder]) =>
        holder === "rack" ? [] : [{ room, ...holder }],
      )
      const people = holders.map(({ kind, id }) => `${kind} ${id}`)
      expect(new Set(people).size).toBe(people.length)
      expect(
        holders
          .filter(({ kind }) => kind === "guest")
          .map(({ id, room }) => `${id} ${room}`)
          .toSorted(),
      ).toEqual(
        next.guests
          .flatMap(({ id, room }) => (room === null ? [] : [`${id} ${room}`]))
          .toSorted(),
      )

      for (const before of state.guests) {
        const after = next.guests.find(({ id }) => id === before.id)
        if (!after) {
          expect(before.plan).toBe("wait")
          seen.turnedAway += 1
          continue
        }
        if (after === before) continue
        // Once asked, always asked.
        if (before.asked) expect(after.asked).toBe(true)
        else if (after.asked) seen.asked += 1
        expect(after.plan === "wait").toBe(after.room === null)
        // What was wrong is kept, until something is again.
        if (after.wrong !== before.wrong) {
          expect([before.plan, after.plan]).toEqual(["inspect", "return"])
          seen.complained += 1
        }
        const isOff = before.plan === "complain" && after.plan !== "complain"
        if (isOff && after.room === before.room) {
          expect(after.plan).toBe("walk")
          seen.sentBack += 1
        }
        if (after.room === before.room || after.room === null) continue
        if (before.room === null) {
          seen.given += 1
        } else {
          expect(before.plan).toBe("complain")
          expect(next.keys[before.room]).toBe("rack")
          seen.moved += 1
        }
      }
      // They pay as they check out, and nobody does so soon.
      expect(next.payments).toEqual([])

      // Nobody who is talked to walks, and no two guests share a spot at the
      // desk for good.
      const before = new Map(state.guests.map((each) => [each.id, each]))
      const walkedOff = next.guests.filter(
        ({ id, place }) =>
          place !== before.get(id)?.place &&
          next.players.some(({ talk }) => talk?.guest === id),
      )
      expect(walkedOff).toEqual([])
      const standing = next.guests.flatMap(({ plan, place: { x, y } }) =>
        plan === "wait" || plan === "complain" ? [`${x},${y}`] : [],
      )
      expect(new Set(standing).size).toBe(standing.length)

      // All mud and fixtures have their own ids, even when some is gone.
      const oldMud = state.mud.map(({ id }) => id)
      for (const { id } of next.mud.filter(({ id }) => !oldMud.includes(id))) {
        expect(mudIds).not.toContain(id)
        expect(next.fixtures).not.toHaveProperty(id)
        mudIds.add(id)
      }

      // Each guest talks to one player, who walks as anyone does, and stops
      // talking out of earshot.
      const talkedTo = next.players.flatMap(({ talk }) => talk?.guest ?? [])
      expect(new Set(talkedTo).size).toBe(talkedTo.length)
      const present = next.guests.map(({ id }) => id)
      expect(talkedTo.filter((id) => !present.includes(id))).toEqual([])
      const wanted = state.players.flatMap((before, index) => {
        const after = next.players[index]
        const walked = walk(
          bigInn,
          state.doors,
          before,
          inputs[before.id],
          CONFIG,
        )
        if (before.talk) {
          const { guest } = before.talk
          const mouth = state.guests.find(({ id }) => id === guest)!.place
          const heard = heardAt(bigInn, state.doors, after.place, mouth, config)
          expect(after.place).toEqual(walked.place)
          if (after.talk) expect(heard).toBeGreaterThan(0)
          else seen.ended += 1
          return []
        }
        const can = interactionsOf(bigInn, state, walked, CONFIG)
        return inputs[before.id].interactPressed && can.tap?.kind === "talk"
          ? [can.tap.guest]
          : []
      })
      if (new Set(wanted).size < wanted.length) seen.contested += 1
      // Going on from a copy sent as JSON gives the same.
      if (isCompared) {
        const copy = JSON.parse(JSON.stringify(state)) as GameState
        expect(frozenTick(bigInn, copy, inputs, config)).toStrictEqual(next)
      }
      state = next
    }
    for (const [what, count] of Object.entries(seen)) {
      expect(count, what).toBeGreaterThan(0)
    }
    expect(mudIds.size).toBeGreaterThan(0)

    // Whatever line they are on, a choice and the time to say the longest
    // line get everyone out, once all have let go of E, which may start a talk.
    // A guest who still has something to say may start again with someone
    // near, but only so often as there are guests.
    const longest = Math.max(
      ...Object.keys(SENTENCE_LENGTHS).map((line) => saidOut(line as Line, 0)),
    )
    let ended = frozenTick(bigInn, state, {})
    for (let round = 0; round <= state.guests.length; round += 1) {
      const answers = ids.flatMap((id) => {
        const choice = toldTo(bigInn, ended, id)?.choices[0]
        return choice ? [[id, pick(choice)] as const] : []
      })
      ended = frozenTick(bigInn, ended, Object.fromEntries(answers))
      for (let i = 0; i < longest; i += 1)
        ended = tick(bigInn, ended, {}, config)
      if (ended.players.every(({ talk }) => !talk)) break
    }
    expect(ended.players.filter(({ talk }) => talk)).toEqual([])

    // Left alone, every guest gets to where they were going.
    let settled = ended
    for (let i = 0; i < 600; i += 1) settled = tick(bigInn, settled, {})
    for (const { plan, room, place, doing } of settled.guests) {
      expect(["wait", "stay", "complain"]).toContain(plan)
      if (plan === "stay" && room !== null) {
        // They went to bed, and may be up again.
        expect(doing).toBeDefined()
        expect(roomAt(bigInn, place)).toBe(room)
      } else if (plan === "complain") {
        expect(roomAt(bigInn, place)).toBe("hallway")
        expect(place.y).toBe(atDesk.y)
      }
    }
  })
})
