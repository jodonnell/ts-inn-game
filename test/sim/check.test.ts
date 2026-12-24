import { longestCeremony } from "@/src/sim/ceremony"
import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, minutesAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { SALLY } from "@/src/sim/housework"
import type { LineId } from "@/src/sim/dialogue"
import { patienceOf } from "@/src/sim/personalities"
import { innPlan, innWorld as realInn } from "@/src/sim/rooms"
import { quietInn as innWorld } from "../quietInn"
import {
  createGame,
  type GameState,
  type Guest,
  type LeakState,
} from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { buildWorld, middleOf } from "@/src/sim/world"
import { inRoom } from "../places"
import { wanting } from "./coffeeTime"
import { guestIn, morning, NEVER, untilSo } from "./downstairs"
import { aTowel, inHandOf, towelsOf } from "./towelsOf"
import { partyNight, singerOf } from "./party"
import { at, DAY, HOUR } from "./saturday"
import { fitting } from "./tired"

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const [ann, bob] = game.players
const guest: Guest = {
  ...{ ...game.guests[0], plan: "walk", room: "room-3", waited: 7 },
}
const sleeper = game.guests.find(({ doing }) => doing === "sleeping")!
/** The rates that such a guest can have. */
const OWN = CONFIG.traits[guest.trait]
const MUD = {
  id: "mud-9-soaked-guest",
  ...inRoom("hallway", { x: 30_000, y: 25_000 }),
  ...{ width: 2400, height: 1200, work: 3 },
}
/** By somebody who has left since. */
const payment = {
  ...{ guest: "someone", room: "room-3", amount: 50 },
  ...{ stars: 4, paidAt: 80, reasons: ["leak", "longWait"] as const },
}

/** A state with something in every field. */
const state: GameState = {
  ...game,
  step: 90,
  players: [
    {
      ...ann,
      talk: { guest: guest.id, line: "assigned", since: 84 },
      said: { choice: "offerRoom5", since: 80 },
    },
    { ...bob, workIn: 2, away: true },
  ],
  fixtures: { ...game.fixtures, "bed-1": { done: false, work: 5 } },
  keys: {
    ...game.keys,
    "room-3": { kind: "guest", id: guest.id },
    "room-1": { kind: "player", id: "bob" },
  },
  mud: [MUD],
  guests: [guest],
  payments: [payment],
}

const carried = (by: string) => ({ kind: "carried", by }) as const

const read = (data: unknown) => stateOf(data, innWorld)
const copy = (data: unknown) => JSON.parse(JSON.stringify(data)) as unknown

describe("stateOf", () => {
  it("gives back a state that came as JSON", () => {
    expect(read(copy(game))).toEqual(game)
    expect(read(copy(state))).toEqual(state)
    const scene = createGame(innWorld, { seed: 1, players: ["a"], scene: true })
    const asked = { ...scene, players: [{ ...scene.players[0], skips: true }] }
    expect(read(copy(asked))).toEqual(asked)
  })

  it("takes an answer that offers a room only with which it was, and no other with one", () => {
    const isTaken = (said: object) => {
      const answered = { ...ann, said: { since: game.step, ...said } }
      return read({ ...game, players: [answered, bob] }) !== null
    }
    for (const choice of ["offerRoom", "offerOther"]) {
      expect(isTaken({ choice, room: "room-2" })).toBe(true)
      expect(isTaken({ choice })).toBe(false)
      expect(isTaken({ choice, room: "lobby" })).toBe(false)
    }
    expect(isTaken({ choice: "offerRoom5" })).toBe(true)
    expect(isTaken({ choice: "offerRoom5", room: "room-5" })).toBe(false)
  })

  it("takes only known words for something kind that a player said", () => {
    const withWords = (choice: string, lastKindWord: string) => ({
      ...game,
      players: [
        { ...ann, said: { choice, since: game.step }, lastKindWord },
        bob,
      ],
    })
    const kind = withWords("safeTravels", "safeTravels")
    expect(read(copy(kind))).toEqual(kind)
    expect(read(withWords("safeTravel", "safeTravels"))).toBeNull()
    expect(read(withWords("safeTravels", "offerRoom5"))).toBeNull()
  })

  it("takes a floor on which some things still lie", () => {
    const tray = { kind: "putAway" }
    const some = { ...state, litter: { ...state.litter, "tray-1": tray } }
    expect(read(copy(some))).toEqual(some)
  })

  it("takes a thing in someone's hands, or put down in another room", () => {
    const lying = {
      kind: "floor",
      ...inRoom("hallway", { x: 30_000, y: 25_000 }),
    }
    for (const pillow of [{ kind: "carried", by: "bob" }, lying]) {
      const moved = {
        ...state,
        litter: { ...state.litter, "pillow-1": pillow },
      }
      expect(read(copy(moved))).toEqual(moved)
    }
  })

  it("takes a bin with anything from nothing to as much as it holds", () => {
    for (const fill of [0, CONFIG.binHolds]) {
      const filled = { ...state, bins: { ...state.bins, "room-3": fill } }
      expect(read(copy(filled))).toEqual(filled)
    }
  })

  it("takes a big can with anything from nothing to as much as it holds", () => {
    for (const count of [0, CONFIG.canHolds]) {
      const filled = { ...state, cans: { "supply-closet": count } }
      expect(read(copy(filled))).toEqual(filled)
    }
  })

  it("takes the bottle and the tray in someone's hands", () => {
    const litter = {
      ...state.litter,
      ...{ "bottle-1": carried("ann"), "tray-1": carried("bob") },
    }
    expect(read(copy({ ...state, litter }))).toEqual({ ...state, litter })
  })

  it("takes the towels in someone's hands", () => {
    const litter = { ...state.litter, "towels-1": carried("ann") }
    expect(read(copy({ ...state, litter }))).toEqual({ ...state, litter })
  })

  it("refuses two things in the hands of one", () => {
    // An inn with two pillows on the floor
    const room1 = innWorld.rooms["room-1"]
    const litter = room1.litter.map((thing) =>
      thing.id === "tray-1" ? { ...thing, kind: "pillow" as const } : thing,
    )
    const world = {
      ...innWorld,
      rooms: { ...innWorld.rooms, "room-1": { ...room1, litter } },
    }
    const inHand = (ids: readonly string[]) => ({
      ...state,
      litter: {
        ...state.litter,
        ...Object.fromEntries(
          ids.map((id) => [id, { kind: "carried", by: "ann" }]),
        ),
      },
    })
    expect(stateOf(copy(inHand(["tray-1"])), world)).toEqual(inHand(["tray-1"]))
    expect(stateOf(copy(inHand(["tray-1", "pillow-1"])), world)).toBeNull()
  })

  it("takes bags lying on a floor and in someone's hands", () => {
    const bags = {
      "bag-room-1-40": {
        kind: "floor",
        ...inRoom("hallway", { x: 30_000, y: 25_000 }),
      },
      "bag-room-3-80": carried("ann"),
      // And a big one, out of the can in the closet
      "big-bag-supply-closet-80": carried("bob"),
    }
    expect(read(copy({ ...state, bags }))).toEqual({ ...state, bags })
  })

  it("takes towels lying on a floor and in someone's hands, as many as can be out", () => {
    const { mostOut } = CONFIG.towel
    const lying = aTowel({
      kind: "floor",
      ...inRoom("hallway", { x: 30_000, y: 25_000 }),
    })
    const towels = {
      ...Object.fromEntries(
        Array.from({ length: mostOut }, (_, i) => [`towel-${i + 1}`, lying]),
      ),
      ...towelsOf("ann"),
    }
    expect(Object.keys(towels)).toHaveLength(mostOut)
    expect(read(copy({ ...state, towels }))).toEqual({ ...state, towels })
  })

  it("takes a guest who sees something on the floor, but not for longer than it takes", () => {
    const sees = (seesLitter: unknown) => ({
      ...state,
      guests: [{ ...guest, seesLitter }],
    })
    expect(read(copy(sees(1)))).toEqual(sees(1))
    for (const wrong of [0, 0.5, CONFIG.minds.steps, true])
      expect(read(sees(wrong))).toBeNull()
    // Who has minded it looks no further.
    const [seeing] = sees(1).guests
    const both = { ...state, guests: [{ ...seeing, sawLitter: true }] }
    expect(read(both)).toBeNull()
  })

  it("takes a guest who saw something there, but no other word of it", () => {
    const saw = { ...state, guests: [{ ...guest, sawLitter: true }] }
    expect(read(copy(saw))).toEqual(saw)
    expect(
      read({ ...state, guests: [{ ...guest, sawLitter: false }] }),
    ).toBeNull()
  })

  it("takes a guest going through a door", () => {
    const through = { from: "lobby", to: "hallway", shut: true }
    const going = { ...state, guests: [{ ...guest, through }] }
    expect(read(copy(going))).toEqual(going)
  })

  it("takes a guest who was disturbed in their room", () => {
    const disturbed = { ...guest, plan: "stay", disturbed: true } as const
    const staying = { ...state, guests: [disturbed] }
    expect(read(copy(staying))).toEqual(staying)
  })

  it("takes a guest who reads in bed", () => {
    const reading = {
      ...{ ...guest, plan: "stay", doing: "reading" },
      place: innWorld.guestRooms["room-3"].guestDestination,
    } as const
    const staying = { ...state, guests: [reading] }
    expect(read(copy(staying))).toEqual(staying)
  })

  it("takes a guest who sleeps after they had to complain", () => {
    const asleep = {
      ...{ ...guest, plan: "stay", doing: "sleeping", wrong: "bed" },
      place: innWorld.guestRooms["room-3"].guestDestination,
    }
    const staying = { ...state, guests: [fitting(asleep as Guest)] }
    expect(read(copy(staying))).toEqual(staying)
  })

  it("takes a guest who was ignored while they talked", () => {
    const ignored = { ...guest, plan: "stay", ignored: true } as const
    const staying = { ...state, guests: [ignored] }
    expect(read(copy(staying))).toEqual(staying)
  })

  it("takes an open door", () => {
    const open = { ...state, doors: { ...state.doors, "hallway/room-3": true } }
    expect(read(copy(open))).toEqual(open)
  })

  it.each(["bed", "floor", "both"] as const)(
    "takes a guest who complains of the %s",
    (wrong) => {
      const guests = [{ ...guest, plan: "complain", wrong }]
      const talk = { guest: guest.id, line: "complaint", since: state.step }
      const players = [{ ...ann, talk }, bob]
      const complaining = { ...state, guests, players }
      expect(read(copy(complaining))).toEqual(complaining)
    },
  )

  it("takes a reply that a guest gives once the player's answer has been said", () => {
    const said = { choice: "offerRoom5", since: state.step } as const
    const since = said.since + CONFIG.replySteps
    const talk = { guest: guest.id, line: "willWait", since } as const
    const answered = { ...state, players: [{ ...ann, said, talk }, bob] }
    expect(read(copy(answered))).toEqual(answered)
  })

  it("takes a player who said they'll be right with a guest", () => {
    const said = { choice: "rightWithYou", since: state.step } as const
    const told = { ...state, players: [{ ...ann, said }, bob] }
    expect(read(copy(told))).toEqual(told)
  })

  it.each(["none", "given", "told"] as const)(
    "takes a guest at the desk whose answer is %s",
    (answer) => {
      const guests = [{ ...guest, plan: "complain", wrong: "bed", answer }]
      const talk = {
        guest: guest.id,
        line: "complaintAgain",
        since: state.step,
      }
      const players = [{ ...ann, talk }, bob]
      const asking = { ...state, guests, players } as const
      expect(read(copy(asking))).toEqual(asking)
    },
  )

  const longest = stepsIn(CONFIG.keptWaitingMinutes, CONFIG)
  const keptFor = (kept: number, change: Partial<Guest> = {}) => ({
    ...state,
    players: [ann, bob],
    // The first guest never leaves, so it is another.
    keys: { ...state.keys, "room-3": { kind: "guest", id: "gus" } as const },
    guests: [
      {
        ...{ ...guest, id: "gus", plan: "complain", wrong: "bed" },
        ...{ kept, ...change },
      } as Guest,
    ],
  })

  it("takes a guest who is kept waiting, only at the desk and until they leave", () => {
    const last = keptFor(longest - 1)
    expect(read(copy(last))).toEqual(last)
    expect(read(copy(keptFor(longest)))).toBeNull()
    expect(read(copy(keptFor(1, { plan: "walk" })))).toBeNull()
  })

  it("takes one who has had enough, and leaves without their room", () => {
    const place = innWorld.desk
    const left = tick(innWorld, keptFor(longest - 1, { place }), {})
    expect(left.guests[0]).toMatchObject({ plan: "leave", room: null })
    expect(read(copy(left))).toEqual(left)
  })

  /** Ann is in bed, with the report open. */
  const reading = {
    ...game,
    players: [{ ...ann, inBed: 0, reads: CONFIG.closeSteps }, bob],
  }

  it("takes somebody in bed, with the report open or closed", () => {
    expect(read(copy(reading))).toEqual(reading)
    const closed = { ...game, players: [{ ...ann, inBed: 0 }, bob] }
    expect(read(copy(closed))).toEqual(closed)
  })

  it("takes somebody in bed with the mortgage open, while they can close it soon", () => {
    const open = (change: object) => ({
      ...game,
      players: [{ ...ann, inBed: 0, page: "mortgage", ...change }, bob],
    })
    const { closeSteps } = CONFIG
    expect(read(copy(open({ reads: closeSteps })))).not.toBeNull()
    expect(read(open({ reads: closeSteps + 1 }))).toBeNull()
    expect(read(open({}))).toBeNull()
    expect(read(open({ reads: 0, page: "bills" }))).toBeNull()
  })

  it("takes no game in which more was spent than guests have paid", () => {
    const { amount } = payment
    const spending = (mortgage: number, wages = 0) =>
      read({ ...state, spent: { mortgage, shop: 0, wages } })
    expect(spending(amount)).not.toBeNull()
    expect(spending(amount + 1)).toBeNull()
    expect(spending(-1)).toBeNull()
    expect(spending(amount - 1, 1)).not.toBeNull()
    expect(spending(amount, 1)).toBeNull()
    expect(spending(amount, -1)).toBeNull()
  })

  it("takes what a player owns if the shop has it, once each", () => {
    const owning = (owns: unknown) =>
      read({ ...game, players: [{ ...ann, owns }, bob] })
    expect(owning(["runningShoes"])).not.toBeNull()
    const wrong = [["runningShoes", "runningShoes"], ["wings"], [], "shoes"]
    for (const owns of wrong) expect(owning(owns)).toBeNull()
  })

  it.each([undefined, null, 1, "state", [], [state], {}, () => state])(
    "takes %o for no state",
    (data) => expect(read(data)).toBeNull(),
  )

  it.each(Object.keys(state))("needs %s", (field) => {
    expect(read({ ...state, [field]: undefined })).toBeNull()
    expect(read({ ...state, [field]: "x" })).toBeNull()
    // No bag has been taken out of a bin yet, and no towel out of the
    // closet, nor a coffee poured, nor a bed stripped, nor a cobweb swept or a floorboard repaired.
    if (!["bags", "towels", "cups", "linen", "webs", "boards"].includes(field))
      expect(read({ ...state, [field]: {} })).toBeNull()
  })

  /*
   * So a field that is new in the game fails here and in every story, until
   * src/sim/check.ts knows it.
   */
  it.each<[string, object]>([
    ["the game", { weather: "rain" }],
    ["a player", { players: [{ ...ann, hat: "red" }, bob] }],
    ["a place", { players: [{ ...ann, place: { ...ann.place, z: 1 } }, bob] }],
    ["a guest", { guests: [{ ...guest, hat: "red" }] }],
    ["mud", { mud: [{ ...MUD, depth: 2 }] }],
    ["a payment", { payments: [{ ...payment, tip: 5 }] }],
    [
      "a fixture",
      {
        fixtures: { ...state.fixtures, "bed-3": { done: true, work: 0, x: 1 } },
      },
    ],
    ["a key's holder", { keys: { "room-3": "rack", "room-1": {} } }],
    ["one named like a prototype", JSON.parse('{ "__proto__": {} }') as object],
  ])("refuses a field it doesn't know in %s", (_, change) => {
    const changed = { ...state } as object
    for (const [key, value] of Object.entries(change))
      Object.defineProperty(changed, key, { value, enumerable: true })
    expect(read(changed)).toBeNull()
  })

  const withAnn = (change: object) => ({
    players: [{ ...ann, ...change }, bob],
  })
  const at = (change: object) => withAnn({ place: { ...ann.place, ...change } })
  const withTalk = (change: object) =>
    withAnn({ talk: { ...state.players[0].talk, ...change } })
  const withSaid = (change: object) =>
    withAnn({ said: { ...state.players[0].said, ...change } })
  const withGuest = (change: object) => ({ guests: [{ ...guest, ...change }] })
  const withMud = (change: object) => ({ mud: [{ ...MUD, ...change }] })
  const withThing = (at: object) => ({
    litter: { ...state.litter, "pillow-1": at },
  })
  const withBag = (at: object, id = "bag-room-1-40") => ({ bags: { [id]: at } })
  const withCan = (count: unknown) => ({ cans: { "supply-closet": count } })
  const withTowel = (at: object, id = "towel-1") => ({ towels: { [id]: at } })
  const withBin = (fill: unknown) => ({
    bins: { ...state.bins, "room-1": fill },
  })
  const withPaid = (change: object) => ({
    payments: [{ ...payment, ...change }],
  })
  const withBed = (change: object) => ({
    fixtures: {
      ...state.fixtures,
      "bed-1": { done: false, work: 0, ...change },
    },
  })
  const heldBy = (holder: unknown) => ({
    keys: { "room-3": "rack", "room-1": holder },
  })

  it.each<[string, object]>([
    ["a step that isn't whole", { step: 1.5 }],
    ["a step below zero", { step: -1 }],
    ["a step too far", { step: 1e300 }],
    ["play from later than now", { playFrom: 91 }],
    ["a random number out of range", { random: 2 ** 32 }],
    ["nobody in it", { players: [], keys: game.keys }],
    ["two players with one id", { players: [ann, bob, ann] }],
    ["a player without a name", withAnn({ id: "" })],
    ["a player with an endless name", withAnn({ id: "a".repeat(65) })],
    // Below the hallway's front wall, past the westmost room in front of it,
    // the inn has no room.
    [
      "a player in no room",
      at({
        x: innWorld.rooms["room-4-bathroom"].x - 2 * 3200,
        y: inRoom("hallway", { x: 0, y: 12 * 3200 }).y,
      }),
    ],
    ["a player whose place names its room, as before", at({ map: "lobby" })],
    ["a player far outside", at({ x: 1e9 })],
    ["a player left of everything", at({ x: -9000 })],
    ["a player between two units", at({ y: 18_000.5 })],
    ["a player nowhere", at({ x: null })],
    ["a press that waits too long", withAnn({ workIn: CONFIG.tapSteps + 1 })],
    ["a guest who walks in their sleep", withGuest({ doing: "sleeping" })],
    [
      "a guest who does nothing known in bed",
      withGuest({ plan: "stay", doing: "resting" }),
    ],
    [
      "a guest from before the game who has yet to get there",
      withGuest({ wasHere: true }),
    ],
    [
      "a guest from before the game who had to complain",
      withGuest({ plan: "stay", wasHere: true, wrong: "bed" }),
    ],
    ["a talk with nobody", withTalk({ guest: "x" })],
    ["a line nobody says", withTalk({ line: "constructor" })],
    ["a complaint of somebody who has none", withTalk({ line: "complaint" })],
    [
      "a short complaint of somebody who has none",
      withTalk({ line: "complaintAgain" }),
    ],
    ["an answer at the desk by half", withGuest({ answer: "maybe" })],
    ["an answer kept by a guest who set off", withGuest({ answer: "given" })],
    ["a line said from no step", withTalk({ since: undefined })],
    ["a line said from a step to come", withTalk({ since: state.step + 1 })],
    [
      "a reply said later than its answer's",
      withAnn({
        said: { choice: "offerRoom5", since: state.step },
        talk: {
          ...state.players[0].talk,
          since: state.step + CONFIG.replySteps + 1,
        },
      }),
    ],
    ["a line said from before any step", withTalk({ since: -1 })],
    ["a line said from between two steps", withTalk({ since: 1.5 })],
    ["an answer nobody gives", withSaid({ choice: "constructor" })],
    ["the report's button as an answer", withSaid({ choice: "goodNight" })],
    ["an answer said from a step to come", withSaid({ since: state.step + 1 })],
    [
      "an answer said too long ago to be there",
      withSaid({ since: state.step - CONFIG.answerSteps }),
    ],
    ["an answer said from between two steps", withSaid({ since: 85.5 })],
    ["an answer with more to it", withSaid({ to: "gus" })],
    ["a skip that is no skip", withAnn({ skips: false })],
    ["someone away who isn't", withAnn({ away: false })],
    ["a fixture missing", { fixtures: { "bed-1": { done: false, work: 0 } } }],
    ["a fixture done by half", withBed({ done: 1 })],
    ["more work than there is", withBed({ work: 80 })],
    ["work on what is done", withBed({ done: true, work: 1 })],
    [
      "a fixture of an older game",
      {
        fixtures: { ...state.fixtures, "leak-1": { done: true, work: 0 } },
      },
    ],
    ["litter missing", { litter: { "tray-1": state.litter["tray-1"] } }],
    ["litter there by half", { litter: { ...state.litter, "tray-1": true } }],
    [
      "litter nobody knows",
      { litter: { ...state.litter, "bed-1": state.litter["tray-1"] } },
    ],
    ["litter somewhere unknown", withThing({ kind: "lost" })],
    ["litter in no room", withThing({ kind: "floor", x: -9000, y: 0 })],
    ["litter between two units", withThing({ kind: "floor", x: 0.5, y: 0 })],
    ["litter in the hands of nobody here", withThing(carried(guest.id))],
    ["litter in hand with a place", withThing({ ...carried("ann"), x: 0 })],
    ["a bin missing", { bins: { "room-3": 0 } }],
    ["a bag somewhere unknown", withBag({ kind: "lost" })],
    ["a bag put away", withBag({ kind: "putAway" })],
    ["a bag in no room", withBag({ kind: "floor", x: -9000, y: 0 })],
    ["a bag between two units", withBag({ kind: "floor", x: 0.5, y: 0 })],
    ["a bag in the hands of nobody here", withBag(carried(guest.id))],
    ["a bag in hand with a place", withBag({ ...carried("ann"), x: 0 })],
    [
      "a bag in hand besides a thing",
      { ...withBag(carried("ann")), ...withThing(carried("ann")) },
    ],
    [
      "two bags in one hand",
      {
        bags: {
          "bag-room-3-3": carried("ann"),
          "bag-room-1-4": carried("ann"),
        },
      },
    ],
    ["a bag with the id of a thing", { bags: { "tray-1": carried("ann") } }],
    ["a bag of no bin", { bags: { "bag-a": carried("ann") } }],
    [
      "a bag of a room without a bin",
      { bags: { "bag-hallway-4": carried("ann") } },
    ],
    ["a bag taken out now", { bags: { "bag-room-1-90": carried("ann") } }],
    ["a bag taken out later", { bags: { "bag-room-1-200": carried("ann") } }],
    [
      "a bag taken out at half a step",
      { bags: { "bag-room-1-4.5": carried("ann") } },
    ],
    [
      "a bag taken out before the start",
      { bags: { "bag-room-1--1": carried("ann") } },
    ],
    [
      "a bag taken out at step 007",
      { bags: { "bag-room-1-007": carried("ann") } },
    ],
    [
      "a big bag of a room with no big can",
      withBag(carried("ann"), "big-bag-room-1-4"),
    ],
    [
      "a bag of the big can that isn't a big one",
      withBag(carried("ann"), "bag-supply-closet-4"),
    ],
    ["a big bag of no room", withBag(carried("ann"), "big-bag-4")],
    [
      "a big bag taken out now",
      withBag(carried("ann"), "big-bag-supply-closet-90"),
    ],
    [
      "a big bag taken out at half a step",
      withBag(carried("ann"), "big-bag-supply-closet-4.5"),
    ],
    [
      "a big bag taken out at step 007",
      withBag(carried("ann"), "big-bag-supply-closet-007"),
    ],
    [
      "a big bag in no room",
      withBag({ kind: "floor", x: -9000, y: 0 }, "big-bag-supply-closet-4"),
    ],
    ["a big can missing", { cans: {} }],
    ["a big can nobody knows", { cans: { ...state.cans, hallway: 0 } }],
    ["a big can fuller than it can be", withCan(CONFIG.canHolds + 1)],
    ["a big can with less than nothing in it", withCan(-1)],
    ["a big can full by half", withCan(0.5)],
    ["a big can full of nothing countable", withCan("2")],
    ["a bag without an id", { bags: { "": carried("ann") } }],
    [
      "a bag with an endless id",
      { bags: { ["b".repeat(65)]: carried("ann") } },
    ],
    ["a towel somewhere unknown", withTowel({ kind: "lost" })],
    ["a towel put away", withTowel({ kind: "putAway" })],
    ["a towel in no room", withTowel({ kind: "floor", x: -9000, y: 0 })],
    ["a towel in the hands of nobody here", withTowel(inHandOf(guest.id))],
    [
      "a towel in hand besides a bag",
      { ...withBag(carried("ann")), ...withTowel(inHandOf("ann")) },
    ],
    ["two towels in one hand", { towels: towelsOf("ann", "ann") }],
    ["a towel by no such name", withTowel(inHandOf("ann"), "towel-0")],
    [
      "more towels than can be out of the closet",
      withTowel(inHandOf("ann"), `towel-${CONFIG.towel.mostOut + 1}`),
    ],
    ["a bin nobody knows", { bins: { ...state.bins, hallway: 0 } }],
    ["a bin fuller than it can be", withBin(CONFIG.binHolds + 1)],
    ["a bin with less than nothing in it", withBin(-1)],
    ["a bin full by half", withBin(0.5)],
    ["a bin full of nothing countable", withBin("2")],
    ["a door missing", { doors: { "hallway/room-3": false } }],
    ["a door open by half", { doors: { ...state.doors, "hallway/room-3": 1 } }],
    [
      "a door nobody knows",
      { doors: { ...state.doors, "room-3/room-1": true } },
    ],
    ["a key missing", { keys: { "room-3": "rack" } }],
    ["a key held by a wall", heldBy({ kind: "wall", id: "ann" })],
    ["a key held by nobody here", heldBy({ kind: "player", id: guest.id })],
    ["a key held by no guest here", heldBy({ kind: "guest", id: "bob" })],
    [
      "a guest with the key to a room that isn't theirs",
      heldBy({ kind: "guest", id: guest.id }),
    ],
    [
      "two players talking to one guest",
      {
        players: [ann, bob].map((player) => ({
          ...player,
          talk: { guest: guest.id, line: "assigned", since: state.step },
        })),
      },
    ],
    ["a plan nobody has", withGuest({ plan: "dance" })],
    ["a room nobody can have", withGuest({ room: "hallway" })],
    ["a guest who walks to no room", withGuest({ room: null })],
    [
      "a guest going through a door to nowhere",
      withGuest({ through: { from: "lobby", to: "cellar", shut: true } }),
    ],
    [
      "a guest going through a door by half",
      withGuest({ through: { from: "lobby", to: "hallway", shut: 1 } }),
    ],
    ["a guest who looked too long", withGuest({ looked: CONFIG.inspectSteps })],
    ["a guest neither wet nor dry", withGuest({ wet: null })],
    ["a guest disturbed by half", withGuest({ disturbed: false })],
    ["a guest ignored by half", withGuest({ ignored: false })],
    ["a guest of no known trait", withGuest({ trait: "sleepy" })],
    ["a guest who never tires", withGuest({ tired: undefined })],
    ...[
      { level: CONFIG.tiredness.full + 1 },
      ...[{ level: -1 }, { level: 0.5 }],
      // Later than it is
      { at: 24 * 60 },
      // Slower or faster than anybody of their trait
      { rises: OWN.rises.from - 1 },
      { rises: OWN.rises.to },
      { falls: OWN.falls.from - 1 },
      { falls: OWN.falls.to },
      { isFalling: 1 },
    ].map(
      (tired) =>
        [
          `a guest who can't be this tired: ${JSON.stringify(tired)}`,
          withGuest({ tired: { ...guest.tired, ...tired } }),
        ] satisfies [string, unknown],
    ),
    ["a guest who sleeps on their way", withGuest({ abed: true })],
    [
      "a guest who rests though they are awake",
      withGuest({ tired: { ...guest.tired, isFalling: true } }),
    ],
    ...[
      ["tires though they sleep", { tired: guest.tired }],
      ["is up though they sleep", { abed: undefined }],
    ].map(
      ([what, change]) =>
        [
          `a guest who ${what as string}`,
          { guests: [{ ...sleeper, ...(change as object) }] },
        ] satisfies [string, unknown],
    ),
    ["a guest whose alarm is at no whole minute", withGuest({ alarm: 0.5 })],
    ["a guest woken no times", withGuest({ woken: 0 })],
    [
      "a guest who sits up in bed for longer than anyone does",
      withGuest({
        ...{ plan: "stay", doing: { upset: CONFIG.stepsPerDay } },
      }),
    ],
    [
      "a guest who shouted what nobody does at who comes in",
      withGuest({ lastOutburst: "getOut" }),
    ],
    ["a guest helped at half a step", withGuest({ helpedAt: 0.5 })],
    [
      "a guest who sits up in bed on their way to it",
      withGuest({ plan: "walk", doing: { upset: 1 } }),
    ],
    [
      "a guest who gets up for longer than anyone does",
      withGuest({
        plan: "stay",
        doing: { rises: CONFIG.riseSteps, from: "bed", then: "toDesk" },
      }),
    ],
    [
      "a guest who gets up to do nothing known",
      withGuest({
        ...{ plan: "stay", doing: { rises: 1, from: "bed", then: "fly" } },
      }),
    ],
    [
      "a guest who works at a desk they left",
      withGuest({ plan: "walk", doing: "working" }),
    ],
    [
      "a guest who is busy until no whole minute",
      withGuest({ busyUntil: 0.5 }),
    ],
    ["a room that is wrong in no known way", withGuest({ wrong: "leak" })],
    ["a guest who complains of nothing", withGuest({ plan: "complain" })],
    ["a guest who comes back for nothing", withGuest({ plan: "return" })],
    [
      "a guest who complains before they have a room",
      {
        keys: game.keys,
        ...withGuest({ plan: "wait", room: null, wrong: "bed" }),
      },
    ],
    [
      "mud that should be there by now",
      withGuest({ sinceMud: CONFIG.mudEvery }),
    ],
    [
      "a guest who has waited longer than is counted",
      withGuest({ waited: CONFIG.longWaitSteps + 1 }),
    ],
    [
      "a guest who says what nobody can",
      withGuest({ says: { line: "toString", since: 0 } }),
    ],
    [
      "a guest who has said something at a later step",
      withGuest({ says: { line: "callsOut", since: state.step + 1 } }),
    ],
    ["a guest with no day to check out", withGuest({ checksOut: undefined })],
    ["a guest who came on no day", withGuest({ cameOn: undefined })],
    ["a guest who came as they check out", withGuest({ cameOn: 1 })],
    [
      "a guest who goes down at no whole minute",
      withGuest({ checkOutAt: 0.5 }),
    ],
    [
      "a guest who goes out at no whole minute",
      withGuest({ outing: { at: 0.5, lasts: 1 } }),
    ],
    [
      "a guest who goes out for less than no time",
      withGuest({ outing: { at: 0, lasts: -1 } }),
    ],
    [
      "a guest who is out and has no room",
      {
        ...withGuest({ plan: "out", room: null, place: innWorld.wayOut }),
        keys: game.keys,
      },
    ],
    [
      "a guest who is out and still in the inn",
      withGuest({ plan: "out", place: innWorld.desk }),
    ],
    ["a guest with no mud left to leave", withGuest({ mudLeft: 0 })],
    [
      "a guest with more mud to leave than anyone comes in with",
      withGuest({ mudLeft: CONFIG.mudPatches + 1 }),
    ],
    [
      "a guest with mud for the hallway beyond its end",
      withGuest({ hallMud: CONFIG.hallMud.along.to }),
    ],
    [
      "a guest who checks out of no room",
      {
        ...withGuest({ plan: "checkOut", room: null, waited: 0 }),
        keys: game.keys,
      },
    ],
    ["a guest who leaves with their key", withGuest({ plan: "leave" })],
    ["a guest who checks out at noon", withGuest({ checksOut: 1.5 })],
    ["a guest of no known kind", withGuest({ personality: "toString" })],
    [
      "a guest with less than no patience left",
      withGuest({ unanswered: patienceOf(guest, CONFIG) + 1 }),
    ],
    ["a guest who has waited backwards", withGuest({ waited: -1 })],
    ["a guest with a room whom nobody greeted", withGuest({ waited: null })],
    ["two guests with one id", { guests: [guest, guest] }],
    ["mud with no size", withMud({ width: 0 })],
    ["mud bigger than the room", withMud({ height: 1e6 })],
    ["mud in no room", withMud({ x: -9000 })],
    ["mud that is clean", withMud({ work: CONFIG.mudWorkSteps })],
    ["mud twice", { mud: [MUD, MUD] }],
    ["mud with the id of a bed", withMud({ id: "bed-1" })],
    ["a list with nothing in it but its length", { mud: new Array(3) }],
    ["payments with a gap", { payments: [payment].concat(new Array(1)) }],
    ["too much mud", { mud: Array(1e5).fill(MUD) }],
    ["a payment for no room", withPaid({ room: "hallway" })],
    ["a payment by nobody", withPaid({ guest: 5 })],
    ["a payment of less than nothing", withPaid({ amount: -50 })],
    ["a payment of more than there is", withPaid({ amount: 1_000_001 })],
    ["a payment with no stars", withPaid({ stars: 0 })],
    ["a payment for a reason nobody has", withPaid({ reasons: ["smell"] })],
    ["a payment for one reason twice", withPaid({ reasons: ["leak", "leak"] })],
    ["a payment made at a later step", withPaid({ paidAt: 91 })],
    [
      "a guest who has paid, and doesn't leave",
      withPaid({ guest: guest.id, room: guest.room }),
    ],
    ["a guest who pays twice", { payments: [payment, payment] }],
    [
      "a guest of whom it is unclear if they were asked",
      withGuest({ asked: 1 }),
    ],
  ])("refuses %s", (_, change) => {
    expect(read({ ...state, ...change })).toBeNull()
  })

  it("looks at each payment only a few times, however many there are", () => {
    // It runs on every state that another player sends.
    let looks = 0
    const payments = Array.from({ length: 1000 }, (_, i) => ({
      ...payment,
      paidAt: 0,
      get guest() {
        looks += 1
        return `guest-${i}`
      },
    }))
    const many = { ...game, payments }
    expect(read(many)).toBe(many)
    expect(looks).toBeLessThan(10 * payments.length)
  })

  it("takes a payment of a guest who has left since", () => {
    const left = {
      ...game,
      payments: [{ ...payment, paidAt: 0 }],
    }
    expect(read(left)).toBe(left)
  })

  const talk = { guest: guest.id, line: "assigned" }

  it.each<[string, object]>([
    [
      "that can't be closed for too long",
      { reads: longestCeremony(CONFIG) + 1 },
    ],
    ["that could be closed long ago", { reads: -1 }],
    ["out of bed", { inBed: undefined }],
    ["in a conversation", { talk }],
    ["with a hand at work", { workIn: 0 }],
    ["on a day that is still to come", { inBed: 1 }],
    ["on no day", { inBed: "friday" }],
  ])("refuses a report %s", (_, change) => {
    const { plan, room, waited } = guest
    const guests = [{ ...game.guests[0], plan, room, waited }]
    const right = { ...reading, guests }
    expect(read(right)).toBe(right)
    const players = [{ ...reading.players[0], ...change }, bob]
    expect(read(copy({ ...right, players }))).toBeNull()
  })
})

describe("a guest up and about in their room", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann"] })
  const [room, { leak, atDesk, interiorEntrance, hallwayEntrance }] =
    Object.entries(realInn.guestRooms).find(([, each]) => each.leak)!
  const staying = start.guests.find((each) => each.room === room)!
  const withThem = (change: Partial<Guest>, more: Partial<GameState> = {}) => ({
    ...{ ...start, ...more },
    guests: start.guests.map((each) =>
      each === staying ? fitting({ ...each, ...change }) : each,
    ),
  })
  const isTaken = (data: GameState, world = realInn) =>
    stateOf(copy(data), world) !== null
  const { doorway } = realInn.rooms[room].doors.find(
    ({ to }) => to.room === "hallway",
  )!
  const rising = { rises: 1, from: "desk", then: "toBed" } as const
  const DOINGS = [
    ...(["sleeping", "reading", "working", "toBed", "toDesk"] as const),
    ...(["toDoor", "atDoor", "standsBy"] as const),
    ...[{ upset: 0 }, rising, { ...rising, from: "bed" as const }],
    ...(["reading", "working", "toBed", "toDesk", rising] as const).map(
      (then) => ({ upset: 1, then }),
    ),
  ]

  it("is in that room, or in its doorway because of a leak", () => {
    const inDoorway = middleOf(doorway!)
    const leaks = { [room]: { work: 0 } }
    const isTaken = (data: GameState) =>
      stateOf(copy({ ...data, leaks }), realInn) !== null
    for (const doing of DOINGS) {
      const isForLeak = doing === "atDoor" || doing === "standsBy"
      expect(isTaken(withThem({ doing, place: interiorEntrance }))).toBe(true)
      expect(isTaken(withThem({ doing, place: hallwayEntrance }))).toBe(false)
      expect(isTaken(withThem({ doing, place: inDoorway }))).toBe(isForLeak)
      const elsewhere = realInn.guestRooms["room-1"].interiorEntrance
      expect(isTaken(withThem({ doing, place: elsewhere }))).toBe(false)
    }
  })

  it("is out for a leak only once it has begun", () => {
    for (const doing of ["atDoor", "standsBy"] as const) {
      const out = withThem({ doing, place: interiorEntrance })
      const isTakenWith = (state: LeakState) =>
        isTaken({ ...out, leaks: { [room]: state } })
      expect(isTakenWith("notYet")).toBe(false)
      expect(isTakenWith({ work: 0 })).toBe(true)
    }
    const behind = withThem({ doing: "toDoor", place: interiorEntrance })
    expect(isTaken(behind)).toBe(true)
  })

  it("goes back to nothing that they can't have been walked in on at", () => {
    const toDoor = { rises: 1, from: "bed", then: "toDoor" } as const
    for (const then of ["sleeping", "standsBy", toDoor, { upset: 0 }]) {
      const doing = { upset: 0, then } as Guest["doing"]
      expect(isTaken(withThem({ doing, place: interiorEntrance }))).toBe(false)
    }
  })

  it("goes to no desk where there is none", () => {
    const { atDesk: _, ...bare } = innPlan.guestRooms[room]
    void _
    const world = buildWorld({
      ...innPlan,
      guestRooms: { ...innPlan.guestRooms, [room]: bare },
    })
    const toDesk = { rises: 1, from: "bed", then: "toDesk" } as const
    const angry = { upset: 0, then: "working" } as const
    const kept = { upset: 0, then: toDesk } as const
    for (const doing of ["toDesk", toDesk, angry, kept] as const) {
      const going = withThem({ doing, place: atDesk! })
      expect(isTaken(going)).toBe(true)
      expect(isTaken(going, world)).toBe(false)
    }
  })

  it("is up for a leak only in a room that has one", () => {
    const other = start.guests.find(
      (each) => each.wasHere && each.room !== room,
    )!
    const { interiorEntrance: place } = realInn.guestRooms[other.room!]
    const toDoor = { rises: 1, from: "bed", then: "toDoor" } as const
    for (const doing of ["toDoor", "atDoor", "standsBy", toDoor] as const) {
      const guests = [fitting({ ...other, doing, place })]
      expect(isTaken({ ...start, guests, keys: noKeys })).toBe(false)
    }
    const guests = [fitting({ ...other, doing: "toBed", place })]
    expect(isTaken({ ...start, guests, keys: noKeys })).toBe(true)
  })
  const noKeys = Object.fromEntries(
    Object.keys(start.keys).map((each) => [each, "rack"] as const),
  )

  it("can have a leak of the inn, dripping or not, and no other", () => {
    expect(leak).toBeDefined()
    const { workSteps, costsMoreAfter } = CONFIG.leak
    const leaking = (state: unknown, name = room) =>
      ({ ...start, leaks: { [name]: state } }) as GameState
    for (const state of [
      "notYet",
      "fixed",
      { work: 0 },
      { work: workSteps - 1 },
    ])
      expect(isTaken(leaking(state))).toBe(true)
    for (const state of ["dry", null, {}, { work: workSteps }, { work: -1 }])
      expect(isTaken(leaking(state))).toBe(false)
    expect(isTaken(leaking("notYet", "room-1"))).toBe(false)
    expect(isTaken({ ...start, leaks: {} })).toBe(false)
    const mud = [{ ...MUD, id: `leak-${room}` }]
    expect(isTaken({ ...start, mud })).toBe(false)
    const steps = stepsIn(costsMoreAfter, CONFIG)
    expect(isTaken(withThem({ leaked: steps }))).toBe(true)
    expect(isTaken(withThem({ leaked: steps + 1 }))).toBe(false)
  })
})

describe("a promise about a leak, in a state from outside", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann"] })
  const [room, { interiorEntrance: place }] = Object.entries(
    realInn.guestRooms,
  ).find(([, each]) => each.leak)!
  const { promises, costsMoreAfter } = CONFIG.leak
  const most = stepsIn(costsMoreAfter, CONFIG)
  const waiting = { doing: "standsBy", leaked: 90, place } as const
  const withThem = (change: Partial<Guest>, talk = false): GameState => ({
    ...{ ...start, step: 200, leaks: { [room]: { work: 0 } } },
    guests: start.guests.map((each) =>
      each.room === room ? fitting({ ...each, ...waiting, ...change }) : each,
    ),
    players: start.players.map((player) => ({
      ...player,
      ...(talk && {
        talk: {
          guest: start.guests.find((each) => each.room === room)!.id,
          ...({ line: "tellsOfLeak", since: 190 } as const),
        },
      }),
    })),
  })
  const isTaken = (data: unknown) => stateOf(copy(data), realInn) !== null
  const { leaked: _, ...dry } = waiting
  void _

  it("is one that the game can make", () => {
    for (const fix of ["rightAway", "shortly"] as const) {
      const longest = stepsIn(promises[fix].costsMoreAfter, CONFIG)
      expect(isTaken(withThem({ promised: { fix, at: 0 } }))).toBe(true)
      const at = 80
      const promised = { fix, at }
      const last = at + longest
      expect(isTaken(withThem({ promised, leaked: last }))).toBe(true)
      expect(isTaken(withThem({ promised, leaked: last + 1 }))).toBe(false)
      expect(isTaken(withThem({ promised, leaked: at - 1 }))).toBe(false)
      // They reply from their door, and then go in.
      const atDoor = { promised, doing: "atDoor" } as const
      expect(isTaken(withThem(atDoor))).toBe(true)
      const replied = at + 10 * CONFIG.stepsPerSecond
      expect(isTaken(withThem({ ...atDoor, leaked: replied }))).toBe(false)
      const inside = { promised, leaked: replied }
      expect(isTaken(withThem(inside))).toBe(true)
      const late = { fix, at: most + 1 }
      expect(isTaken(withThem({ promised: late, leaked: most + 9 }))).toBe(
        false,
      )
    }
    const other = { fix: "never", at: 0 } as unknown as Guest["promised"]
    expect(isTaken(withThem({ promised: other }))).toBe(false)
    expect(isTaken(withThem({ leaked: 1.5 }))).toBe(false)
    expect(isTaken(withThem({ leaked: -1 }))).toBe(false)
  })

  it("is given only to who has a leak to tell of", () => {
    const promised = { fix: "shortly", at: 0 } as const
    const never = withThem({ promised })
    const guests = never.guests.map((guest) =>
      guest.room === room
        ? { ...guest, ...dry, leaked: undefined, promised }
        : guest,
    )
    expect(isTaken({ ...never, guests })).toBe(false)
    const elsewhere = never.guests.map((guest) =>
      guest.wasHere && guest.room !== room
        ? { ...guest, leaked: 9, promised }
        : guest,
    )
    expect(isTaken({ ...never, guests: elsewhere })).toBe(false)
  })

  it("is talked about only until it is given", () => {
    expect(isTaken(withThem({}, true))).toBe(true)
    const promised = { fix: "shortly", at: 0 } as const
    expect(isTaken(withThem({ promised }, true))).toBe(false)
    expect(isTaken(withThem({ leaked: undefined }, true))).toBe(false)
  })
})

describe("the phone, in a state from outside", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann", "bob"] })
  const [caller, other] = start.guests.filter(({ wasHere }) => wasHere)
  const day = Math.floor(minutesAt(0, CONFIG) / MINUTES_PER_DAY)
  const calls = [
    { at: 600, by: caller.id, what: "towel", missed: 1 },
    { at: 700, by: other.id, what: "toilet" },
    { at: 800 },
  ] as const
  const rings = { by: caller.id, since: 5 }
  const line = { guest: caller.id, line: "asksForTowel", since: 5 } as const
  const [one, two] = start.players
  const awake = fitting({ ...caller, doing: "reading" } as const)
  const base: GameState = {
    ...{ ...start, step: 20, phone: { ...start.phone, day, calls } },
    guests: start.guests.map((each) => (each === caller ? awake : each)),
  }
  const ringing = { ...base, phone: { ...base.phone, rings } }
  const onPhone = { ...base, players: [{ ...one, talk: line }, two] }
  const withCaller = (change: object, from: GameState = base) => ({
    ...from,
    guests: from.guests.map((each) =>
      each === awake ? fitting({ ...each, ...change }) : each,
    ),
  })
  const wants = { what: "towel", since: 20 }
  const isTaken = (data: unknown, world = realInn) =>
    stateOf(copy(data), world) !== null

  it("can ring, be answered, and have been asked for something", () => {
    for (const each of [
      ...[start, base, ringing, onPhone],
      withCaller({ wants, calledAt: 0 }),
      withCaller({
        wants: { ...wants, what: "toilet", work: 1 },
        calledAt: 0,
      }),
    ])
      expect(isTaken(each)).toBe(true)
  })

  const withPhone = (change: object) => ({
    ...base,
    phone: { ...base.phone, ...change },
  })
  const { tries, ringMinutes } = CONFIG.phone
  const tooLong = stepsIn(ringMinutes, CONFIG)
  it.each<[string, unknown]>([
    ["no numbers to draw", withPhone({ random: undefined })],
    ["calls of a day to come", withPhone({ day: day + 1 })],
    ["a call at no whole minute", withPhone({ calls: [{ at: 0.5 }] })],
    [
      "a call by nobody here",
      withPhone({ calls: [{ at: 1, by: "x", what: "towel" }] }),
    ],
    ["a call missed by nobody", withPhone({ calls: [{ at: 1, missed: 1 }] })],
    [
      "a call missed as often as they try",
      withPhone({ calls: [{ ...calls[0], missed: tries }] }),
    ],
    ["a call about nothing", withPhone({ calls: [{ at: 1, by: caller.id }] })],
    ["a call about the moon", withPhone({ last: "moon" })],
    [
      "a coffee for who drinks none",
      withCaller({
        wants: { ...wants, what: "coffee" },
        calledAt: 0,
        craving: undefined,
      }),
    ],
    [
      "a towel worked on",
      withCaller({ wants: { ...wants, work: 1 }, calledAt: 0 }),
    ],
    [
      "a toilet that is done",
      withCaller({
        wants: { ...wants, what: "toilet", work: CONFIG.toilet.workSteps },
        calledAt: 0,
      }),
    ],
    ["two calls by one", withPhone({ calls: [calls[0], calls[0]] })],
    ["ringing for no call", withPhone({ calls: [calls[1]], rings })],
    [
      "ringing from a step to come",
      withPhone({ rings: { ...rings, since: 21 } }),
    ],
    ["ringing for too long", { ...ringing, step: 5 + tooLong }],
    ["ringing while someone is on it", { ...onPhone, phone: ringing.phone }],
    ["ringing for who sleeps", withCaller({ doing: "sleeping" }, ringing)],
    ["a caller who sleeps", withCaller({ doing: "sleeping" }, onPhone)],
    [
      "two on it at once",
      {
        ...withPhone({}),
        guests: start.guests.map((each) =>
          each.wasHere ? fitting({ ...each, doing: "reading" }) : each,
        ),
        players: [
          { ...one, talk: line },
          { ...two, talk: { ...line, guest: other.id } },
        ],
      },
    ],
    ["a wish for the moon", withCaller({ wants: { ...wants, what: "moon" } })],
    ["a wish to come", withCaller({ wants: { ...wants, since: 21 } })],
    [
      "a wish of who leaves",
      withCaller({ wants, doing: undefined, plan: "leave" }),
    ],
    [
      "a call that is yet to come",
      withCaller({ calledAt: (day + 1) * MINUTES_PER_DAY }),
    ],
  ])("doesn't have %s", (_, data) => expect(isTaken(data)).toBe(false))

  it("neither rings nor is to where there is none", () => {
    const { phone: _, ...bare } = innPlan
    void _
    const world = buildWorld(bare)
    expect(isTaken(start, world)).toBe(true)
    for (const each of [base, ringing, { ...onPhone, phone: start.phone }])
      expect(isTaken(each, world)).toBe(false)
  })
})

describe("towels from the closet, in a state from outside", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann", "bob"] })
  const [one, two] = start.players
  const { id } = start.guests.find(({ wasHere }) => wasHere)!
  const late = stepsIn(CONFIG.phone.lateAfter, CONFIG)
  const withThem = (change: Partial<Guest>): GameState => ({
    ...{ ...start, step: late + 20 },
    guests: start.guests.map((each) =>
      each.id === id
        ? fitting({ ...each, doing: "reading", calledAt: 0, ...change })
        : each,
    ),
  })
  const holding: GameState = {
    ...start,
    towels: towelsOf(one.id),
  }
  const isTaken = (data: unknown) => stateOf(copy(data), realInn) !== null
  const wishFrom = (since: number) => ({ what: "towel", since }) as const

  it("can be in hand, also of who is away, and wanted, late or not", () => {
    for (const each of [
      holding,
      { ...holding, players: [{ ...one, away: true }, two] },
      withThem({ wants: wishFrom(21) }),
      withThem({ wants: wishFrom(20), lateWish: true }),
      // From an earlier day
      withThem({ wants: wishFrom(21), lateWish: true }),
      withThem({ lateWish: true }),
      withThem({ madeUp: true, notMadeUp: true }),
    ])
      expect(isTaken(each)).toBe(true)
  })

  it.each<[string, unknown]>([
    [
      "one in full hands",
      {
        ...holding,
        litter: { ...start.litter, "pillow-1": carried(one.id) },
      },
    ],
    [
      "a room that was made up of who never had one",
      {
        ...start,
        guests: start.guests.map((each) =>
          each.room === null ? { ...each, madeUp: true } : each,
        ),
      },
    ],
    [
      "a room to be left to make up of who is in it",
      withThem({ leavesMess: true }),
    ],
    ["a wish that is late unknown", withThem({ wants: wishFrom(20) })],
    [
      "a wish of who never called",
      withThem({ wants: wishFrom(21), calledAt: undefined }),
    ],
    [
      "a late towel of who never called",
      withThem({ lateWish: true, calledAt: undefined }),
    ],
    [
      "a wish of who goes down to check out",
      withThem({ wants: wishFrom(21), doing: undefined, plan: "bringKey" }),
    ],
  ])("doesn't have %s", (_, data) => expect(isTaken(data)).toBe(false))
})

describe("the day a guest has decided for, in a state from outside", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann"] })
  const isTaken = (change: Partial<Guest>) => {
    const guests = start.guests.map((each) => ({ ...each, ...change }))
    return stateOf(copy({ ...start, guests }), realInn) !== null
  }
  const outing = { at: 600, lasts: 100 }

  it("has come, and is that of the outing they decided on", () => {
    expect(isTaken({ decided: 0 })).toBe(true)
    expect(isTaken({ decided: 0, outing })).toBe(true)
    for (const decided of [1, -1, 0.5]) expect(isTaken({ decided })).toBe(false)
    expect(isTaken({ outing })).toBe(false)
    expect(
      isTaken({ decided: 0, outing: { ...outing, at: outing.at + 1440 } }),
    ).toBe(false)
  })
})

describe("a hangover, in a state from outside", () => {
  const start = createGame(realInn, { seed: 1, players: ["ann"] })
  const { id } = start.guests.find(({ hungover }) => hungover)!
  const withThem = (change: Partial<Guest>, state = start): GameState => ({
    ...state,
    guests: state.guests.map((each) =>
      each.id === id ? { ...each, ...change } : each,
    ),
  })
  const isTaken = (data: unknown) => stateOf(copy(data), realInn) !== null
  const over = stepsIn(CONFIG.hangover.until - CONFIG.startMinute, CONFIG)

  it("is of who is here to party, and can have made them want quiet", () => {
    expect(isTaken(start)).toBe(true)
    for (const bothered of [
      { woken: 1 },
      { disturbed: true },
      { heardSinging: true },
    ] as const)
      for (const hungover of [true, undefined] as const)
        expect(
          isTaken(withThem({ ...bothered, hungover, wantedQuiet: true })),
        ).toBe(true)
  })

  it.each<[string, unknown]>([
    ["of who is here for something else", withThem({ purpose: "rest" })],
    [
      "that wanted quiet of who is here for something else",
      withThem({
        ...{ purpose: "work", hungover: undefined },
        ...{ woken: 1, wantedQuiet: true },
      }),
    ],
    [
      "that wanted quiet when nobody bothered them",
      withThem({ wantedQuiet: true }),
    ],
    ["late in the day", { ...start, step: over + 1 }],
    ["that is none", withThem({ hungover: false as unknown as true })],
  ])("isn't one %s", (_, data) => expect(isTaken(data)).toBe(false))

  it("isn't of a guest who is here for nothing that is known", () => {
    for (const purpose of [undefined, "toString", "holiday"])
      expect(isTaken(withThem({ purpose: purpose as Guest["purpose"] }))).toBe(
        false,
      )
  })
})

describe("somebody drunk, in a state from outside", () => {
  const home = Array.from({ length: 350 }).reduce<GameState>(
    (state) => tick(realInn, state, {}),
    partyNight(realInn, { players: ["ann"] }),
  )
  // Of whom one is on their way along the hallway
  const singer = singerOf(home)
  const withThem = (change: Partial<Guest>): GameState => ({
    ...home,
    guests: home.guests.map((each) =>
      each.id === singer.id ? { ...each, ...change } : each,
    ),
  })
  const isTaken = (data: unknown) => stateOf(copy(data), realInn) !== null
  const { step } = home
  const { from, to } = CONFIG.singing.again.after
  const says = (line: LineId) => ({ says: { line, since: step } })

  it("sings, or was asked not to", () => {
    expect(singer.tipsy?.voice).toBe("loudly")
    expect(isTaken(home)).toBe(true)
    const quiet = { ...singer, says: undefined }
    for (const change of [
      { tipsy: { voice: "loudly", again: from } },
      { tipsy: { voice: "softly" }, ...says("singsSoftly") },
      { ...quiet, tipsy: { hushed: step } },
      { ...quiet, tipsy: { hushed: step - to + 2, again: to - 1 } },
      { tipsy: { hushed: step }, ...says("saysSorry") },
    ] as const)
      expect(isTaken(withThem(change)), JSON.stringify(change.tipsy)).toBe(true)
  })

  it.each<[string, Partial<Guest>]>([
    ["at another voice", { tipsy: { voice: "badly" as "softly" } }],
    ["who neither sings nor was asked not to", { tipsy: {} }],
    ["who does both", { tipsy: { voice: "loudly", hushed: step } }],
    ["who was asked later", { tipsy: { hushed: step + 1 } }],
    [
      "who should have begun again",
      { says: undefined, tipsy: { hushed: step - from, again: from } },
    ],
    [
      "who begins again a second time",
      { tipsy: { voice: "softly", again: from }, ...says("singsSoftly") },
    ],
    ["who begins again at once", { tipsy: { voice: "loudly", again: 1 } }],
    ["who begins again late", { tipsy: { voice: "loudly", again: to } }],
    ["who has no hangover to come", { hungover: undefined }],
    ["who is on their way out", { plan: "goOut" }],
    [
      "who is in their room",
      { place: realInn.guestRooms[singer.room!].guestDestination },
    ],
    ["who sings, but was asked not to", { tipsy: { hushed: step } }],
    ["who sings another song", says("singsSoftly")],
  ])("isn't one %s", (_, change) =>
    expect(isTaken(withThem(change))).toBe(false),
  )

  it("is the only one who sings, and wakes only who has a room", () => {
    const [other] = home.guests.filter(({ id }) => id !== singer.id)
    const withOther = (change: Partial<Guest>) => ({
      ...home,
      guests: home.guests.map((each) =>
        each === other ? { ...each, ...change } : each,
      ),
    })
    expect(isTaken(withOther({ heardSinging: true }))).toBe(true)
    expect(isTaken(withOther({ heardSinging: false as unknown as true }))).toBe(
      false,
    )
    expect(isTaken(withOther(says("sings")))).toBe(false)
    const waits = createGame(realInn, { seed: 1, players: ["ann"] })
    const guests = waits.guests.map((guest) =>
      guest.wasHere ? guest : { ...guest, heardSinging: true },
    )
    expect(isTaken({ ...waits, guests })).toBe(false)
  })
})

describe("somebody who works in the lobby", () => {
  const shift = { from: 10 * 60, until: 17 * 60 }
  const work = { purpose: "work", worksHere: true, shift } as const
  const start = morning({ change: { ...work, leavesMess: true } })
  const down = untilSo(start, (each) => guestIn(each).plan === "sit").at(-1)!
  const isTaken = (state: GameState, change: Partial<Guest>) => {
    const guests = state.guests.map((each) => ({ ...each, ...change }))
    return stateOf(copy({ ...state, guests }), realInn) !== null
  }

  it("is taken before it, there, and with no work today", () => {
    expect(isTaken(start, {})).toBe(true)
    expect(isTaken(down, {})).toBe(true)
    expect(isTaken(down, { shift: undefined })).toBe(true)
  })

  it.each<[string, GameState, Partial<Guest>]>([
    ["is here for something else", down, { purpose: "vacation" }],
    ["goes out to work", down, { worksHere: undefined }],
    ["is done before they begin", down, { shift: { ...shift, until: 600 } }],
    ["works on another day", down, { shift: { from: 2040, until: 2460 } }],
    ["works from half a minute on", down, { shift: { ...shift, from: 600.5 } }],
    ["is to go out too", down, { outing: { at: 700, lasts: 60 } }],
    ["is on their way out", start, { plan: "goOut", doing: undefined }],
    ["leaves a mess with no work", start, { shift: undefined }],
    [
      "leaves a mess as they only sit there",
      down,
      { shift: undefined, leavesMess: true },
    ],
  ])("is refused who %s", (_, state, change) => {
    expect(isTaken(state, change)).toBe(false)
  })
})

describe("somebody who fetches a coffee", () => {
  const planIs = (plan: Guest["plan"]) => (state: GameState) =>
    guestIn(state).plan === plan
  const start = wanting(true)
  const goes = untilSo(start, planIs("getCoffee"), NEVER).at(-1)!
  const there = untilSo(goes, planIs("atMachine"), NEVER).at(-1)!
  const gets = tick(realInn, there, {}, NEVER)
  const sits = untilSo(gets, planIs("sit"), NEVER).at(-1)!
  const goesUp = untilSo(sits, planIs("goUp"), NEVER).at(-1)!
  const isTaken = (state: GameState, change: Partial<Guest> = {}) => {
    const guests = state.guests.map((each) => ({ ...each, ...change }))
    return stateOf(copy({ ...state, guests }), realInn) !== null
  }

  it("is taken all the way, also once they have found none", () => {
    for (const each of [start, goes, there, gets, sits, goesUp]) {
      expect(isTaken(each)).toBe(true)
      expect(isTaken(each, { noCoffee: true })).toBe(true)
    }
  })

  it("is taken all the way with a hangover too, but not to sit without a wish for one", () => {
    const ill = { purpose: "party", hungover: true } as const
    for (const each of [start, goes, there, gets, sits, goesUp])
      expect(isTaken(each, ill)).toBe(true)
    expect(isTaken(sits, { ...ill, cup: undefined, craving: undefined })).toBe(
      false,
    )
  })

  const craving = guestIn(start).craving!
  const { rises } = CONFIG.coffee
  it.each<[string, GameState, Partial<Guest>]>([
    ["drinks none", goes, { craving: undefined }],
    ["drinks none, but has a cup", sits, { craving: undefined }],
    [
      "minds that there is none, and drinks none",
      start,
      {
        ...{ craving: undefined, noCoffee: true },
      },
    ],
    ["goes to no seat after it", goes, { seat: undefined }],
    ["goes to it and does something", goes, { doing: "sitting" }],
    ["fills a cup elsewhere", there, { place: realInn.desk }],
    ["has a cup before they get there", goes, { cup: 700 }],
    ["takes it up to their room", goesUp, { cup: 700 }],
    ["has half a minute left in it", sits, { cup: 700.5 }],
    ["wants it too much", start, { craving: { ...craving, level: 100_001 } }],
    ["wants it from later on", start, { craving: { ...craving, at: 601 } }],
    ["wants it at no rate", start, { craving: { ...craving, rises: 0 } }],
    ["wants it too fast", start, { craving: { ...craving, rises: rises.to } }],
  ])("is refused who %s", (_, state, change) => {
    expect(isTaken(state, change)).toBe(false)
  })

  it("is refused with another who fetches one at once", () => {
    const [guest] = there.guests
    const seat = realInn.seats.find(({ id }) => id !== guest.seat)!.id
    const other = { ...guest, id: "other", seat }
    const both = { ...there, guests: [guest, other] }
    expect(stateOf(copy(both), realInn)).toBeNull()
  })
})

describe("somebody who comes down to sit in the lobby", () => {
  const goes = untilSo(morning(), (each) => guestIn(each).plan === "goSit")
  const setsOff = goes[1]
  const walks = goes.at(-1)!
  const sits = untilSo(walks, (each) => guestIn(each).plan === "sit").at(-1)!
  const getsUp = untilSo(sits, (each) => guestIn(each).plan === "goUp").at(-1)!
  const goesUp = untilSo(getsUp, (each) => !guestIn(each).seat).at(-1)!
  const isTaken = (state: GameState) => stateOf(copy(state), realInn) !== null
  const withThem = (state: GameState, change: Partial<Guest>): GameState => ({
    ...state,
    guests: state.guests.map((each) => ({ ...each, ...change })),
  })
  const { seat } = guestIn(sits)
  const other = realInn.seats.find(({ id }) => id !== seat)!

  it("is taken all the way", () => {
    for (const each of [setsOff, walks, sits, getsUp, goesUp])
      expect(isTaken(each)).toBe(true)
  })

  it.each<[string, GameState, Partial<Guest>]>([
    ["goes to no seat", walks, { seat: undefined }],
    ["goes to one that there isn't", walks, { seat: "armchair-9" }],
    ["does something on the way", walks, { doing: "sitting" }],
    ["sits in no seat", sits, { seat: undefined }],
    ["sits in another than theirs", sits, { seat: other.id }],
    ["sits beside it", sits, { place: other.beside }],
    ["sleeps there", sits, { doing: "reading" }],
    ["sits there with a plan to stay in their room", sits, { plan: "stay" }],
    [
      "sits in none, in their room",
      sits,
      {
        ...{ plan: "stay", seat: undefined },
        place: realInn.guestRooms["room-4"].guestDestination,
      },
    ],
    ["gets up from there and is out", getsUp, { plan: "goOut" }],
    [
      "gets up to go to the desk",
      getsUp,
      {
        doing: { rises: 1, from: "seat", then: "toDesk" },
      },
    ],
    ["has no room to go back to", sits, { room: null }],
    ["keeps the seat on the way up", goesUp, { seat }],
    ["reads on the way up", goesUp, { doing: "reading" }],
    ["has one while they read", setsOff, { doing: "reading" }],
    ["is dizzy with a hangover", sits, { purpose: "party", hungover: true }],
    [
      "waits for a towel",
      sits,
      {
        ...{ calledAt: 0, wants: { what: "towel", since: sits.step } },
      },
    ],
  ])("is refused who %s", (_, state, change) => {
    expect(isTaken(withThem(state, change))).toBe(false)
  })

  it("is refused as a second in one seat, or while their room leaks", () => {
    const [guest] = sits.guests
    const second = { ...guest, id: "second", room: "room-2" }
    expect(isTaken({ ...sits, guests: [guest, second] })).toBe(false)
    const { down } = other
    const beside = { ...second, seat: other.id, place: down }
    expect(isTaken({ ...sits, guests: [guest, beside] })).toBe(true)
    const inRoom3 = withThem(sits, { room: "room-3" })
    const keys = { ...sits.keys, "room-4": "rack" as const }
    expect(isTaken({ ...inRoom3, keys })).toBe(true)
    for (const leak of ["notYet", { work: 0 }] as const)
      expect(isTaken({ ...inRoom3, keys, leaks: { "room-3": leak } })).toBe(
        false,
      )
  })
})

describe("Sally, in a state from outside", () => {
  const { smokingSpot: place } = innWorld
  const now = { ...at(game, DAY + 12 * HOUR), players: [ann] }
  const [from, until] = [DAY + 10 * HOUR, DAY + 14 * HOUR]
  const maid = { random: 1, day: 1, shift: { from, until }, here: { place } }
  const through = { from: "street", to: "lobby", shut: true }

  it.each([
    ["before her first day", { random: 1, day: -1 }],
    ["who is still to come", { ...maid, here: undefined }],
    ["who has gone", { random: 1, day: 1 }],
    ["out front", maid],
    ["at the door", { ...maid, here: { place, through } }],
    ["on her way to smoke", { ...maid, here: { place, smokes: "onWay" } }],
    ["smoking", { ...maid, here: { place, smokes: until } }],
    [
      "at work",
      { ...maid, here: { place, room: "room-1", busy: { id: "a", steps: 1 } } },
    ],
  ])("is taken: %s", (_, maid) => {
    const state = JSON.parse(JSON.stringify({ ...now, maid })) as unknown
    expect(read(state)).toEqual(state)
  })

  it.each([
    ["missing", undefined],
    ["without random numbers", { ...maid, random: undefined }],
    ["on a day to come", { ...maid, day: 2 }],
    ["there on a day off", { ...maid, shift: undefined }],
    ["gone before she comes", { ...maid, shift: { from: until, until: from } }],
    ["nowhere", { ...maid, here: { place: { x: -1e9, y: 0 } } }],
    ["without a place", { ...maid, here: { through } }],
    ["in no guest room", { ...maid, here: { place, room: "lobby" } }],
    ["busy with nothing", { ...maid, here: { place, busy: { steps: 1 } } }],
    ["smoking for no time", { ...maid, here: { place, smokes: "long" } }],
    [
      "going through a wall",
      { ...maid, here: { place, through: { ...through, to: "room-1" } } },
    ],
  ])("is refused: %s", (_, maid) => {
    expect(read({ ...now, maid })).toBeNull()
  })
  it("has things in hand only while she is there", () => {
    const [id] = Object.keys(now.litter)
    const litter = { ...now.litter, [id]: { kind: "carried", by: SALLY } }
    expect(read({ ...now, litter, maid })).not.toBeNull()
    const away = { ...maid, here: undefined }
    expect(read({ ...now, litter, maid: away })).toBeNull()
  })
})
