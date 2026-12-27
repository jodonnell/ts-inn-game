import { longestCeremony } from "@/src/sim/ceremony"
import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, minutesAt, stepsIn, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { SALLY } from "@/src/sim/housework"
import { patienceOf } from "@/src/sim/personalities"
import { innPlan, innWorld as realInn } from "@/src/sim/rooms"
import { quietInn as innWorld } from "../quietInn"
import { doorOf } from "@/src/sim/doors"
import {
  createGame,
  type GameState,
  type Guest,
  type Player,
} from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { inRoom } from "../places"
import { aTowel, inHandOf, towelsOf } from "./towelsOf"
import { at, DAY, HOUR } from "./saturday"
import { withLowFire } from "./states"
import { fitting } from "./tired"
import { buildWorld } from "@/src/sim/buildWorld"
import { middleOf, type Place } from "@/src/sim/world"
import { game, ann, bob, guest, MUD, payment, state, copy } from "./checkedGame"

const sleeper = game.guests.find(({ doing }) => doing === "sleeping")!

/** The rates that such a guest can have. */
const OWN = CONFIG.traits[guest.trait]

const carried = (by: string) => ({ kind: "carried", by }) as const

const read = (data: unknown) => stateOf(data, innWorld)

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
    const choice = "giveBooked"
    expect(isTaken({ choice, room: "room-2" })).toBe(true)
    expect(isTaken({ choice })).toBe(false)
    expect(isTaken({ choice, room: "lobby" })).toBe(false)
    for (const none of ["weHaveRoom", "offerOther"]) {
      expect(isTaken({ choice: none })).toBe(true)
      expect(isTaken({ choice: none, room: "room-5" })).toBe(false)
    }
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
    expect(read(withWords("safeTravels", "weHaveRoom"))).toBeNull()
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

  it("takes a bigger bin with as much as that holds, if the inn has them", () => {
    const { holds } = CONFIG.innShop.biggerBins
    const having = (fill: number, innOwns: GameState["innOwns"]) =>
      read(copy({ ...state, innOwns, bins: { ...state.bins, "room-3": fill } }))
    expect(having(holds, ["biggerBins"])).not.toBeNull()
    expect(having(holds + 1, ["biggerBins"])).toBeNull()
    expect(having(CONFIG.binHolds + 1, [])).toBeNull()
  })

  it("takes as many sheets on their shelf, and about, as the inn has", () => {
    const beds = Object.keys(innWorld.guestRooms).length
    const { spares } = CONFIG.linen
    const { spares: more } = CONFIG.innShop.spareLinen
    const lying = {
      kind: "floor",
      ...inRoom("hallway", { x: 30_000, y: 25_000 }),
      is: "clean",
    }
    const withSheets = (count: number, innOwns: GameState["innOwns"]) => {
      const laundry = { ...state.laundry, sheets: count }
      return read(copy({ ...state, innOwns, laundry }))
    }
    const withOne = (number: number, innOwns: GameState["innOwns"]) =>
      read(copy({ ...state, innOwns, linen: { [`linen-${number}`]: lying } }))
    for (const having of [withSheets, withOne]) {
      expect(having(beds + spares, [])).not.toBeNull()
      expect(having(beds + spares + 1, [])).toBeNull()
      expect(having(beds + more, ["spareLinen"])).not.toBeNull()
      expect(having(beds + more + 1, ["spareLinen"])).toBeNull()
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

  it("takes as much in hand as fits a basket, of who has one, and no bag in it", () => {
    const { holds } = CONFIG.shop.basket
    const ids = innWorld.rooms["room-3"].litter
      .map(({ id }) => id)
      .slice(0, holds + 1)
    const holding = (
      count: number,
      owns: Player["owns"],
      more: object = {},
    ) => ({
      ...state,
      players: [{ ...state.players[0], owns }, bob],
      litter: {
        ...state.litter,
        ...Object.fromEntries(
          ids.slice(0, count).map((id) => [id, carried("ann")]),
        ),
      },
      ...more,
    })
    const mixed = {
      towels: towelsOf("ann"),
      linen: { "linen-1": { ...carried("ann"), is: "wet" } },
    }
    const taken = [holding(holds, ["basket"]), holding(1, ["basket"], mixed)]
    for (const each of taken) expect(read(copy(each))).toEqual(each)
    for (const each of [
      holding(holds + 1, ["basket"]),
      holding(holds, undefined),
      holding(2, ["runningShoes"]),
      holding(1, undefined, mixed),
      holding(1, ["basket"], { bags: { "bag-room-3-3": carried("ann") } }),
      holding(1, ["basket"], { cups: { "cup-1": carried("ann") } }),
      // What Ann has bought is of no use to Bob.
      holding(1, ["basket"], { towels: towelsOf("bob", "bob") }),
    ])
      expect(read(copy(each))).toBeNull()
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

  it.each(["sawLitter", "sawMouse", "wasCold"])(
    "takes a guest who saw something there, but no other word of it: %s",
    (sight) => {
      const saw = { ...state, guests: [{ ...guest, [sight]: true }] }
      expect(read(copy(saw))).toEqual(saw)
      expect(
        read({ ...state, guests: [{ ...guest, [sight]: false }] }),
      ).toBeNull()
    },
  )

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
    const said = { choice: "weHaveRoom", since: state.step } as const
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
    const last = withLowFire(keptFor(longest - 1, { place }))
    const left = tick(innWorld, last, {})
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

  it("takes no day still to come for the last on which the bank was paid", () => {
    const today = todayOf(game, CONFIG)
    const paidUp = (day: unknown) => read({ ...game, paidUp: day })
    for (const day of [-1, today]) expect(paidUp(day)).not.toBeNull()
    for (const day of [-2, today + 1, null, 0.5]) expect(paidUp(day)).toBeNull()
  })

  describe("with closed rooms", () => {
    const rooms = Object.keys(innWorld.guestRooms)
    const closing = (closedRooms: unknown, change: object = {}) =>
      read(copy({ ...game, closedRooms, ...change }))
    const doorOut = (room: string) => doorOf(innWorld, room)!.id
    const [taken, other] = rooms

    it("takes any of the guest rooms, once each, and nothing else", () => {
      for (const room of rooms) expect(closing([room])).not.toBeNull()
      expect(closing(rooms)).not.toBeNull()
      const wrong = [[taken, taken], ["lobby"], ["room-99"], taken, null]
      for (const closed of [...wrong, undefined])
        expect(closing(closed)).toBeNull()
    })

    it("lets nobody have one but who leaves", () => {
      const has = (change: Partial<Guest>) => {
        const having = { ...guest, room: taken, ...change }
        const keys = { ...game.keys, [taken]: { kind: "guest", id: guest.id } }
        const isGone = having.plan === "leave"
        return {
          guests: [having],
          ...(!isGone && { keys }),
        }
      }
      expect(closing([other], has({}))).not.toBeNull()
      expect(closing([taken], has({}))).toBeNull()
      expect(closing([taken], has({ plan: "bringKey" }))).toBeNull()
      expect(closing([taken], has({ plan: "leave" }))).not.toBeNull()
    })

    it("has its door shut", () => {
      const open = { doors: { ...game.doors, [doorOut(taken)]: true } }
      expect(closing([other], open)).not.toBeNull()
      expect(closing([taken], open)).toBeNull()
    })

    it("has Sally turn over no such room", () => {
      const here = { place: innWorld.wayOut!, room: taken }
      const maid = { ...game.maid, shift: { from: 0, until: HOUR }, here }
      expect(closing([other], { maid })).not.toBeNull()
      expect(closing([taken], { maid })).toBeNull()
    })

    it("has nobody shut in it or in its bathroom", () => {
      const { bathroom, guestDestination, hallwayEntrance } =
        innWorld.guestRooms[taken]
      const inBath = middleOf(innWorld.rooms[bathroom!].floors[0])
      const at = (place: Place) => [
        ...game.players.map(({ id }) => ({
          players: game.players.map((each) =>
            each.id === id ? { ...each, place } : each,
          ),
        })),
        { guests: [{ ...guest, place, plan: "leave" }] },
        {
          maid: {
            ...{ ...game.maid, shift: { from: 0, until: HOUR } },
            here: { place },
          },
        },
      ]
      for (const place of [guestDestination, inBath])
        for (const somebody of at(place)) {
          expect(closing([other], somebody)).not.toBeNull()
          expect(closing([taken], somebody)).toBeNull()
        }
      for (const somebody of at(hallwayEntrance))
        expect(closing([taken], somebody)).not.toBeNull()
    })

    it("closes none that is kept for somebody", () => {
      const reads = (closedRooms: readonly string[]) =>
        stateOf({ ...booked, closedRooms }, innWorld)
      const game = createGame(innWorld, { seed: 1, players: ["ann"] })
      const [kept, ...others] = Object.keys(innWorld.guestRooms)
      const booked = {
        ...{ ...game, guests: [] },
        keys: Object.fromEntries(
          Object.keys(game.keys).map((room) => [room, "rack"]),
        ),
        bookings: {
          ...game.bookings,
          kept: { who: "planner", room: kept, at: CONFIG.startMinute },
        },
      } as const
      expect(reads([kept])).toBeNull()
      expect(reads(others)).not.toBe(null)
    })
  })

  it("has a step that has come for each room that the storm got into", () => {
    const [room, other] = Object.keys(innWorld.guestRooms)
    const hit = (stormHit: unknown) => read(copy({ ...state, stormHit }))
    const { step } = state
    for (const right of [{}, { [room]: step }, { [room]: 0, [other]: step }])
      expect(hit(right)).not.toBeNull()
    const wrong = [{ [room]: step + 1 }, { [room]: -1 }, { [room]: null }]
    for (const each of [...wrong, { lobby: 0 }, [], null, undefined])
      expect(hit(each)).toBeNull()
  })

  it("takes the day on which a repaired room is open again, if it is shut until then", () => {
    const [room] = Object.keys(innWorld.guestRooms)
    const today = todayOf(game, CONFIG)
    const repaired = (
      day: unknown,
      closedRooms: readonly string[],
      stormHit: object = { [room]: game.step },
    ) => {
      const reopensOn = { [room]: day }
      return read(copy({ ...game, stormHit, closedRooms, reopensOn }))
    }
    expect(repaired(today + 1, [room])).not.toBeNull()
    expect(repaired(today, [])).not.toBeNull()
    // It would be open by now, or isn't yet, or opens later than the next day.
    expect(repaired(today, [room])).toBeNull()
    expect(repaired(today + 1, [])).toBeNull()
    expect(repaired(today + 2, [room])).toBeNull()
    expect(repaired("soon", [room])).toBeNull()
    // Nothing is repaired that the storm hasn't got into.
    expect(repaired(today + 1, [room], {})).toBeNull()
    const nowhere = { attic: today + 1 }
    expect(read(copy({ ...game, reopensOn: nowhere }))).toBeNull()
  })

  it("takes as many cups in the coffee machine as it holds, and none in an empty one", () => {
    const { machine } = innWorld.coffee!
    const { holds } = CONFIG.coffee
    const having = (state: object, id = machine) =>
      read(copy({ ...game, fixtures: { ...game.fixtures, [id]: state } }))
    for (const cups of [1, holds])
      expect(having({ done: true, work: 0, cups })).not.toBeNull()
    for (const cups of [undefined, 0, holds + 1, 1.5, "2"])
      expect(having({ done: true, work: 0, cups })).toBeNull()
    expect(having({ done: false, work: 1 })).not.toBeNull()
    expect(having({ done: false, work: 0, cups: 1 })).toBeNull()
    expect(having({ done: true, work: 0, cups: 1 }, "bed-3")).toBeNull()
  })

  it("takes what the inn owns if the shop has it, once each, and as many cups as go with it", () => {
    const { machine } = innWorld.coffee!
    const owning = (innOwns: unknown, cups = 1) => {
      const pot = { done: true, work: 0, cups }
      const fixtures = { ...game.fixtures, [machine]: pot }
      return read(copy({ ...game, innOwns, fixtures }))
    }
    const { holds } = CONFIG.innShop.bigCoffeeMachine
    expect(owning([], holds)).toBeNull()
    expect(owning(["bigCoffeeMachine"], holds)).not.toBeNull()
    expect(owning(["bigCoffeeMachine"], holds + 1)).toBeNull()
    const twice = ["bigCoffeeMachine", "bigCoffeeMachine"]
    for (const wrong of [twice, ["wings"], "bigCoffeeMachine", {}, undefined])
      expect(owning(wrong)).toBeNull()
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
    // closet, nor a coffee poured, nor a bed stripped, nor a cobweb swept or a floorboard repaired,
    // nor has the storm got in anywhere, or the roof leaked, or a room been repaired, or anybody
    // come with
    // luggage, nor is a tray in use,
    // nor any junk broken up.
    const isNoneYet = [
      ...["bags", "towels", "cups", "linen", "webs", "boards"],
      ...[
        "stormHit",
        "junk",
        "reopensOn",
        "luggage",
        "trays",
        "leaks",
        "buckets",
      ],
    ].includes(field)
    if (!isNoneYet) expect(read({ ...state, [field]: {} })).toBeNull()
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
        x: innWorld.rooms["room-4-bathroom"].x - 2 * CONFIG.unitsPerTile,
        y: inRoom("hallway", { x: 0, y: 12 * CONFIG.unitsPerTile }).y,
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
        said: { choice: "weHaveRoom", since: state.step },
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
        fixtures: { ...state.fixtures, "bed-none": { done: true, work: 0 } },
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
    ["a room that is wrong in no known way", withGuest({ wrong: "mouse" })],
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
    [
      "a payment of less than its stars make of the price",
      withPaid({ amount: payment.amount - 1 }),
    ],
    [
      "a payment of the full price from who was unhappy",
      withPaid({ stars: CONFIG.stars.least }),
    ],
    ["a payment without the full price", withPaid({ fullPrice: undefined })],
    ["a sum paid before that is no money", { takenBefore: -1 }],
    ["a payment with no stars", withPaid({ stars: 0 })],
    ["a payment for a reason nobody has", withPaid({ reasons: ["smell"] })],
    [
      "a payment for one reason twice",
      withPaid({ reasons: ["mouse", "mouse"] }),
    ],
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
      { reads: longestCeremony(CONFIG) + CONFIG.bedtime.falls.liesSteps + 1 },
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
      "bathrobes of who never found their room made up",
      withThem({ bathrobes: true }),
    ],
    ["cookies of who was there before the game", withThem({ cookies: true })],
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

  it("has other hours from days in their order, after her first and until tomorrow", () => {
    const { firstDay } = CONFIG.maid
    const today = firstDay + 3
    const evening = at(now, today * DAY + 21 * HOUR)
    const extrasWith = (id: string, days: unknown) => ({
      ...{ fullDays: [], coffeeBreaks: [], [id]: days },
    })
    const having = (days: unknown) => {
      const [hours, coffee] = ["fullDays", "coffeeBreaks"].map((id) =>
        read(copy({ ...evening, extras: extrasWith(id, days) })),
      )
      // Whatever it is that she is paid more for
      expect(hours === null).toBe(coffee === null)
      return hours
    }
    for (const right of [[], [today + 1], [firstDay + 1, today, today + 1]])
      expect(having(right)?.extras).toEqual(extrasWith("fullDays", right))
    for (const wrong of [
      ...[[today + 2], [firstDay], [today, today], [today + 1, today]],
      ...[["soon"], [today - 0.5], today, {}, null],
    ])
      expect(having(wrong)).toBeNull()
    expect(having(undefined)).toBeNull()
  })

  it("has something to say of other hours only once she has them", () => {
    const telling = (
      fullDays: readonly number[],
      tells: unknown = ["fullDays"],
    ) =>
      read(
        copy({
          ...{ ...at(now, 3 * DAY), extras: { fullDays, coffeeBreaks: [2] } },
          maid: { random: 1, day: 2, tells },
        }),
      )
    expect(telling([2])).not.toBeNull()
    expect(telling([])).toBeNull()
    expect(telling([3])).toBeNull()
    expect(telling([2], ["wings"])).toBeNull()
    expect(telling([2], ["fullDays", "coffeeBreaks"])).not.toBeNull()
    expect(telling([2], ["fullDays", "fullDays"])).toBeNull()
    expect(telling([2], [])).toBeNull()
  })

  it("has had a coffee, or found none, only on a day for which it is agreed on", () => {
    const today = 2
    const noon = today * DAY + 12 * HOUR
    const { lasts, looksAgain } = CONFIG.maid.extras.coffeeBreaks
    const having = (coffee: unknown, coffeeBreaks = [today]) =>
      read(
        copy({
          ...{ ...at(now, noon), extras: { fullDays: [], coffeeBreaks } },
          maid: {
            ...{ random: 1, day: today, here: { place, coffee } },
            shift: { from: noon - HOUR, until: noon + HOUR },
          },
        }),
      )
    for (const right of [
      ...[undefined, { had: true, until: noon + lasts }],
      ...[{ had: true, until: noon - HOUR }],
      { had: false, until: noon + looksAgain },
    ])
      expect(having(right)).not.toBeNull()
    for (const wrong of [
      ...[{ had: true }, { until: noon }, { had: 1, until: noon }, "strong"],
      ...[{ had: true, until: noon + lasts + 1 }],
      { had: false, until: noon + looksAgain + 1 },
    ])
      expect(having(wrong)).toBeNull()
    expect(having({ had: true, until: noon }, [])).toBeNull()
    expect(having({ had: true, until: noon }, [today + 1])).toBeNull()
  })

  it("has things in hand only while she is there", () => {
    const [id] = Object.keys(now.litter)
    const litter = { ...now.litter, [id]: { kind: "carried", by: SALLY } }
    expect(read({ ...now, litter, maid })).not.toBeNull()
    const away = { ...maid, here: undefined }
    expect(read({ ...now, litter, maid: away })).toBeNull()
  })
})
