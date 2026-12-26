import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { askedOf } from "@/src/sim/report"
import { quietInn as innWorld } from "../quietInn"
import {
  createGame,
  type GameState,
  type Guest,
  type Keys,
} from "@/src/sim/state"
import { canPutOff, keyToGive, toldTo } from "@/src/sim/talking"
import { walk } from "@/src/sim/walking"
import {
  box,
  findRoom,
  type Counter,
  type Place,
  type World,
} from "@/src/sim/world"
import { areasOf } from "./areas"
import { askedAt } from "./heard"
import { deepFreeze, frozenTick } from "./frozen"
import { innBefore } from "./oldHallway"
import { inRoom } from "../places"
import { asleepSince } from "./tired"
import {
  inHall,
  inDen,
  inside,
  door,
  world,
  gus,
  asking,
  atGus,
  below,
  type Change,
  START,
  gameOf,
  open,
  press,
  tap,
  pick,
  config,
  run,
  type Line,
  saidOut,
  lastOf,
  idle,
  saying,
  asked,
  talking,
  annHas,
  atDesk,
} from "./talkingWithGus"
import { HOLD } from "./states"

const atAll = inHall(28500, 23000)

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
    const later = run(heard, { bob: pick("weHaveRoom") })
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
    const answered = run(later, { ann: pick("weHaveRoom") })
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
    const held = Array.from({ length: CONFIG.tapSteps }, () => ({ ann: HOLD }))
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
      { ann: HOLD },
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
    const next = run(spoke, ...idle(CONFIG.tapSteps).map(() => ({ ann: HOLD })))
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
    const next = run(start, { ann: press }, { ann: HOLD }, {}, { ann: press })
    expect(next.players).toBe(start.players)
  })

  it.each<[string, PlayerInput]>([
    ["alone", pick("weHaveRoom")],
    ["with E", { ...press, choice: "weHaveRoom" }],
  ])("gets the answer to the choice they pick, %s", (_, input) => {
    const answered = run(talking("needsRoom"), { ann: input })
    const next = run(answered, { ann: HOLD })
    expect(next.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      ...saying("willWait", answered.step + config.replySteps),
      said: { choice: "weHaveRoom", since: answered.step },
    })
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
    const next = run(start, { ann: press }, { ann: HOLD }, {}, { ann: tap })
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
    const held = Array.from({ length: 10 }, () => ({ ann: HOLD }))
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
    const answered = run(talking("needsRoom"), { ann: pick("weHaveRoom") })
    const said = { choice: "weHaveRoom", since: answered.step }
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
    const answered = run(start, { ann: pick("weHaveRoom") })
    const away = { ann: { ...NO_INPUT, moveY: 1 } } as const
    const walked = run(answered, away)
    expect(walked.players[0].talk).toBeUndefined()
    expect(walked.players[0].said).toEqual({
      choice: "weHaveRoom",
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
    const first = run(start, { ann: pick("weHaveRoom") })
    const second = run(first, { bob: pick("noRoomTonight") })
    expect(second.players.map(({ said }) => said)).toEqual([
      { choice: "weHaveRoom", since: first.step },
      { choice: "noRoomTonight", since: second.step },
    ])
    const later = run(second, ...idle(first.step + answerSteps - second.step))
    expect(later.players.map(({ said }) => said)).toEqual([
      undefined,
      { choice: "noRoomTonight", since: second.step },
    ])
  })
})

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
  const allAnswers = ["weHaveRoom", "noRoomTonight"]

  it("has its answers only once its last sentence has typed out", () => {
    const start = talking("needsRoom", { step: START })
    const asked = askedAt("needsRoom", START, config)
    const before = run(start, ...idle(asked - 1 - start.step))
    expect(toldTo(world, before, "ann")).toEqual({
      line: "needsRoom",
      choices: [],
    })
    const tooSoon = run(before, { ann: pick("weHaveRoom") })
    expect(tooSoon.step).toBe(asked)
    expect(tooSoon.players).toStrictEqual(start.players)
    expect(toldTo(world, tooSoon, "ann")?.choices).toEqual(allAnswers)
  })

  it("is answered once the player's answer has been said", () => {
    const answered = run(talking("needsRoom"), { ann: pick("weHaveRoom") })
    expect(answered.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      ...saying("willWait", answered.step + config.replySteps),
      said: { choice: "weHaveRoom", since: answered.step },
    })
  })

  it("ends a reply without answers once it has been said, after the wait", () => {
    const answered = run(talking("needsRoom"), { ann: pick("weHaveRoom") })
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
  /** Gus, who has come back down as something is wrong in his room. */
  const upset: Guest = { ...asking, plan: "complain", room: "den" }
  const dan: Guest = { ...upset, id: "dan", place: inDen(5000, 8000) }
  const atDan = inDen(5000, 10000)

  it("can't be said to who asks for a room, as a yes says as much", () => {
    const asks = talking("needsRoom", { guests: [asking] })
    const same = run(asks, { ann: later })
    expect(same.players).toBe(asks.players)
    expect(same.guests[0].answer).toBeUndefined()
  })

  it.each([
    ["needsRoom", ["weHaveRoom", "noRoomTonight"], false],
    ["needsRoom", ["noRoomTonight"], false],
    ["sitsIn", ["showProof", "weHaveRoom"], false],
    ["sitsIn", ["showProof"], true],
    ["bidsForRoom", ["sellRoom", "keepReserved"], true],
    ["complaint", ["getItReady"], true],
  ] as const)("goes with %s and %j: %s", (line, choices, isThere) => {
    expect(canPutOff({ line, choices })).toBe(isThere)
  })

  it("is said over their head, and ends the talk, with the guest told", () => {
    const start = talking("complaint", { guests: [upset] })
    const told = run(start, { ann: later })
    expect(told.players[0]).toStrictEqual({
      id: "ann",
      place: below,
      said: { choice: "rightWithYou", since: told.step },
    })
    expect(told.guests).toStrictEqual([
      {
        ...{ ...upset, waited: told.guests[0].waited, answer: "told" },
        kept: 1,
      },
    ])
    const gone = run(told, ...idle(config.answerSteps))
    expect(gone.players[0]).toStrictEqual({ id: "ann", place: below })
  })

  it("lets them walk on as they say it", () => {
    const start = talking("complaint", { guests: [upset] })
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
    const start = talking("complaint", { guests: [upset] })
    const told = run(start, { ann: later }, ...idle(10))
    const waits = { ...upset, answer: "given" } as const
    const answered = gameOf({ ann: atGus }, { guests: [waits] })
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
    const start = talking("complaint", { guests: [upset] })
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
    const start = talking("complaint", {
      guests: [upset],
      players: [{ id: "ann", place: atEdge, ...saying("complaint", START) }],
    })
    const next = run(start, { ann: { ...later, moveY: 1 } })
    expect(next.players[0].talk).toBeUndefined()
    expect(next.guests[0]).toMatchObject({ answer: "told" })
    expect(next.guests[0].ignored).toBeUndefined()
  })

  it("keeps them from speaking first with anyone, until someone taps them", () => {
    const near = inHall(upset.place.x, upset.place.y + allTiles * unitsPerTile)
    const start = gameOf(
      {},
      {
        guests: [upset],
        players: [
          { id: "ann", place: below, ...saying("complaint", START) },
          { id: "bob", place: near },
        ],
      },
    )
    const told = run(start, { ann: later })
    const waited = run(told, ...idle(saidOut("complaint") - START))
    expect(waited.players.map(({ talk }) => talk)).toEqual([
      undefined,
      undefined,
    ])
    // In short, as they have asked already
    const tapped = run(waited, { ann: tap })
    expect(tapped.players[0].talk).toEqual(
      saying("complaintAgain", tapped.step).talk,
    )
  })

  it("leaves a guest who is talked to again ignored, if they are walked off from", () => {
    const told = { ...upset, answer: "told" } as const
    const atEdge = inHall(
      gus.place.x,
      gus.place.y + noneTiles * unitsPerTile - playerSpeed / 2,
    )
    const start = gameOf(
      {},
      {
        guests: [told],
        players: [
          { id: "ann", place: atEdge, ...saying("complaintAgain", START) },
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
        guests: [upset, dan],
        players: [
          { id: "ann", place: below, ...saying("complaint", START) },
          { id: "bob", place: atDan, ...saying("complaint", START, "dan") },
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
