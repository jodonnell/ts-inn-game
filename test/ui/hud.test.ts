import { truckOn } from "@/src/sim/garbage"
import { describe, expect, it } from "vitest"
import { spotInBed } from "@/src/sim/beds"
import { SERVED, startOf } from "../ending"
import { asSeen } from "@/src/sim/uproar"
import { frontDoorOf, visitorAt } from "@/src/sim/visitor"
import { bucketIdsOf, standingAt } from "@/src/sim/buckets"
import { stepsIn } from "@/src/sim/clock"
import { leakSpots } from "@/src/sim/leaks"
import { bigBagIdOf } from "@/src/sim/litter"
import { spotOf } from "@/src/sim/upgradeSpots"
import { bedIdOf } from "@/src/sim/betterBeds"
import { amountFor } from "@/src/sim/money"
import { CALLER } from "@/src/sim/booked"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"
import {
  DIALOGUE,
  MASTER_BEDROOM,
  type ChoiceId,
  type LineId,
} from "@/src/sim/dialogue"
import { LYLE } from "@/src/sim/hiring"
import { CARD } from "@/src/sim/stories/card"
import { CASE } from "@/src/sim/stories/suitcase"
import { endingStartOf, type EndingPart, VISITOR } from "@/src/sim/ending"
import { NO_INPUT } from "@/src/sim/input"
import { SALLY } from "@/src/sim/housework"
import { sceneTexts } from "@/src/sim/scene"
import { dropNumbers } from "@/src/sim/numbers"
import type { GameState, Guest, Linen, Loose } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt, type Place, type Rect } from "@/src/sim/world"
import { createHud, hudOf } from "@/src/ui/hud"
import { createPictures } from "@/src/ui/pictures"
import { deepFreeze } from "../sim/frozen"
import { leavingOf, sighOf } from "@/src/sim/morningAfter"
import { bookedInn } from "../bookedInn"
import { at, DAY, fridayNight } from "../sim/saturday"
import { askedAt } from "../sim/heard"
import {
  BEHIND_DESK,
  BY_DOOR,
  BY_GUEST,
  BY_HOOK_3,
  BY_HOOK_1,
  BY_BED,
  BY_MANAGER_DOOR,
  anyGuestOf,
  gameWith as gameOf,
  IN_HALLWAY,
  IN_LOBBY,
  IN_ROOM_1,
  MUD,
  pictureOf,
} from "./inn"
import { inFrontOf, inRoom } from "../places"
import { aTowel, towelsOf } from "../sim/towelsOf"
import { lineSteps } from "@/src/sim/speech"
import { afternoon, lyingAt, withPlayerAt } from "../sim/withLuggage"

/** Ann in the lobby, where nothing else is, and somebody's luggage there or in hand. */
const lounging = (luggage: GameState["luggage"]) =>
  withPlayerAt(afternoon(luggage), IN_LOBBY)

/** As in the game, but with a guest at the desk who isn't the first. */
const gameWith: typeof gameOf = (players, change = {}) => {
  const game = gameOf(players)
  return { ...game, guests: [anyGuestOf(game)], ...change }
}

const hudFor = (
  current: GameState,
  playerId = "ann",
  previous: GameState = current,
  config = CONFIG,
) => {
  const frame = deepFreeze({ previous, current, alpha: 0.5 })
  return hudOf(innWorld, frame, playerId, config)
}

const annHas = { kind: "player", id: "ann" } as const
/** Every key on the rack, as in a new game */
const ON_RACK = gameWith({}).keys
const [guest] = gameWith({}).guests
const [MANAGERS_FLOOR] = innWorld.rooms["manager-room"].floors

it("has the bang at the front door as the wind throws it open, for who sees it", () => {
  const state = gameWith({ ann: { place: BY_GUEST } }, { step: 1000 })
  const blown = (blows: number, again?: number) =>
    hudFor({ ...state, wind: { blows, ...(again && { again }) } })?.banged
  const { x, y } = frontDoorOf(innWorld)!
  expect(blown(1000)).toMatchObject({ x, y })
  expect(blown(500, 995)).toMatchObject({ x, y })
  expect(blown(1001)).toBeNull()
  expect(blown(900)).toBeNull()
  const away = gameWith({ ann: { place: IN_ROOM_1 } }, { step: 1000 })
  expect(hudFor({ ...away, wind: { blows: 1000 } })?.banged).toBeNull()
})

it("has the word for a bark over the dog, for who sees him, as he does", () => {
  const { at, every } = CONFIG.dog.barks
  const dog = {
    ...{ place: BY_GUEST, owner: guest.id, random: 1, sinceMud: 0 },
    does: "homes" as const,
    barks: { door: "lobby/street", since: 0 },
  }
  const heardAt = (step: number, place = BY_GUEST) =>
    hudFor(gameWith({ ann: { place } }, { step, dog }))?.woofs
  expect(heardAt(at[0])).toEqual(BY_GUEST)
  expect(heardAt(at[1])).toEqual(BY_GUEST)
  expect(heardAt(every - 1)).toBeNull()
  expect(heardAt(at[0], IN_ROOM_1)).toBeNull()
})

it("marks the dog that E would call along, but not one who follows already", () => {
  const dog = {
    ...{ place: BY_GUEST, owner: guest.id, random: 1, sinceMud: 0 },
    does: "homes" as const,
  }
  const { hallwayEntrance: place } = innWorld.guestRooms["room-1"]
  const by = { x: place.x, y: place.y + 1.2 * CONFIG.unitsPerTile }
  const start = gameWith({ ann: { place: by } }, { guests: [guest] })
  const marksWith = (change: object) =>
    hudFor({ ...start, dog: { ...dog, place: by, ...change } })?.marks
  expect(marksWith({})).toContainEqual({ kind: "dog", id: "dog", at: by })
  const led = marksWith({ does: "led", leader: "ann" })!
  expect(led.some(({ kind }) => kind === "dog")).toBe(false)
})

it("has the word for a bite by whom the goose has just bitten, in view", () => {
  const bitten = { left: CONFIG.goose.yelpSteps, moveX: 0, moveY: 0 } as const
  const guests = [
    { ...guest, gooseBit: "first" as const, bitten: { steps: 0 } },
  ]
  const state = gameWith({ ann: { place: BY_GUEST, bitten } }, { guests })
  expect(hudFor(state)?.chomped).toEqual([
    annHas,
    { kind: "guest", id: guest.id },
  ])
  // An egg doesn't bite.
  const by = { ...bitten, by: "egg" } as const
  const slips = gameWith({ ann: { place: BY_GUEST, bitten: by } }, {})
  expect(hudFor(slips)?.chomped).toEqual([])
  // It is there only for a moment, and not through walls.
  const later = gameWith(
    { ann: { place: BY_GUEST, bitten: { ...bitten, left: 1 } } },
    { guests: [{ ...guests[0], bitten: { steps: 100 } }] },
  )
  expect(hudFor(later)?.chomped).toEqual([])
  const away = gameWith({ ann: { place: IN_ROOM_1 } }, { guests })
  expect(hudFor(away)?.chomped).toEqual([])
})

it("shows a shout that is heard all over the inn at the door on the way to it", () => {
  const upstairs: Guest = {
    ...{ ...guest, room: "room-3", plan: "stay", doing: "reading" },
    place: innWorld.guestRooms["room-3"].guestDestination,
    says: { line: "toiletRunsOver", since: 0 },
  }
  const state = gameWith({ ann: { place: IN_LOBBY } }, { guests: [upstairs] })
  const { doors } = innWorld.rooms.lobby
  const { x, y } = doors.find(({ to }) => to.room === "hallway")!
  expect(hudFor(state)?.saying).toMatchObject([
    { line: "toiletRunsOver", door: { x, y } },
  ])
})

describe("the hints", () => {
  it("are for what the player themself can do", () => {
    const state = gameWith({
      ann: { place: BY_GUEST },
      bob: { place: BY_DOOR },
      cat: { place: IN_HALLWAY },
      dan: { place: BY_BED },
      eve: { place: inRoom("room-3", { x: 28800, y: 42400 }) },
    })
    const hintsFor = (id: string) => {
      const { tap, hold } = hudFor(state, id)!
      return [tap, hold]
    }
    expect(hintsFor("ann")).toEqual([{ kind: "talk" }, null])
    expect(hintsFor("bob")).toEqual([{ kind: "openDoor" }, null])
    expect(hintsFor("cat")).toEqual([null, null])
    expect(hintsFor("dan")).toEqual([null, "bed"])
    expect(hintsFor("eve")).toEqual([{ kind: "openDoor" }, null])
  })

  it("are to make coffee at the machine, and to pour one once it is made", () => {
    const machine = innWorld.rooms.lobby.fixtures.find(
      ({ type }) => type === "coffee",
    )!
    const { id, x, y, width, height } = machine
    const place = {
      x: x + width / 2 - 1,
      y: y + height + CONFIG.playerHalfSize + 1,
    }
    const empty = gameWith({ ann: { place } })
    expect(hudFor(empty)).toMatchObject({
      ...{ tap: null, hold: "coffee" },
      marks: [{ kind: "coffee", id, area: { x, y, width, height } }],
    })
    const fixtures = { ...empty.fixtures, [id]: { done: true, work: 0 } }
    expect(hudFor({ ...empty, fixtures })).toMatchObject({
      ...{ tap: { kind: "pourCoffee" }, hold: null },
      marks: [{ kind: "coffee", id, area: { x, y, width, height } }],
    })
  })

  it("are none during the opening scene, when interact does nothing", () => {
    const players = { ann: { place: BY_GUEST }, dan: { place: BY_BED } }
    const state = gameWith(players, { playFrom: null })
    for (const id of ["ann", "dan"]) {
      expect(hudFor(state, id)).toMatchObject({ tap: null, hold: null })
    }
  })

  it("say whether a door opens or closes, from both sides of it", () => {
    const tapAt = (place: Place, open = false) => {
      const game = gameWith({ ann: { place } })
      const doors = Object.fromEntries(
        Object.keys(game.doors).map((id) => [id, open]),
      )
      return hudFor({ ...game, doors })?.tap
    }
    const { lobby, hallway, "manager-room": managers } = innWorld.rooms
    for (const place of [
      BY_MANAGER_DOOR,
      managers.markers.entrance,
      lobby.markers["hallway-door"],
      hallway.markers["lobby-door"],
    ]) {
      expect(tapAt(place)).toEqual({ kind: "openDoor" })
      expect(tapAt(place, true)).toEqual({ kind: "closeDoor" })
    }
    // Out of the manager's door, the guest at the desk comes first.
    const out = lobby.markers["manager-room-door"]
    const game = gameWith({ ann: { place: out } })
    expect(hudFor({ ...game, guests: [] })?.tap).toBeNull()
  })

  it("are to close an open door wherever that can be done, over the door", () => {
    const { doors } = innWorld.rooms.hallway
    const door = doors.find(({ to }) => to.room === "room-3")!
    const place = inFrontOf(door, CONFIG.closeReach)
    const game = gameWith({ ann: { place } })
    expect(hudFor(game)).toMatchObject({ tap: null, marks: [] })
    const open = { ...game, doors: { ...game.doors, [door.id]: true } }
    expect(hudFor(open)).toMatchObject({
      tap: { kind: "closeDoor" },
      marks: [{ kind: "door", id: door.id }],
    })
  })

  it("are for the guest too, from across the desk", () => {
    const ann = { place: BEHIND_DESK }
    expect(hudFor(gameWith({ ann }))?.tap).toEqual({ kind: "talk" })
    const keys = { ...ON_RACK, "room-1": annHas }
    expect(hudFor(gameWith({ ann }, { keys }))?.tap).toEqual({
      ...{ kind: "giveKey", room: "1", isMaster: true },
    })
    expect(hudFor(gameWith({ ann }, { guests: [] }))?.tap).toBeNull()
  })

  it("name the hook of a key that hangs on a wrong one, and where it sends them", () => {
    const keys = { ...ON_RACK, "room-1": { kind: "guest", id: "bo" } } as const
    const wrongHook = { key: "room-3", hook: "room-1" }
    const there: Guest = {
      ...{ ...guest, id: "bo", plan: "stay", room: "room-1" },
      doing: "sleeping",
    }
    const tapWith = (change: Partial<GameState>, place = BY_HOOK_1) => {
      const all = { keys, wrongHook, guests: [there, guest], ...change }
      return hudFor(gameWith({ ann: { place } }, all))
    }
    const room = { room: "1", isMaster: true }
    const hand = { keys: { ...keys, "room-3": annHas } }
    expect(tapWith({})?.tap).toEqual({ kind: "takeFromHook", ...room })
    expect(tapWith({})?.marks).toMatchObject([{ kind: "hook", id: "room-1" }])
    expect(tapWith(hand)?.tap).toEqual({ kind: "hangOnHook", ...room })
    expect(tapWith(hand, BY_HOOK_3)?.tap).toEqual({
      ...{ kind: "returnKey", room: "3", isMaster: false },
    })
    expect(tapWith(hand, BY_GUEST)?.tap).toEqual({
      ...{ kind: "sendWithKey", ...room },
    })
  })

  it("name the key to take, put back or give", () => {
    const tapWith = (change: Partial<GameState>, place = BY_HOOK_1) =>
      hudFor(gameWith({ ann: { place } }, change))?.tap
    const keys = { ...ON_RACK, "room-1": annHas }
    expect(tapWith({})).toEqual({ kind: "takeKey", room: "1", isMaster: true })
    expect(tapWith({}, BY_HOOK_3)).toEqual({
      kind: "takeKey",
      room: "3",
      isMaster: false,
    })
    expect(tapWith({ keys })).toEqual({
      kind: "returnKey",
      room: "1",
      isMaster: true,
    })
    expect(tapWith({ keys }, BY_GUEST)).toEqual({
      kind: "giveKey",
      room: "1",
      isMaster: true,
    })
    const stays: Guest = { ...guest, plan: "stay", room: "room-3" }
    expect(tapWith({ keys, guests: [stays] }, BY_GUEST)).toEqual({
      kind: "talk",
    })
  })

  it("name the thing to pick up", () => {
    const tray = innWorld.rooms["room-1"].litter.find(
      ({ kind }) => kind === "tray",
    )!
    const place = { x: tray.x, y: tray.y }
    expect(hudFor(gameWith({ ann: { place } }))?.tap).toEqual({
      ...{ kind: "pickUp", thing: "tray" },
    })
  })

  it("name the thing to put down, or back on the bed", () => {
    const pillow = { "pillow-1": { kind: "carried", by: "ann" } } as const
    const inHand = (place: Place) => {
      const state = gameWith({ ann: { place } })
      return { ...state, litter: { ...state.litter, ...pillow } }
    }
    expect(hudFor(inHand(IN_HALLWAY))?.tap).toEqual({
      ...{ kind: "putDown", thing: "pillow" },
    })
    expect(hudFor(inHand(BY_BED))).toMatchObject({
      tap: { kind: "putBack", thing: "pillow" },
      hold: "bed",
    })
  })

  it("offer to hang the towels back, over their rail, or to put them down", () => {
    const { bathroom } = innWorld.guestRooms["room-1"]
    const rail = innWorld.rooms[bathroom!].rail!
    const below = {
      x: rail.x + rail.width / 2,
      y: rail.y + rail.height + CONFIG.playerHalfSize + 1,
    }
    const inHand = (place: Place) => {
      const state = gameWith({ ann: { place } })
      const towels = { kind: "carried", by: "ann" } as const
      return { ...state, litter: { ...state.litter, "towels-1": towels } }
    }
    const { x, y, width, height } = rail
    expect(hudFor(inHand(below))).toMatchObject({
      tap: { kind: "hangBack" },
      marks: [{ kind: "rail", id: bathroom, area: { x, y, width, height } }],
    })
    expect(hudFor(inHand(IN_HALLWAY))?.tap).toEqual({
      ...{ kind: "putDown", thing: "towels" },
    })
  })

  it("offer to put what a guest forgot in the wardrobe or on the desk", () => {
    const { litter, furniture } = innWorld.rooms["room-1"]
    for (const [thing, into] of [
      ["shoe", "wardrobe"],
      ["book", "writing-desk"],
    ] as const) {
      const { id } = litter.find(({ kind }) => kind === thing)!
      const { x, y, width, height } = furniture.find(
        ({ kind }) => kind === into,
      )!
      const below = y + height + CONFIG.playerHalfSize + 1
      const place = { x: x + width / 2, y: below }
      const state = gameWith({ ann: { place } })
      const held = { [id]: { kind: "carried", by: "ann" } } as const
      expect(
        hudFor({ ...state, litter: { ...state.litter, ...held } }),
      ).toMatchObject({
        tap: { kind: "tidyAway", thing },
        marks: [{ kind: into, id: "room-1", area: { x, y, width, height } }],
      })
    }
  })

  it("name what goes in the bin, and say when it is full", () => {
    const bin = innWorld.rooms["room-1"].bin!
    const besideBin = { x: bin.x - CONFIG.reach / 2, y: bin.y + bin.height / 2 }
    const withTray = (fill: number) => {
      const state = gameWith({ ann: { place: besideBin } })
      const tray = { kind: "carried", by: "ann" } as const
      return {
        ...state,
        litter: { ...state.litter, "tray-1": tray },
        bins: { ...state.bins, "room-1": fill },
      }
    }
    expect(hudFor(withTray(0))?.tap).toEqual({
      ...{ kind: "throwAway", thing: "tray" },
    })
    expect(hudFor(withTray(CONFIG.binHolds))?.tap).toEqual({
      kind: "binFull",
    })
    // Over the bin, either way
    const { x, y, width, height } = bin
    for (const fill of [0, CONFIG.binHolds]) {
      expect(hudFor(withTray(fill))?.marks).toEqual([
        { kind: "bin", id: "room-1", area: { x, y, width, height } },
      ])
    }
  })

  it("say so if several things in a basket go in at once, and what doesn't fit in there", () => {
    const { bin, litter: things, furniture } = innWorld.rooms["room-1"]
    const beside = (area: Rect) => ({
      x: area.x - CONFIG.reach / 2,
      y: area.y + area.height / 2,
    })
    const idsOf = (...kinds: readonly string[]) =>
      things.filter(({ kind }) => kinds.includes(kind)).map(({ id }) => id)
    const withAll = (place: Place, ids: readonly string[], more = {}) => {
      const state = gameWith({ ann: { place, owns: ["basket"] } })
      const held = ids.map((id) => [id, { kind: "carried", by: "ann" }])
      return {
        ...state,
        litter: { ...state.litter, ...Object.fromEntries(held), ...more },
      }
    }
    const trash = idsOf("bottle", "tray", "newspaper", "tin")
    const { holds } = CONFIG.shop.basket
    expect(hudFor(withAll(beside(bin!), trash.slice(0, holds)))?.tap).toEqual({
      ...{ kind: "throwAway", thing: "several" },
    })
    const wardrobe = furniture.find(({ kind }) => kind === "wardrobe")!
    const inFront = {
      x: wardrobe.x + wardrobe.width / 2,
      y: wardrobe.y + wardrobe.height + CONFIG.playerHalfSize + 1,
    }
    const clothes = idsOf("shoe", "sock")
    expect(hudFor(withAll(inFront, clothes))?.tap).toEqual({
      ...{ kind: "tidyAway", thing: "several", into: "wardrobe" },
    })
    const [left] = trash.slice(holds)
    const lying = { kind: "floor", x: IN_ROOM_1.x, y: IN_ROOM_1.y } as const
    const full = withAll(IN_ROOM_1, trash.slice(0, holds), { [left]: lying })
    expect(hudFor(full)?.tap).toEqual({ kind: "basketFull" })
    expect(hudFor(full)?.marks).toMatchObject([{ kind: "litter", id: left }])
    // A bag needs empty hands: the bin is marked.
    const inBin = withAll(beside(bin!), clothes.slice(0, 1))
    const bins = { ...inBin.bins, "room-1": 1 }
    const withBag = hudFor({ ...inBin, bins })
    expect(withBag?.tap).toEqual({ kind: "needsHands" })
    expect(withBag?.marks).toMatchObject([{ kind: "bin", id: "room-1" }])
  })

  it("offer to take the bag out of a bin with anything in it, and name the bag", () => {
    const bin = innWorld.rooms["room-1"].bin!
    const besideBin = { x: bin.x - CONFIG.reach / 2, y: bin.y + bin.height / 2 }
    const state = gameWith({ ann: { place: besideBin } })
    const withFill = { ...state, bins: { ...state.bins, "room-1": 1 } }
    const { x, y, width, height } = bin
    expect(hudFor(withFill)).toMatchObject({
      tap: { kind: "takeOut" },
      marks: [{ kind: "bin", id: "room-1", area: { x, y, width, height } }],
    })
    const empty = { ...state, bins: { ...state.bins, "room-1": 0 } }
    expect(hudFor(empty)?.tap).toBeNull()
    const carried = { kind: "carried", by: "ann" } as const
    const held = { ...state, bags: { "bag-a": carried } }
    expect(hudFor(held)?.tap).toEqual({ kind: "putDown", thing: "bag" })
    const { width: w, height: h } = CONFIG.bagSize
    const lying = {
      kind: "floor",
      x: besideBin.x - w / 2,
      y: besideBin.y - h / 2,
    } as const
    const put = { ...withFill, bags: { "bag-a": lying } } as const
    expect(hudFor(put)).toMatchObject({
      tap: { kind: "pickUp", thing: "bag" },
      marks: [{ kind: "litter", id: "bag-a" }],
    })
  })

  it("offer to put a bucket under a leak, and to mop up what is beside it", () => {
    const spot = leakSpots(innWorld, CONFIG).find(
      ({ room }) => room === "hallway",
    )!
    const place = { x: spot.x, y: spot.y }
    const [bucket] = bucketIdsOf(CONFIG)
    const { width, height, x, y } = CONFIG.mudPatch
    const puddle = {
      ...{ id: `mud-1-${spot.id}`, work: 0, width, height },
      ...{ x: place.x + x, y: place.y + y },
    }
    const state = gameWith(
      { ann: { place } },
      {
        ...{ leaks: { [spot.id]: 0 }, mud: [puddle] },
        buckets: { [bucket]: { kind: "carried", by: "ann", water: 0 } },
      },
    )
    expect(hudFor(state)).toMatchObject({
      ...{ tap: { kind: "setBucket" }, hold: "puddle" },
    })
    const standing = standingAt(place, 0, CONFIG)
    expect(hudFor({ ...state, buckets: { [bucket]: standing } })).toMatchObject(
      {
        tap: { kind: "pickUp", thing: "bucket" },
        marks: [{ kind: "litter", id: bucket }, { kind: "puddle" }],
      },
    )
  })

  it("offer a towel over the shelves of the closet, and then to who wants it or on their bed", () => {
    const shelves = innWorld.rooms["supply-closet"].furniture.find(
      ({ kind }) => kind === "towels",
    )!
    const areaOf = ({ x, y, width, height }: Rect) => ({ x, y, width, height })
    const before = (thing: Rect) => ({
      x: thing.x + thing.width / 2,
      y: thing.y + thing.height + CONFIG.playerHalfSize + 1,
    })
    const place = before(shelves)
    const mark = { kind: "towels", id: "supply-closet", area: areaOf(shelves) }
    expect(hudFor(gameWith({ ann: { place } }))).toMatchObject({
      ...{ tap: { kind: "takeTowel" }, marks: [mark] },
    })
    const held = gameWith({ ann: { place } }, { towels: towelsOf("ann") })
    expect(hudFor(held)).toMatchObject({
      ...{ tap: { kind: "returnTowel" }, marks: [mark] },
    })

    const room = "room-3"
    const bed = innWorld.rooms[room].fixtures.find(
      ({ type }) => type === "bed",
    )!
    const byBed = { place: before(bed) }
    const wants = { what: "towel", since: 0 } as const
    const them: Guest = {
      ...{ ...guest, id: "cal", plan: "stay", room, waited: 0, wants },
      place: spotInBed(bed, 0),
    }
    const with_ = (doing: "reading" | "sleeping") =>
      hudFor(
        gameWith(
          { ann: byBed },
          { guests: [{ ...them, doing }], towels: towelsOf("ann") },
        ),
      )
    expect(with_("reading")).toMatchObject({
      ...{ tap: { kind: "giveTowel" }, marks: [{ kind: "guest", id: "cal" }] },
    })
    expect(with_("sleeping")).toMatchObject({
      tap: { kind: "leaveTowel" },
      marks: [{ kind: "bed", id: bed.id, area: areaOf(bed) }],
    })
  })

  it("offer to swap clean sheets with who wants them, or at their bed", () => {
    const room = "room-3"
    const bed = innWorld.rooms[room].fixtures.find(
      ({ type }) => type === "bed",
    )!
    const { x, y, width, height } = bed
    const place = {
      x: x + width / 2,
      y: y + height + CONFIG.playerHalfSize + 1,
    }
    const them: Guest = {
      ...{ ...guest, id: "cal", plan: "stay", room, waited: 0 },
      ...{ wants: { what: "sheets", since: 0 }, place: spotInBed(bed, 0) },
    }
    const linen = {
      "linen-1": { kind: "carried", by: "ann", is: "clean" },
    } as const
    const with_ = (doing: "reading" | "sleeping") =>
      hudFor(
        gameWith({ ann: { place } }, { guests: [{ ...them, doing }], linen }),
      )
    expect(with_("reading")).toMatchObject({
      ...{ tap: { kind: "giveSheets" }, marks: [{ kind: "guest", id: "cal" }] },
    })
    expect(with_("sleeping")).toMatchObject({
      tap: { kind: "leaveSheets" },
      marks: [{ kind: "bed", id: bed.id, area: { x, y, width, height } }],
    })
  })

  it("offer to put down a towel from the closet, and to pick it up, by its own name", () => {
    const { hallwayEntrance: one } = innWorld.guestRooms["room-3"]
    const { hallwayEntrance: other } = innWorld.guestRooms["room-1"]
    const place = { x: (one.x + other.x) / 2, y: one.y + CONFIG.reach / 2 }
    const held = gameWith({ ann: { place } }, { towels: towelsOf("ann") })
    expect(hudFor(held)?.tap).toEqual({ kind: "putDown", thing: "towel" })
    const lying = { kind: "floor", ...place } as const
    expect(
      hudFor(
        gameWith({ ann: { place } }, { towels: { "towel-1": aTowel(lying) } }),
      ),
    ).toMatchObject({
      tap: { kind: "pickUp", thing: "towel" },
      marks: [{ kind: "litter", id: "towel-1" }],
    })
  })

  it("offer to strip a used bed, to wash and dry its linen, and to make it with clean linen, over each", () => {
    const areaOf = ({ x, y, width, height }: Rect) => ({ x, y, width, height })
    const bed = innWorld.rooms["room-1"].fixtures.find(
      ({ type }) => type === "bed",
    )!
    const before = ({ x, y, width, height }: Rect) => ({
      x: x + width / 2,
      y: y + height + CONFIG.playerHalfSize + 1,
    })
    const pieceOf = (kind: "washer" | "dryer" | "linens") =>
      innWorld.rooms["supply-closet"].furniture.find(
        (piece) => piece.kind === kind,
      )!
    const hudWith = (
      place: Place,
      linen: "used" | "none",
      is?: Linen["is"],
    ) => {
      const state = gameWith({ ann: { place } })
      const each = { done: false, work: 0, linen }
      return hudFor({
        ...{ ...state, fixtures: { ...state.fixtures, [bed.id]: each } },
        linen: is ? { "linen-1": { kind: "carried", by: "ann", is } } : {},
      })
    }
    const overBed = [{ kind: "bed", id: bed.id, area: areaOf(bed) }]
    expect(hudWith(BY_BED, "used")).toMatchObject({
      ...{ tap: { kind: "stripBed" }, hold: null, marks: overBed },
    })
    expect(hudWith(BY_BED, "none", "used")).toMatchObject({
      ...{ tap: { kind: "needsLinen" }, hold: null, marks: overBed },
    })
    for (const [kind, is, tap] of [
      ["washer", "used", "washLinen"],
      ["dryer", "wet", "dryLinen"],
    ] as const) {
      const area = areaOf(pieceOf(kind))
      expect(hudWith(before(area), "none", is)).toMatchObject({
        ...{ tap: { kind: tap }, hold: null },
        marks: [{ kind, id: "supply-closet", area }],
      })
    }
    const linens = areaOf(pieceOf("linens"))
    const mark = { kind: "linens", id: "supply-closet", area: linens }
    expect(hudWith(before(linens), "none")).toMatchObject({
      tap: { kind: "takeLinen" },
      marks: [mark],
    })
    expect(hudWith(before(linens), "none", "clean")).toMatchObject({
      tap: { kind: "shelveLinen" },
      marks: [mark],
    })
    expect(hudWith(BY_BED, "none", "clean")).toMatchObject({
      ...{ tap: null, hold: "bed", marks: overBed },
    })
    expect(hudWith(IN_HALLWAY, "none", "clean")?.tap).toEqual({
      ...{ kind: "putDown", thing: "cleanLinen" },
    })
  })

  it("say which number of a room it is that lies there or is in hand", () => {
    const { hallwayEntrance: place } = innWorld.guestRooms["room-3"]
    const { size } = CONFIG.numbers
    const [x, y] = [place.x - size.width / 2, place.y - size.height / 2]
    const hudWith = (at: GameState["numbers"][string]) =>
      hudFor(gameWith({ ann: { place } }, { numbers: { "number-room-3": at } }))
    expect(hudWith({ kind: "floor", x, y })).toMatchObject({
      tap: { kind: "takeNumber", room: "3" },
      marks: [{ kind: "litter", id: "number-room-3" }],
    })
    const {
      id,
      x: left,
      y: top,
      width,
      height,
    } = innWorld.rooms.hallway.doors.find(({ to }) => to.room === "room-3")!
    const area = { x: left, y: top, width, height }
    expect(hudWith({ kind: "carried", by: "ann" })).toMatchObject({
      tap: { kind: "hangNumber", room: "3" },
      marks: [{ kind: "door", id, area }],
    })
  })

  it("offer to throw a bag in the big bin in the street, over it", () => {
    const bigBin = innWorld.rooms.street.dumpster!
    const below = {
      x: bigBin.x + bigBin.width / 2,
      y: bigBin.y + bigBin.height + CONFIG.playerHalfSize + 1,
    }
    const carried = { kind: "carried", by: "ann" } as const
    const state = gameWith(
      { ann: { place: below }, bob: { place: innWorld.desk } },
      { bags: { "bag-a": carried } },
    )
    expect(hudFor(state)).toMatchObject({
      tap: { kind: "dump" },
      marks: [{ kind: "bin", id: "street", area: bigBin }],
    })
    // Not to whoever carries nothing, there or in another room
    expect(hudFor(state, "bob")?.tap).not.toEqual({ kind: "dump" })
    const empty = { ...state, bags: {} }
    expect(hudFor(empty)?.tap).toBeNull()
  })

  it("offer what the big can in the closet is for, over it, and say when it is full", () => {
    const room = "supply-closet"
    const can = innWorld.rooms[room].can!
    const place = {
      x: can.x - CONFIG.playerHalfSize - 1,
      y: can.y + can.height / 2,
    }
    const at = (count: number, bags: GameState["bags"] = {}) =>
      hudFor(gameWith({ ann: { place } }, { cans: { [room]: count }, bags }))
    const carried = { kind: "carried", by: "ann" } as const
    const bag = { "bag-a": carried }
    const marks = [{ kind: "can", id: room, area: can }]
    expect(at(1, bag)).toMatchObject({ tap: { kind: "putInCan" }, marks })
    const full = at(CONFIG.canHolds, bag)
    expect(full).toMatchObject({ tap: { kind: "canFull" }, marks })
    expect(at(1)).toMatchObject({ tap: { kind: "emptyCan" }, marks })
    expect(at(0)).toMatchObject({ tap: null, marks: [] })
    expect(at(1, { [bigBagIdOf(room, 0)]: carried })).toMatchObject({
      ...{ tap: { kind: "putDown", thing: "bigBag" }, marks: [] },
    })
  })

  it("offer luggage to carry, where it stands", () => {
    const id = "suitcase-1-guest-1"
    const { luggage } = lounging({ [id]: lyingAt(id, IN_LOBBY) })
    const state = lounging(luggage)
    const [, { kind: _, ...corner }] = Object.entries(luggage)[0] as [
      string,
      Extract<Loose, { kind: "floor" }>,
    ]
    void _
    const area = { ...corner, ...CONFIG.luggage.sizes.suitcase }
    expect(hudFor(state)).toMatchObject({
      tap: { kind: "pickUp", thing: "suitcase" },
      marks: [{ kind: "litter", id, area: expect.objectContaining(area) }],
    })
    const carried = { [id]: { kind: "carried", by: "ann" } } as const
    expect(hudFor(lounging(carried))).toMatchObject({
      tap: { kind: "putDown", thing: "suitcase" },
    })
  })

  it("tell of who asks for their luggage to be brought down, until it is", () => {
    const told = (change: Partial<Guest>) => {
      const state = lounging({})
      const guests = state.guests.map((each) => ({ ...each, ...change }))
      return hudFor({ ...state, guests })?.luggageDown
    }
    expect(told({})).toEqual([])
    expect(told({ asksDown: 1 })).toEqual(["3"])
    expect(told({ asksDown: 1, luggageDown: "brought" })).toEqual([])
    expect(told({ asksDown: 1, plan: "bringKey" })).toEqual([])
  })

  it("offer a key only to the player who carries it", () => {
    const state = (carrier: string) =>
      gameWith(
        { ann: { place: BY_GUEST }, bob: { place: BY_GUEST } },
        {
          keys: {
            ...ON_RACK,
            "room-1": { kind: "player", id: carrier },
          },
        },
      )
    const give = { kind: "giveKey", room: "1", isMaster: true }
    const talk = { kind: "talk" }
    for (const [carrier, ann, bob] of [
      ["ann", give, talk],
      ["bob", talk, give],
    ] as const) {
      expect(hudFor(state(carrier), "ann")?.tap).toEqual(ann)
      expect(hudFor(state(carrier), "bob")?.tap).toEqual(bob)
    }
  })

  it("show a tap and a hold together, until holding works", () => {
    const hudWith = (workIn?: number) =>
      hudFor(
        gameWith(
          { ann: { place: BY_DOOR, ...(workIn !== undefined && { workIn }) } },
          { mud: [MUD] },
        ),
      )
    const both = { tap: { kind: "openDoor" }, hold: "mud" }
    expect(hudWith()).toMatchObject(both)
    expect(hudWith(2)).toMatchObject(both)
    expect(hudWith(0)).toMatchObject({ tap: null, hold: null })
  })

  it("show what a tap does next while E is still down after a job", () => {
    const state = gameWith({ ann: { place: BY_DOOR, workIn: 0 } })
    expect(hudFor(state)?.tap).toEqual({ kind: "openDoor" })
  })
})

describe("the marks over what E would act on", () => {
  const marksOf = (state: GameState, id = "ann") => hudFor(state, id)?.marks
  const roomOf = (place: Place) => roomAt(innWorld, place)

  it("are over the guest, the door, the hook, the thing or the job", () => {
    const tray = innWorld.rooms["room-1"].litter.find(
      ({ kind }) => kind === "tray",
    )!
    const state = gameWith({
      ann: { place: BY_GUEST },
      bob: { place: BY_DOOR },
      cat: { place: IN_HALLWAY },
      dan: { place: BY_BED },
      eve: { place: BY_HOOK_1 },
      fay: { place: { x: tray.x, y: tray.y } },
    })
    expect(marksOf(state, "ann")).toEqual([{ kind: "guest", id: guest.id }])
    const [door] = innWorld.rooms[roomOf(BY_DOOR)].doors
    expect(marksOf(state, "bob")).toEqual([
      { kind: "door", id: door.id, area: door },
    ])
    expect(marksOf(state, "cat")).toEqual([])
    const [bed] = innWorld.rooms["room-1"].fixtures
    expect(marksOf(state, "dan")).toMatchObject([
      { kind: "bed", id: bed.id, area: { x: bed.x, y: bed.y } },
    ])
    const { keySlot } = innWorld.guestRooms["room-1"]
    expect(marksOf(state, "eve")).toEqual([
      { kind: "hook", id: "room-1", area: keySlot },
    ])
    // The tray is by the bed too.
    expect(marksOf(state, "fay")?.[0]).toEqual({
      ...{ kind: "litter", id: tray.id, area: tray },
    })
  })

  it("are over the bed for the pillow in hand, and none to put it down", () => {
    const state = gameWith({
      ann: { place: BY_BED },
      bob: { place: IN_HALLWAY },
    })
    const litter = {
      ...state.litter,
      "pillow-1": { kind: "carried", by: "ann" },
    } as const
    const both = { ...state, litter }
    const [bed] = innWorld.rooms["room-1"].fixtures
    const onBed = { id: bed.id, area: { x: bed.x, y: bed.y } }
    // Once, for both the tap and the hold
    expect(marksOf(both, "ann")).toMatchObject([{ kind: "bed", ...onBed }])
    expect(
      marksOf(
        {
          ...both,
          litter: { ...litter, "pillow-1": { kind: "carried", by: "bob" } },
        },
        "bob",
      ),
    ).toEqual([])
  })

  it("are over both a tap and a hold, and gone while working", () => {
    const hudWith = (workIn?: number) =>
      marksOf(
        gameWith(
          { ann: { place: BY_DOOR, ...(workIn !== undefined && { workIn }) } },
          { mud: [MUD] },
        ),
      )
    expect(hudWith()?.map(({ kind }) => kind)).toEqual(["door", "mud"])
    expect(hudWith(0)).toEqual([])
  })

  it("are none during the opening scene", () => {
    const state = gameWith({ ann: { place: BY_GUEST } }, { playFrom: null })
    expect(marksOf(state)).toEqual([])
  })
})

describe("jobs under way", () => {
  const working = (work: number, mud = 0): GameState =>
    gameWith(
      {
        ann: { place: IN_ROOM_1 },
        bob: { place: BY_BED, workIn: 0 },
        cat: { place: IN_HALLWAY },
      },
      {
        fixtures: {
          "bed-3": { done: true, work: 0 },
          "bed-1": { done: false, work },
        },
        mud: [{ ...MUD, work: mud }],
      },
    )

  it("are seen by everyone in the room, and nobody else", () => {
    const [before, now] = [working(20), working(21)]
    const [bed] = innWorld.rooms["room-1"].fixtures
    const jobs = [{ ...bed, isWorkedOn: true }]
    expect(hudFor(now, "ann", before)?.jobs).toEqual(jobs)
    expect(hudFor(now, "bob", before)?.jobs).toEqual(jobs)
    expect(hudFor(now, "cat", before)?.jobs).toEqual([])
  })

  it("show on as nobody works on them, until nothing is left", () => {
    const jobsAt = (before: number, now: number) =>
      hudFor(working(0, now), "cat", working(0, before))?.jobs
    const { work: _, ...area } = MUD
    void _
    const workSteps = CONFIG.mudWorkSteps
    const mud = { ...area, type: "mud", workSteps }
    expect(jobsAt(9, 8)).toEqual([{ ...mud, isWorkedOn: false }])
    expect(jobsAt(1, 0)).toEqual([])
  })
})

describe("a conversation", () => {
  const talk = { guest: "gus", line: "needsRoom", since: 0 } as const
  // The guest has just asked.
  const state = gameWith(
    {
      ann: { place: BY_GUEST, talk },
      bob: { place: BY_GUEST },
      cat: { place: IN_ROOM_1 },
    },
    { step: askedAt("needsRoom", 0) },
  )
  const back = { plan: "complain", room: "room-1", wrong: "floor" } as const
  const complaining = gameWith(
    { ann: { place: BY_GUEST, talk: { ...talk, line: "complaint" } } },
    {
      step: askedAt("complaint", 0),
      guests: [{ ...guest, ...back }],
    },
  )

  it("is heard only by the player in it, who gets no hints", () => {
    expect(hudFor(state)).toMatchObject({
      ...{ told: { line: "needsRoom" }, tap: null, hold: null, talking: [] },
    })
  })

  it("has the answers that are there now", () => {
    expect(hudFor(state)?.told?.choices).toHaveLength(4)
    // Nothing is said of a room instead of another before they have one.
    expect(hudFor(state)?.told?.other).toBeNull()
    expect(hudFor(complaining)?.told).toMatchObject({
      ...{ line: "complaint", choices: ["getItReady", "offerOther"] },
    })
    // Somebody stays in every other room.
    const others = Object.keys(innWorld.guestRooms).filter(
      (room) => room !== back.room,
    )
    const pats = others.map((room): Guest => ({
      ...guest,
      id: `pat-${room}`,
      plan: "stay",
      room,
    }))
    const guests = [...complaining.guests, ...pats]
    expect(hudFor({ ...complaining, guests })?.told).toMatchObject({
      choices: ["getItReady"],
      other: null,
    })
  })

  it("says what its guest complains of, and what another room would be", () => {
    expect(hudFor(complaining)?.told).toMatchObject({
      about: { wrong: "floor" },
      other: { room: "2" },
    })
  })

  it("says what all the nights of its guest cost", () => {
    const billOf = (change: Partial<Guest>) =>
      hudFor({ ...state, guests: [{ ...guest, ...change }] })?.told?.about.bill
    expect(billOf({})).toBe(0)
    const nights = { cameOn: -1, checksOut: 1 }
    const prices = CONFIG.roomPrices
    expect(billOf({ ...nights, room: "room-1" })).toBe(2 * prices["room-1"])
    expect(billOf({ ...nights, room: "room-3" })).toBe(2 * prices["room-3"])
    // It is what they are about to pay, which goes by their stars.
    const unhappy = { ...nights, room: "room-3", woken: 1 }
    expect(billOf(unhappy)).toBeLessThan(2 * prices["room-3"])
  })

  it("is seen by others in the room, and nobody else", () => {
    expect(hudFor(state, "bob")).toMatchObject({
      told: null,
      talking: [{ kind: "player", id: "ann" }],
    })
    expect(hudFor(state, "cat")).toMatchObject({ told: null, talking: [] })
  })

  it("has what the guest says heard by all in the room, from when it began", () => {
    const said = {
      by: { kind: "guest", id: "gus" },
      line: "needsRoom",
      since: talk.since,
      about: { bill: 0, wrong: null, room: "" },
    }
    expect(hudFor(state)?.saying).toEqual([said])
    expect(hudFor(state, "bob")?.saying).toEqual([said])
    expect(hudFor(state, "cat")?.saying).toEqual([])
    const { ready, complained } = CONFIG.stars
    const price = CONFIG.roomPrices["room-1"]
    const bill = amountFor(price, ready + complained, CONFIG)
    expect(hudFor(complaining)?.saying).toMatchObject([
      { line: "complaint", about: { bill, wrong: "floor", room: "1" } },
    ])
  })

  it("has what a guest calls out heard with nobody talking to them, until it is said", () => {
    const calling = gameWith(
      { ann: { place: IN_LOBBY }, dan: { place: IN_HALLWAY } },
      { guests: [{ ...guest, says: { line: "callsOut", since: 5 } }], step: 5 },
    )
    const by = { kind: "guest", id: guest.id }
    expect(hudFor(calling)?.saying).toMatchObject([
      { by, line: "callsOut", since: 5 },
    ])
    expect(hudFor(calling, "dan")?.saying).toEqual([])
    const later = { ...calling, step: 5 + CONFIG.callEvery - 1 }
    expect(hudFor(later)?.saying).toEqual([])
  })

  it("has what a guest says of another room name that one", () => {
    const says = { line: "promisedCoffee", since: 5, room: "room-3" } as const
    const telling = gameWith(
      { ann: { place: IN_LOBBY } },
      { guests: [{ ...guest, says }], step: 5 },
    )
    const by = { kind: "guest", id: guest.id }
    expect(hudFor(telling)?.saying).toMatchObject([
      { by, line: "promisedCoffee", since: 5, about: { room: "3" } },
    ])
  })

  it("has a shout heard through a shut door too, from the door", () => {
    const room = "room-3"
    const { hallwayEntrance, guestDestination } = innWorld.guestRooms[room]
    const door = innWorld.rooms.hallway.doors.find(
      ({ to }) => to.room === room,
    )!
    const far = {
      ...hallwayEntrance,
      x: innWorld.guestRooms["room-1"].hallwayEntrance.x,
    }
    const saying = (line: "getOut" | "callsOut", isOpen = false) => {
      const settled = { plan: "stay", room, place: guestDestination } as const
      const state = gameWith(
        {
          ann: { place: hallwayEntrance },
          bob: { place: IN_LOBBY },
          cat: { place: far },
        },
        {
          guests: [
            { ...guest, ...settled, waited: 0, says: { line, since: 5 } },
          ],
          step: 5,
        },
      )
      return { ...state, doors: { ...state.doors, [door.id]: isOpen } }
    }
    const { x, y, width, height } = door
    expect(hudFor(saying("getOut"))?.saying).toMatchObject([
      { line: "getOut", door: { x, y, width, height } },
    ])
    // Not from any other room, too far along the hallway, or if it isn't shouted
    for (const id of ["bob", "cat"])
      expect(hudFor(saying("getOut"), id)?.saying).toEqual([])
    expect(hudFor(saying("callsOut"))?.saying).toEqual([])
    // Once it is open, it comes from them.
    const [said] = hudFor(saying("getOut", true))!.saying
    expect(said).not.toHaveProperty("door")
  })

  it("has what the guest says heard too in a room an open door joins to theirs", () => {
    const lobbyDoor = innWorld.rooms.lobby.doors.find(
      ({ to }) => to.room === "hallway",
    )!.id
    const shut = gameWith({
      ann: { place: BY_GUEST, talk },
      dan: { place: IN_HALLWAY },
    })
    const open = { ...shut, doors: { ...shut.doors, [lobbyDoor]: true } }
    expect(hudFor(shut, "dan")?.saying).toEqual([])
    expect(hudFor(open, "dan")?.saying).toMatchObject([{ line: "needsRoom" }])
    expect(hudFor(open)?.saying).toMatchObject([{ line: "needsRoom" }])
  })
})

describe("what the parrot repeats", () => {
  const says = { line: "machineIsEmpty", since: 5 } as const
  const hudWith = (step: number) => {
    const state = gameWith(
      { ann: { place: BY_GUEST }, cat: { place: IN_ROOM_1 } },
      { guests: [], innOwns: ["parrot"], parrot: { says }, step },
    )
    return ["ann", "cat"].map((id) => hudFor(state, id)?.saying)
  }

  it("is heard in the lobby where it sits, until it is said", () => {
    const { area } = spotOf(innWorld, "parrot")!
    const [here, elsewhere] = hudWith(says.since)
    expect(here).toMatchObject([
      { by: { kind: "parrot" }, ...says, at: middleOf(area) },
    ])
    expect(elsewhere).toEqual([])
    const [later] = hudWith(says.since + lineSteps(says.line, CONFIG))
    expect(later).toEqual([])
  })
})

describe("an answer that a player gives", () => {
  const since = 5
  /** The guest's reply, which begins once the answer has been said. */
  const talk = {
    guest: guest.id,
    line: "willWait",
    since: since + CONFIG.replySteps,
  } as const
  const said = { choice: "offerRoom5", since } as const
  const state = gameWith(
    {
      ann: { place: BY_GUEST, talk, said },
      bob: { place: BY_GUEST },
      cat: { place: IN_ROOM_1 },
    },
    { step: since + 1 },
  )
  const answer = {
    by: { kind: "player", id: "ann" },
    choice: "offerRoom5",
    since,
    other: null,
  }

  it("is over their head for all in the room, themselves too, from when it was given", () => {
    expect(hudFor(state)?.saying).toContainEqual(answer)
    expect(hudFor(state, "bob")?.saying).toContainEqual(answer)
    expect(hudFor(state, "cat")?.saying).toEqual([])
  })

  it("has the guest's reply said only from when it begins", () => {
    const guestSays = expect.objectContaining({ line: "willWait" })
    expect(hudFor(state)?.saying).not.toContainEqual(guestSays)
    const replying = { ...state, step: talk.since }
    expect(hudFor(replying)?.saying).toContainEqual(guestSays)
    expect(hudFor(replying)?.saying).toContainEqual(answer)
  })

  it("is heard in a room an open door joins to theirs, after the talk too", () => {
    const lobbyDoor = innWorld.rooms.lobby.doors.find(
      ({ to }) => to.room === "hallway",
    )!.id
    const shut = gameWith(
      { ann: { place: BY_GUEST, said }, dan: { place: IN_HALLWAY } },
      { step: since + 1 },
    )
    const open = { ...shut, doors: { ...shut.doors, [lobbyDoor]: true } }
    expect(hudFor(shut, "dan")?.saying).toEqual([])
    expect(hudFor(open, "dan")?.saying).toEqual([answer])
    expect(hudFor(open)?.saying).toEqual([answer])
  })

  it("names the room it offers instead", () => {
    const back = { plan: "complain", room: "room-1", wrong: "floor" } as const
    const offered = gameWith(
      {
        ann: {
          place: BY_GUEST,
          talk,
          said: { choice: "offerOther", since, room: "room-2" },
        },
      },
      {
        guests: [{ ...guest, ...back }],
        step: since + 1,
      },
    )
    expect(hudFor(offered)?.saying).toContainEqual({
      ...answer,
      choice: "offerOther",
      other: { room: "2", price: CONFIG.roomPrices["room-2"] },
    })
  })

  it("names the free room it offers who asks for one, with its price", () => {
    const pat: Guest = { ...guest, id: "pat", plan: "stay", room: "room-5" }
    const guests = [guest, pat]
    const asked = { ...talk, line: "needsRoom" } as const
    const asks = gameWith(
      { ann: { place: BY_GUEST, talk: asked } },
      { guests, step: askedAt("needsRoom", asked.since) },
    )
    const other = { room: "2", price: CONFIG.roomPrices["room-2"] }
    expect(hudFor(asks)?.told?.choices).toContain("offerRoom")
    expect(hudFor(asks)?.told?.other).toEqual(other)
    const said = { choice: "offerRoom", since, room: "room-2" } as const
    const offered = gameWith(
      { ann: { place: BY_GUEST, talk, said } },
      { guests, step: since + 1 },
    )
    expect(hudFor(offered)?.saying).toContainEqual({
      ...{ ...answer, choice: "offerRoom", other },
    })
  })

  it("names what a room with a better bed costs, whichever answer offers it", () => {
    const { perNight } = CONFIG.betterBed
    const beds = { innOwns: [bedIdOf("room-1"), bedIdOf("room-2")] } as const
    const pat: Guest = { ...guest, id: "pat", plan: "stay", room: "room-5" }
    const asked = { ...talk, line: "needsRoom" } as const
    const step = askedAt("needsRoom", asked.since)
    const asks = (change: Partial<GameState>) =>
      hudFor(
        gameWith(
          { ann: { place: BY_GUEST, talk: asked } },
          { guests: [guest, pat], step, ...change },
        ),
      )?.told
    expect(asks({})).not.toHaveProperty("prices")
    const { other, prices } = asks(beds)!
    const usual = CONFIG.roomPrices
    expect(other?.price).toBe(usual["room-2"] + perNight)
    expect(prices).toEqual({ offerMaster: usual["room-1"] + perNight })
    const offered = gameWith(
      {
        ann: { place: BY_GUEST, talk, said: { choice: "offerMaster", since } },
      },
      { ...beds, step: since + 1 },
    )
    expect(hudFor(offered)?.saying).toContainEqual({
      ...{ ...answer, choice: "offerMaster" },
      price: usual["room-1"] + perNight,
    })
  })

  it.each<[ChoiceId, LineId, Partial<Guest>]>([
    ["offerRoom", "needsRoom", {}],
    [
      "offerOther",
      "complaint",
      { plan: "complain", room: "room-1", wrong: "floor", waited: 0 },
    ],
  ])(
    "goes on naming the room it offered, whoever gets that: %s",
    (choice, line, change) => {
      const pat: Guest = { ...guest, id: "pat", plan: "stay", room: "room-5" }
      const guests = [{ ...guest, ...change }, pat]
      const asks = gameWith(
        { ann: { place: BY_GUEST, talk: { ...talk, line } } },
        { guests, step: askedAt(line, talk.since) },
      )
      const offered = tick(innWorld, asks, { ann: { ...NO_INPUT, choice } })
      const named = expect.objectContaining({
        choice,
        other: { room: "2", price: CONFIG.roomPrices["room-2"] },
      })
      expect(hudFor(offered)?.saying).toContainEqual(named)
      const lou: Guest = { ...pat, id: "lou", room: "room-2" }
      const taken = { ...offered, guests: [...offered.guests, lou] }
      expect(hudFor(taken)?.saying).toContainEqual(named)
      const [{ talk: _, ...ann }, ...rest] = taken.players
      void _
      expect(hudFor({ ...taken, players: [ann, ...rest] })?.saying).toEqual([
        named,
      ])
    },
  )

  it("has no sign of listening over who gives it, as it is said there", () => {
    expect(hudFor(state, "bob")?.talking).toEqual([])
    const { said: _, ...listening } = state.players[0]
    void _
    const players = [listening, ...state.players.slice(1)]
    expect(hudFor({ ...state, players }, "bob")?.talking).toEqual([
      { kind: "player", id: "ann" },
    ])
  })
})

describe("somebody from the bus", () => {
  const start = gameWith(
    { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
    { guests: [], step: 5 },
  )
  const by = { kind: "rider", id: "rider-1" } as const
  const saying = (line: LineId): GameState => {
    const says = { line, since: 5 }
    const rider = {
      ...{ id: by.id, look: 1, place: IN_LOBBY, since: 5, says },
      does: "waits" as const,
    }
    return {
      ...start,
      bus: { random: 1, came: 0, blocked: {}, riders: [rider] },
    }
  }

  it("is heard by who is in the room, over their head", () => {
    const state = saying("busAsks")
    expect(hudFor(state, "bob")?.saying).toMatchObject([
      { by, line: "busAsks" },
    ])
    expect(hudFor(start, "bob")?.saying).toEqual([])
  })

  it("is heard all over the inn as the bus stops", () => {
    const [said] = hudFor(saying("busComesIn"))!.saying
    expect(said).toMatchObject({ by, line: "busComesIn" })
    expect(said.door).toBeDefined()
  })
})

describe("Sally, beside a player", () => {
  const start = gameWith(
    { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
    { guests: [], step: 5 },
  )
  const by = { kind: "maid", id: SALLY } as const
  const sayingSince = (since: number): GameState => {
    const says = { line: "ohMyBack", since } as const
    const here = { place: IN_HALLWAY, says }
    return { ...start, maid: { ...start.maid, here } }
  }

  it("is marked and hinted at, to be talked to", () => {
    const here = { place: IN_HALLWAY }
    const quiet = { ...start, maid: { ...start.maid, here } }
    expect(hudFor(quiet)).toMatchObject({ tap: { kind: "chat" }, marks: [by] })
    expect(hudFor(quiet, "bob")?.marks).toEqual([])
  })

  it("isn't marked while she speaks, or is about to", () => {
    expect(hudFor(sayingSince(5))?.marks).toEqual([])
    expect(hudFor(sayingSince(6))?.marks).toEqual([])
  })

  it("is marked again as soon as she has spoken by the config of the game", () => {
    const sentence = { steps: 1, stepsPerCharacter: 0 }
    const quick = { ...CONFIG, sentence }
    const step = 5 + lineSteps("ohMyBack", quick)
    const said = { ...sayingSince(5), step }
    expect(hudFor(said, "ann", said, quick)?.marks).toEqual([by])
  })

  it("has what she grumbles over her head, from when she begins until it is said", () => {
    expect(hudFor(sayingSince(5))?.saying).toMatchObject([
      { by, line: "ohMyBack", since: 5 },
    ])
    expect(hudFor(sayingSince(5), "bob")?.saying).toEqual([])
    expect(hudFor(sayingSince(6))?.saying).toEqual([])
    const said = { ...sayingSince(5), step: 5 + lineSteps("ohMyBack", CONFIG) }
    expect(hudFor(said)?.saying).toEqual([])
  })
})

describe("those who nap in the lobby", () => {
  const players = { ann: { place: IN_LOBBY }, bob: { place: IN_HALLWAY } }

  it("say over their heads what woke them, for who is there", () => {
    const step = 9000
    const awake = [{ who: 3, since: step, by: "phone" as const }]
    const nap = { since: step - 500, random: 1, awake }
    const state = gameWith(players, { guests: [], step, nap })
    expect(hudFor(state)?.saying).toMatchObject([
      { by: { kind: "guest", id: "napper-3" }, line: "napPhone" },
    ])
    expect(hudFor(state, "bob")?.saying).toEqual([])
  })
})

describe("the one who has reserved a room", () => {
  const players = { ann: { place: IN_LOBBY }, bob: { place: IN_HALLWAY } }
  const stateIn = (part: EndingPart, behind = false) =>
    gameWith(behind ? { ...players, ann: { place: BEHIND_DESK } } : players, {
      ...{ ...SERVED, guests: [], step: startOf(part) },
    })
  const by = { kind: "visitor", id: VISITOR } as const
  const at = visitorAt(innWorld, stateIn("asks"), CONFIG)!.place

  it("has what they say over their head, for who is there", () => {
    const goes = stateIn("getsKids")
    expect(hudFor(goes)?.saying).toMatchObject([
      { by, line: "getsTheKids", at },
    ])
    expect(hudFor(goes, "bob")?.saying).toEqual([])
  })

  it("is marked for who can talk to them, and is asked for the key", () => {
    const asks = stateIn("asks", true)
    const marks = [{ kind: "visitor", id: VISITOR, at }]
    expect(hudFor(asks)).toMatchObject({ tap: { kind: "talk" }, marks })
    const keys = {
      ...asks.keys,
      [MASTER_BEDROOM]: { kind: "player", id: "ann" } as const,
    }
    expect(hudFor({ ...asks, keys })?.tap).toMatchObject({ kind: "giveKey" })
  })

  it("is marked where they are by the config of the game", () => {
    const { ending } = CONFIG
    const comesIn = Math.floor(ending.steps.comesIn / 2)
    const steps = { ...ending.steps, comesIn }
    const quick = { ...CONFIG, ending: { ...ending, steps } }
    const step = endingStartOf("asks", SERVED, quick)
    const asks = { ...stateIn("asks", true), step }
    const marks = [{ kind: "visitor", id: VISITOR, at }]
    expect(hudFor(asks, "ann", asks, quick)?.marks).toEqual(marks)
  })

  it("has what they ask over their head, and answers beside who hears it", () => {
    const asks = stateIn("asks", true)
    const line = "hasReservation" as const
    const talk = { guest: VISITOR, line, since: asks.step }
    const [ann, bob] = asks.players
    const step = asks.step + lineSteps(line, CONFIG)
    const talks = { ...asks, step, players: [{ ...ann, talk }, bob] }
    const hud = hudFor(talks)!
    expect(hud.saying).toMatchObject([{ by, line, since: talk.since, at }])
    expect(hud.told).toMatchObject({ line, at })
    expect(hud.told!.choices.length).toBeGreaterThan(0)
  })
})

describe("what guests cry at the children", () => {
  const start = startOf("children")
  const crying = (place: Place, i: number) =>
    asSeen(
      innWorld,
      gameWith(
        { ann: { place: IN_LOBBY } },
        { ...SERVED, step: start + i, guests: [{ ...guest, place }] },
      ),
      CONFIG,
    )
  /** The steps at which something is said to who looks on. */
  const heardFrom = (place: Place) =>
    Array.from({ length: CONFIG.ending.steps.children }, (_, i) => i).filter(
      (i) => hudFor(crying(place, i))!.saying.length > 0,
    )

  it("is over their heads in the lobby, and then in the hallway, as loud as ever", () => {
    const [inLobby, inHallway] = [BY_GUEST, IN_HALLWAY].map(heardFrom)
    expect(inLobby[0]).toBeLessThan(CONFIG.stepsPerSecond)
    expect(inHallway[0]).toBeGreaterThan(inLobby[0])
    // Out of the picture, it would only be at its edge.
    const place = inRoom("hallway", { x: 47 * CONFIG.unitsPerTile, y: 25600 })
    const end = CONFIG.ending.steps.children - 1
    expect(hudFor(crying(place, end))!.saying).toEqual([])
    const [i] = inHallway.slice(-1)
    expect(hudFor(crying(IN_HALLWAY, i))!.saying).toMatchObject([
      { by: { kind: "guest", id: guest.id }, isLoud: true },
    ])
  })
})

describe("something kind to say to a guest", () => {
  const leaving: Guest = { ...guest, plan: "leave" }
  const state = gameWith(
    { ann: { place: BY_GUEST }, bob: { place: IN_LOBBY } },
    { guests: [leaving] },
  )

  it("is hinted at, but not marked, as guests pass by all the time", () => {
    expect(hudFor(state)).toMatchObject({ tap: { kind: "greet" }, marks: [] })
    expect(hudFor(state, "bob")).toMatchObject({ tap: null, marks: [] })
  })

  it("is over the head of who says it, for all in the room", () => {
    const [ann, bob] = state.players
    const said = { choice: "safeTravels", since: state.step } as const
    const next = { ...state, players: [{ ...ann, said }, bob] }
    for (const id of ["ann", "bob"])
      expect(hudFor(next, id)?.saying).toEqual([
        { by: annHas, ...said, other: null },
      ])
  })
})

describe("somebody who sings at night", () => {
  const singer: Guest = {
    ...{ ...guest, plan: "comeBack", room: "room-1", waited: 0 },
    ...{ purpose: "party", hungover: true, tipsy: { voice: "loudly" } },
    says: { line: "sings", since: 5 },
  }
  const { doors } = innWorld.rooms["manager-room"]
  const { hallwayEntrance: place } = innWorld.guestRooms["room-3"]
  const state = gameWith(
    { ann: { place: BY_GUEST }, bob: { place: middleOf(MANAGERS_FLOOR) } },
    { guests: [singer], step: 6 },
  )

  it("is marked beside whoever can ask them to keep it down", () => {
    expect(hudFor(state)).toMatchObject({
      tap: { kind: "hush" },
      marks: [{ kind: "guest", id: singer.id }],
    })
    expect(hudFor(state, "bob")?.marks).toEqual([])
  })

  it("is heard from the first door on the way to them", () => {
    const [door] = doors
    const { x, y, width, height } = door
    for (const at of [singer.place, place]) {
      const guests = [{ ...singer, place: at }]
      expect(hudFor({ ...state, guests }, "bob")?.saying).toMatchObject([
        { line: "sings", door: { x, y, width, height } },
      ])
    }
    expect(hudFor(state)?.saying[0]).not.toHaveProperty("door")
  })
})

it("has the time, and nothing for someone who isn't in the game", () => {
  const state = gameWith({ ann: { place: BY_DOOR } })
  expect(hudFor(state)?.clock).toEqual({
    ...{ hour: 5, minute: 32, weekday: "friday", season: "spring", day: 13 },
  })
  expect(hudFor(state, "bob")).toBeNull()
})

it("has the money that guests have paid on all days", () => {
  const day = CONFIG.stepsPerDay
  const paid = { guest: "pat", room: "room-1", stars: 4, reasons: [] }
  const payments = [
    { ...paid, amount: 180, fullPrice: 180, paidAt: 7 },
    { ...paid, amount: 90, fullPrice: 90, paidAt: day + 7 },
  ]
  const ann = { place: BY_DOOR }
  expect(hudFor(gameWith({ ann }))?.money).toBe(0)
  expect(hudFor(gameWith({ ann }, { payments, step: day + 8 }))?.money).toBe(
    270,
  )
})

it("has only the money that is left once some has been spent", () => {
  const paid = { guest: "pat", room: "room-1", stars: 4, reasons: [] }
  const payments = [{ ...paid, amount: 180, fullPrice: 180, paidAt: 7 }]
  const spent = { mortgage: 60, shop: 30, wages: 10 }
  const state = gameWith({ ann: { place: BY_DOOR } }, { payments, spent })
  expect(hudFor(state)?.money).toBe(80)
})

describe("the HUD of a game", () => {
  it("is a new one only when what it says changes", () => {
    const pictures = createPictures()
    const hud = createHud(innWorld, pictures, "ann")
    expect(hud()).toBeNull()

    const show = (step: number, x: number) => {
      const place = { ...IN_HALLWAY, x }
      pictures.show(pictureOf(gameWith({ ann: { place } }, { step })))
      return hud()
    }
    const first = show(0, IN_HALLWAY.x)
    expect(first?.clock?.minute).toBe(32)
    expect(show(1, IN_HALLWAY.x + 600)).toBe(first)
    // Night falls bit by bit, which the clock doesn't tell.
    expect(show(13, IN_HALLWAY.x)?.clock?.minute).toBe(33)
    expect(show(13, BY_DOOR.x)).not.toBe(first)

    pictures.show(null)
    expect(hud()).toBeNull()
    expect(show(13, BY_DOOR.x)).not.toBeNull()
  })
})

describe("the bell of the plaque", () => {
  const ann = { place: IN_HALLWAY }
  const bell = () => {
    const pictures = createPictures()
    const hud = createHud(innWorld, pictures, "ann")
    return (state: GameState) => {
      pictures.show(pictureOf(state))
      return hud()!.isBellShaking
    }
  }
  const { room } = guest

  it("shakes for as long as the phone rings, wherever they are", () => {
    const isShaking = bell()
    const quiet = gameWith({ ann })
    const rings = { by: guest.id, since: 0 }
    const ringing = { ...quiet, phone: { ...quiet.phone, rings } }
    expect(isShaking(quiet)).toBe(false)
    for (const step of [1, 10 * CONFIG.stepsPerSecond])
      expect(isShaking({ ...ringing, step })).toBe(true)
    expect(isShaking({ ...quiet, step: 300 })).toBe(false)
  })

  it("shakes for a moment as a guest rings at the desk, each time", () => {
    const { impatientAt } = CONFIG.personalities[guest.personality]
    const at = (step: number, change: Partial<Guest>) =>
      gameWith({ ann }, { step, guests: [{ ...guest, room, ...change }] })
    const waits = { plan: "checkOut" } as const
    const isImpatient = {
      ...{ ...waits, unanswered: stepsIn(impatientAt, CONFIG) },
    }
    const isShaking = bell()
    const later = 5 * CONFIG.stepsPerSecond
    expect(isShaking(at(1, { plan: "bringKey" }))).toBe(false)
    expect(isShaking(at(2, waits))).toBe(true)
    expect(isShaking(at(3, waits))).toBe(true)
    expect(isShaking(at(later, waits))).toBe(false)
    expect(isShaking(at(later + 1, isImpatient))).toBe(true)
    expect(isShaking(at(2 * later + 1, isImpatient))).toBe(false)
    // Or it is stuck, and rings by itself.
    const stuck = (step: number) => ({
      ...gameWith({ ann }, { step, guests: [] }),
      bell: { since: 5 * later },
    })
    expect(isShaking(stuck(5 * later - 1))).toBe(false)
    expect(isShaking(stuck(5 * later + 1))).toBe(true)
    // It has rung before they came into the game.
    expect(bell()(at(2, waits))).toBe(false)
  })
})

describe("the opening scene", () => {
  it("is something to skip, and tells who has asked to, until play begins", () => {
    const place = IN_HALLWAY
    const sceneFor = (id: string, ...asked: string[]) =>
      hudFor(
        gameWith(
          Object.fromEntries(
            ["ann", "bob"].map((each) => [
              each,
              { place, ...(asked.includes(each) && { skips: true as const }) },
            ]),
          ),
          { step: 30, playFrom: null },
        ),
        id,
      )!.scene
    expect(sceneFor("ann")).toBe("on")
    expect(sceneFor("ann", "ann")).toBe("waiting")
    expect(sceneFor("bob", "ann")).toBe("waitedFor")
    const begun = gameWith({ ann: { place } }, { step: 30, playFrom: 30 })
    expect(hudFor(begun)!.scene).toBeNull()
  })
})

const SCENE = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
const GET_UP = SCENE - CONFIG.scene.steps.getUp

describe("the manager's shout", () => {
  it("is heard by everyone for long enough to read, and once", () => {
    const players = { ann: { place: IN_HALLWAY }, bob: { place: IN_HALLWAY } }
    const isHeard = (step: number, playFrom: number | null, id = "ann") =>
      hudFor(gameWith(players, { step, playFrom }), id)!.shout
    const heard = Array.from({ length: SCENE }, (_, step) => step).filter(
      (step) => isHeard(step, null),
    )
    // From the part of the scene that is for it
    expect(heard[0]).toBe(200)
    expect(heard).toEqual(heard.map((_, i) => 200 + i))
    const seconds = heard.length / CONFIG.stepsPerSecond
    expect(seconds).toBeGreaterThanOrEqual(2)
    expect(seconds).toBeLessThan(4)
    expect(isHeard(210, null, "bob")).toBe(true)
    // Nobody shouts once the scene is cut.
    expect(isHeard(210, 209)).toBe(false)
  })
})

describe("the texts of the staff", () => {
  const players = { ann: { place: IN_HALLWAY }, bob: { place: IN_HALLWAY } }
  const textsAt = (step: number, playFrom: number | null = null, id = "ann") =>
    hudFor(gameWith(players, { step, playFrom }), id)!.texts

  it("is one, which comes as the phone buzzes, for both players", () => {
    const [first] = sceneTexts()
    for (const id of ["ann", "bob"]) {
      expect(textsAt(first - 1, null, id)).toBeNull()
      const one = { come: ["sick"], isLeaving: false }
      expect(textsAt(first, null, id)).toEqual(one)
      expect(textsAt(GET_UP - 1, null, id)).toEqual(one)
    }
  })

  it("go as they get up, after a moment to fade", () => {
    const leaving = Array.from({ length: 30 }, (_, i) => textsAt(GET_UP + i))
    const gone = leaving.indexOf(null)
    expect(gone / CONFIG.stepsPerSecond).toBeGreaterThan(0.2)
    expect(gone / CONFIG.stepsPerSecond).toBeLessThan(0.5)
    leaving.forEach((texts, i) => {
      const last = { come: ["sick"], isLeaving: true }
      expect(texts).toEqual(i < gone ? last : null)
    })
  })

  it("are gone at once when the scene is skipped", () => {
    for (const cut of [100, 230, 231, 285, 360, GET_UP + 1]) {
      for (const later of [0, 1, 60]) {
        expect(textsAt(cut + later, cut)).toBeNull()
      }
    }
  })
})

describe("the clock", () => {
  it("is hidden during the opening scene, and goes on from 5:32", () => {
    const players = { ann: { place: IN_HALLWAY } }
    const timeAt = (step: number, playFrom: number | null) =>
      hudFor(gameWith(players, { step, playFrom }))!.clock
    const start = { hour: 5, minute: 32 }
    expect(timeAt(300, null)).toBeNull()
    expect(timeAt(SCENE, SCENE)).toMatchObject(start)
    expect(timeAt(SCENE + 25, SCENE)).toMatchObject({ hour: 5, minute: 34 })
  })
})

it("shows who else in the room is away, but not in the opening scene", () => {
  const away = true as const
  const players = {
    ann: { place: BY_DOOR, away },
    bob: { place: IN_HALLWAY, away },
    cat: { place: IN_HALLWAY },
    dan: { place: IN_ROOM_1, away },
  }
  const bob = { kind: "player", id: "bob" }
  expect(hudFor(gameWith(players))!.away).toEqual([bob])
  const scene = gameWith(players, { playFrom: null })
  expect(hudFor(scene)!.away).toEqual([])
})

describe("the report", () => {
  it("is there for who has gone to bed, with what is undone by its name and price", () => {
    const place = BY_GUEST
    const { fixtures, bins } = gameWith({})
    const state = gameWith(
      { ann: { place, inBed: 0, reads: 3 }, bob: { place } },
      {
        fixtures: {
          ...fixtures,
          "bed-1": { done: false, work: 0 },
          "bed-3": { done: false, work: 0 },
        },
        bins: { ...bins, "room-2": 1 },
      },
    )
    const { undone, binsLeft } = hudFor(state)!.report!
    expect(undone).toContainEqual({ room: "3", isMaster: false, price: 50 })
    expect(undone).toContainEqual({ room: "1", isMaster: true, price: 90 })
    expect(binsLeft).toContainEqual({ room: "2", isMaster: false })
    expect(hudFor(state, "bob")!.report).toBeNull()
  })

  it("warns of the garbage truck on the evening before it comes, and on no other", () => {
    const reportOn = (inBed: number) =>
      hudFor(gameWith({ ann: { place: BY_GUEST, inBed, reads: 3 } }))!.report!
    const evenings = Array.from({ length: 8 }, (_, day) => day)
    const warned = evenings.filter((day) => reportOn(day).truckAt !== undefined)
    const comes = evenings.filter((day) => truckOn(day + 1, CONFIG))
    expect(warned).toEqual(comes)
    expect(warned.length).toBeGreaterThan(0)
    expect(reportOn(warned[0]).truckAt).toMatchObject({ hour: 8, minute: 0 })
  })

  it("leaves nothing for E to do but to close it", () => {
    for (const place of [BY_GUEST, BY_BED]) {
      const state = gameWith({ ann: { place, inBed: 0, reads: 0 } })
      expect(hudFor(state)).toMatchObject({ tap: null, hold: null })
    }
  })
})

describe("the news of who has checked out", () => {
  const payment = {
    ...{ guest: "pat", room: "room-1", amount: 180, fullPrice: 180 },
    ...{ stars: 4, reasons: [], paidAt: 100 },
  }
  const at = (step: number) =>
    hudFor(
      gameWith(
        { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
        { payments: [payment], step },
      ),
      "bob",
    )?.checkedOut

  it("tells of the room, the money and the stars, for a while", () => {
    const told = [{ room: "1", amount: 180, stars: 4 }]
    expect(at(100)).toEqual(told)
    expect(at(100 + 3 * CONFIG.stepsPerSecond)).toEqual(told)
    expect(at(100 + 20 * CONFIG.stepsPerSecond)).toEqual([])
  })
})

describe("the news of a room that is repaired", () => {
  const places = { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } }
  const day = 2
  const reopensOn = { "room-4": day, "room-5": day + 1 }
  /** So many seconds after they get up on a day. */
  const after = (seconds: number, on = day) => {
    const up = at(
      gameWith(places, { reopensOn }),
      on * DAY + CONFIG.bedtime.wakeAt,
    )
    const step = up.step + seconds * CONFIG.stepsPerSecond
    const state = { ...up, step }
    return ["ann", "bob"].map((id) => hudFor(state, id)?.repaired)
  }

  it("tells everybody as they get up on that day, for long enough to read", () => {
    const both = (rooms: readonly string[]) => [rooms, rooms]
    expect(after(-1)).toEqual(both([]))
    expect(after(0)).toEqual(both(["4"]))
    expect(after(9)).toEqual(both(["4"]))
    expect(after(60)).toEqual(both([]))
    expect(after(0, day + 1)).toEqual(both(["5"]))
  })
})

describe("the news that the kitchen is open", () => {
  const places = { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } }
  const opensOn = 2
  const isNews = (seconds: number, on = opensOn) => {
    const morning = at(
      gameWith(places, { kitchen: { opensOn } }),
      on * DAY + CONFIG.bedtime.wakeAt,
    )
    const step = morning.step + seconds * CONFIG.stepsPerSecond
    const state = { ...morning, step }
    return ["ann", "bob"].map((id) => hudFor(state, id)?.isKitchenNew)
  }

  it("tells everybody as they get up on its first day, and no more after", () => {
    expect(isNews(-1)).toEqual([false, false])
    expect(isNews(0)).toEqual([true, true])
    expect(isNews(9)).toEqual([true, true])
    expect(isNews(60)).toEqual([false, false])
    expect(isNews(0, opensOn + 1)).toEqual([false, false])
  })
})

describe("the news that the cellar is open", () => {
  const places = { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } }
  const { opensOn } = CONFIG.cellar
  const isNews = (seconds: number, on: number) => {
    const morning = at(gameWith(places), on * DAY + CONFIG.bedtime.wakeAt)
    const step = morning.step + seconds * CONFIG.stepsPerSecond
    const state = { ...morning, step }
    return ["ann", "bob"].map((id) => hudFor(state, id)?.isCellarNew)
  }

  it("tells everybody as they get up on that day, and no more after", () => {
    expect(isNews(-1, opensOn)).toEqual([false, false])
    expect(isNews(0, opensOn)).toEqual([true, true])
    expect(isNews(9, opensOn)).toEqual([true, true])
    expect(isNews(60, opensOn)).toEqual([false, false])
    expect(isNews(0, opensOn + 1)).toEqual([false, false])
  })
})

describe("how much wood and metal there is", () => {
  const cellar = innWorld.rooms[innWorld.cellar!]
  const [piece] = cellar.junk!
  const state = gameWith(
    { ann: { place: cellar.markers.entrance }, bob: { place: IN_LOBBY } },
    { junk: { [piece.id]: "gone" } },
  )

  it("is seen by who is down in the cellar, and by nobody else", () => {
    const { wood, metal } = CONFIG.cellar.junk[piece.kind]
    expect(hudFor(state, "ann")?.stock).toEqual({ wood, metal })
    expect(hudFor(state, "bob")?.stock).toBeNull()
  })

  it("isn't seen by who has fallen asleep there", () => {
    const [ann, ...others] = state.players
    const asleep = { ...state, players: [{ ...ann, inBed: 1 }, ...others] }
    expect(hudFor(asleep, "ann")?.stock).toBeNull()
  })
})

describe("the note with who wants what for breakfast", () => {
  const kitchen = innWorld.rooms[innWorld.kitchen!].markers.entrance
  const places = { ann: { place: IN_HALLWAY }, bob: { place: kitchen } }
  const day = 2
  const order = (id: string, room: string, breakfast: Guest["breakfast"]) => ({
    ...{ ...guest, id, room, breakfast },
    plan: "stay" as const,
  })
  const notes = (minutes: number) => {
    const guests = [
      order("gus", "room-2", { what: "both", by: day * DAY + 8.75 * 60 }),
      order("pat", "room-3", { what: "toast", by: day * DAY + 7 * 60 }),
    ]
    const change = { kitchen: { opensOn: 1 }, guests }
    const state = at(gameWith(places, change), day * DAY + minutes)
    return ["ann", "bob"].map((id) => hudFor(state, id)?.orders)
  }
  const [first, second] = [
    {
      ...{ guest: "pat", room: "3", what: "toast", isLate: false },
      by: { hour: 7, minute: 0 },
    },
    {
      ...{ guest: "gus", room: "2", what: "both", isLate: false },
      by: { hour: 8, minute: 45 },
    },
  ]

  it("is there for everybody in the morning, by when each is due", () => {
    const both = [first, second]
    expect(notes(6 * 60)).toEqual([both, both])
  })

  it("is only in the kitchen before that", () => {
    expect(notes(-60)).toEqual([[], [first, second]])
  })

  it("says what is late", () => {
    const [ofAnn] = notes(7 * 60 + 5)
    expect(ofAnn).toEqual([{ ...first, isLate: true }, second])
  })

  it("isn't there for who is in bed", () => {
    const state = at(
      gameWith(
        { ann: { place: kitchen, inBed: day - 1 } },
        { guests: [order("pat", "room-3", { what: "eggs", by: 3 * DAY })] },
      ),
      day * DAY,
    )
    expect(hudFor(state, "ann")?.orders).toEqual([])
  })
})

describe("what is being made in the kitchen", () => {
  const { toaster, cooker, trays, sink } = Object.fromEntries(
    innWorld.rooms[innWorld.kitchen!].furniture.map((piece) => [
      piece.kind,
      piece,
    ]),
  ) as Record<string, Rect>
  const before = ({ x, y, width, height }: Rect) => ({
    ...{ x: x + width / 2, y: y + height + CONFIG.playerHalfSize + 1 },
  })
  const { cooks } = CONFIG.breakfast
  const step = 5000
  const since = (minutes: number) => step - stepsIn(minutes, CONFIG)
  const kitchen = {
    ...{ opensOn: 0, toast: since(1) },
    eggs: since(cooks.eggs.takes + 1),
  }
  const shown = (place: Place, change: Partial<GameState> = {}) =>
    hudFor(gameWith({ ann: { place } }, { step, kitchen, ...change }), "ann")

  it("is on the note for who is in there", () => {
    expect(shown(before(toaster))?.cooking).toEqual([
      { course: "toast", how: "raw" },
      { course: "eggs", how: "good" },
    ])
    expect(shown(IN_HALLWAY)?.cooking).toEqual([])
    const idle = { kitchen: { opensOn: 0 } }
    expect(shown(before(toaster), idle)?.cooking).toEqual([])
  })

  it("tells who has a tray wherever they are whether that is still hot", () => {
    const tray = { kind: "carried", by: "ann", toast: "good" } as const
    const with_ = (since: number, place = IN_HALLWAY) =>
      shown(place, { trays: { "breakfast-tray-1": { ...tray, since } } })?.tray
    expect(with_(step - 10)).toBe("hot")
    expect(with_(0)).toBe("cold")
    expect(with_(0, before(toaster))).toBe("cold")
    expect(shown(IN_HALLWAY)?.tray).toBeNull()
    const empty = {
      "breakfast-tray-1": { kind: "carried", by: "ann" } as const,
    }
    expect(shown(IN_HALLWAY, { trays: empty })?.tray).toBeNull()
  })

  it("tells who has a key in hand in there that a tray takes both", () => {
    const keys = { ...ON_RACK, "room-1": annHas }
    expect(shown(before(toaster), { keys })?.needsBothHands).toBe(true)
    expect(shown(before(toaster))?.needsBothHands).toBe(false)
    expect(shown(IN_HALLWAY, { keys })?.needsBothHands).toBe(false)
  })

  it("tells in there that there is no clean tray left", () => {
    const { trays: most } = CONFIG.breakfast
    const toWash = (sink: number) => ({ kitchen: { opensOn: 0, sink } })
    expect(shown(before(trays), toWash(most))?.hasNoTrays).toBe(true)
    expect(shown(before(trays), toWash(most - 1))?.hasNoTrays).toBe(false)
    expect(shown(IN_HALLWAY, toWash(most))?.hasNoTrays).toBe(false)
  })

  it("has its places marked, and a hint of what E does there", () => {
    const kind = "carried" as const
    const tray = { "breakfast-tray-1": { kind, by: "ann" } }
    const idle = { kitchen: { opensOn: 0 } }
    const at = (piece: Rect, change: Partial<GameState>) => {
      const hud = shown(before(piece), change)
      return [hud?.tap, hud?.marks.map((mark) => mark.kind)]
    }
    expect(at(toaster, idle)).toEqual([
      ...[{ kind: "cook", course: "toast" }, ["toaster"]],
    ])
    expect(at(cooker, { trays: tray })).toEqual([
      ...[{ kind: "plate", course: "eggs" }, ["cooker"]],
    ])
    expect(at(trays, idle)).toEqual([{ kind: "takeTray" }, ["trays"]])
    expect(at(trays, { ...idle, trays: tray })).toEqual([
      ...[{ kind: "returnTray" }, ["trays"]],
    ])
    const used = {
      "breakfast-tray-1": { kind, by: "ann", used: true },
    } as const
    expect(at(trays, { ...idle, trays: used })).toEqual([
      ...[{ kind: "notWashed" }, ["trays"]],
    ])
    expect(at(sink, { ...idle, trays: used })).toEqual([
      ...[{ kind: "toWash" }, ["sink"]],
    ])
    const hud = shown(before(sink), { kitchen: { opensOn: 0, sink: 1 } })
    expect(hud?.hold).toBe("dishes")
  })
})

describe("the news of the numbers that have fallen off", () => {
  const places = { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } }
  const numbersAt = 2 * DAY + 12 * 60
  const after = (minutes: number) => {
    const due = [{ id: "room-numbers", at: numbersAt }]
    const troubles = { random: 1, day: 2, due, seen: ["room-numbers"] }
    const state = at(gameWith(places, { troubles }), numbersAt + minutes)
    const { numbers } = dropNumbers(innWorld, state, CONFIG)
    const now = minutes < 0 ? state : { ...state, numbers }
    return ["ann", "bob"].map((id) => hudFor(now, id)?.isClattering)
  }

  it("tells who can't see it of the noise, for a little while", () => {
    expect(after(-1)).toEqual([false, false])
    expect(after(1)).toEqual([false, true])
    expect(after(60)).toEqual([false, false])
  })
})

describe("the news that the clocks went back", () => {
  const places = { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } }
  const day = 2
  const after = (seconds: number, id?: string) => {
    const due = id ? [{ id, at: day * DAY + CONFIG.newDay + 1 }] : []
    const all = { troubles: { random: 1, day, due, seen: [] } }
    const up = at(gameWith(places, all), day * DAY + CONFIG.bedtime.wakeAt)
    const step = up.step + seconds * CONFIG.stepsPerSecond
    return ["ann", "bob"].map(
      (id) => hudFor({ ...up, step }, id)?.haveClocksGoneBack,
    )
  }

  it("is told to everybody as they get up, for long enough to read", () => {
    const back = "clocks"
    expect(after(-1, back)).toEqual([false, false])
    expect(after(0, back)).toEqual([true, true])
    expect(after(9, back)).toEqual([true, true])
    expect(after(60, back)).toEqual([false, false])
    expect(after(0)).toEqual([false, false])
  })
})

describe("the news that the fire burns well", () => {
  const places = { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } }
  const NOON = 12 * 60
  const after = (seconds: number, change: Partial<GameState> = {}) => {
    const fed = at(gameWith(places, { fire: { fed: NOON, work: 0 } }), NOON)
    const step = fed.step + seconds * CONFIG.stepsPerSecond
    return ["ann", "bob"].map(
      (id) => hudFor({ ...fed, step, ...change }, id)?.isFireFed,
    )
  }

  it("is told to everybody once there is wood on it, for a little while", () => {
    expect(after(0)).toEqual([true, true])
    expect(after(4)).toEqual([true, true])
    expect(after(30)).toEqual([false, false])
  })

  it("isn't as a game begins, or while it only smokes", () => {
    const { fire, step } = gameWith(places)
    expect(after(0, { fire, step })).toEqual([false, false])
    const smoke = { since: 0, thick: 0, work: 0 }
    expect(after(0, { smoke })).toEqual([false, false])
  })
})

describe("the news of a room that the storm has got into", () => {
  const places = { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } }
  const at = (step: number) =>
    ["ann", "bob"].map(
      (id) =>
        hudFor(
          gameWith(places, { stormHit: { "room-4": 100, "room-5": 0 }, step }),
          id,
        )?.stormGotInto,
    )

  it("tells everybody which it is, for long enough to read, and then no more", () => {
    const both = (rooms: readonly string[]) => [rooms, rooms]
    expect(at(100)).toEqual(both(["4", "5"]))
    const later = 100 + 9 * CONFIG.stepsPerSecond
    expect(at(later)).toEqual(both(["4"]))
    expect(at(100 + 60 * CONFIG.stepsPerSecond)).toEqual(both([]))
  })
})

describe("the news of a taxi whose guest has vanished", () => {
  const pat: Guest = {
    ...{ ...guest, id: "pat", plan: "out", room: "room-3", waited: 0 },
    hides: { at: "lobby/cart", until: 1000 },
  }
  const newsOf = (guests: Guest[]) =>
    ["ann", "bob"].map(
      (id) =>
        hudFor(
          gameWith(
            { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
            { guests },
          ),
          id,
        )?.taxiWaits,
    )

  it("tells everybody for which room it is, until they are found", () => {
    expect(newsOf([pat])).toEqual(["3", "3"])
    const { hides: _, ...found } = pat
    void _
    expect(newsOf([found])).toEqual([null, null])
  })
})

describe("the news of who waits to check out", () => {
  const goer: Guest = {
    ...{ ...guest, id: "pat", plan: "checkOut", room: "room-1", waited: 0 },
    place: innWorld.desk,
  }
  const waitingFor = (playerId: string, change: Partial<Guest> = {}) =>
    hudFor(
      gameWith(
        { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
        { guests: [{ ...goer, ...change }] },
      ),
      playerId,
    )?.checkingOut

  it("tells whoever can't see them of their room, until they leave", () => {
    expect(waitingFor("ann")).toEqual(["1"])
    expect(waitingFor("bob")).toEqual([])
    expect(waitingFor("ann", { plan: "bringKey" })).toEqual([])
    expect(waitingFor("ann", { plan: "leave" })).toEqual([])
    expect(waitingFor("ann", { plan: "complain" })).toEqual([])
  })
})

describe("the news of somebody new at the desk", () => {
  const asks: Guest = {
    ...{ ...guest, id: "pat", plan: "wait", room: null, cameLater: true },
    place: innWorld.desk,
  }
  const isNews = (playerId: string, change: Partial<Guest> = {}) =>
    hudFor(
      gameWith(
        { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
        { guests: [{ ...asks, ...change }] },
      ),
      playerId,
    )?.isNewAtDesk

  it("tells whoever can't see them, until they have an answer or leave", () => {
    expect(isNews("ann")).toBe(true)
    expect(isNews("bob")).toBe(false)
    expect(isNews("ann", { answer: "told" })).toBe(true)
    expect(isNews("ann", { answer: "given" })).toBe(false)
    expect(isNews("ann", { plan: "comeIn" })).toBe(false)
    expect(isNews("ann", { plan: "leave" })).toBe(false)
  })

  it("isn't there for the walk-in of the opening, whom all have seen", () => {
    const { cameLater: _, ...walkIn } = asks
    void _
    const state = gameWith({ ann: { place: IN_HALLWAY } }, { guests: [walkIn] })
    expect(hudFor(state)?.isNewAtDesk).toBe(false)
  })
})

describe("the phone at the front desk", () => {
  const phone = innWorld.phone!
  const { x, y, width, height } = phone
  const area = { x, y, width, height }
  const AT_PHONE = { x: x + width / 2, y: y - CONFIG.playerHalfSize - 1 }
  const room = "room-3"
  const caller: Guest = {
    ...{ ...guest, id: "cal", plan: "stay", doing: "reading", waited: 0 },
    ...{ room, place: innWorld.guestRooms[room].guestDestination },
  }
  const talk = { guest: "cal", line: "asksForTowel", since: 5 } as const
  const others = {
    bob: { place: IN_LOBBY },
    cat: { place: innWorld.guestRooms[room].interiorEntrance },
  }
  const quiet = gameWith(
    { ann: { place: AT_PHONE }, ...others },
    { guests: [caller], step: 6 },
  )

  it("is marked with what E does only while it rings, for who can reach it", () => {
    const rings = { by: "cal", since: 5 }
    const ringing = { ...quiet, phone: { ...quiet.phone, rings } }
    expect(hudFor(ringing)).toMatchObject({
      tap: { kind: "answerPhone" },
      marks: [{ kind: "phone", id: "phone", area }],
    })
    expect(hudFor(ringing, "bob")).toMatchObject({ tap: null, marks: [] })
    expect(hudFor(quiet)).toMatchObject({ tap: null, marks: [] })
  })

  it("has the words of who calls come out of it, and not from their room", () => {
    const players = { ann: { place: AT_PHONE, talk }, ...others }
    const called = gameWith(players, { guests: [caller], step: 6 })
    const said = { line: "asksForTowel", about: { room: "3" }, phone: area }
    expect(hudFor(called)?.told).toMatchObject({ ...said, choices: [] })
    expect(hudFor(called)?.saying).toMatchObject([said])
    expect(hudFor(called, "bob")?.saying).toMatchObject([said])
    expect(hudFor(called, "cat")?.saying).toEqual([])
  })

  it("has who phones from outside say what they pay, and names the room they'd get", () => {
    const kept = "room-3"
    const talk = { guest: CALLER, line: "plannerAsks", since: 5 } as const
    const players = { ann: { place: AT_PHONE, talk }, ...others }
    const call = { at: DAY, who: "planner", room: kept } as const
    const { bookings } = quiet
    const asks = {
      ...gameWith(players, { guests: [], step: 500 }),
      bookings: { ...bookings, call },
    }
    const pays = CONFIG.bookings.callers.planner.pays
    const bill = (CONFIG.roomPrices[kept] * pays) / 100
    const said = { line: "plannerAsks", about: { bill, room: "3" } }
    expect(hudFor(asks)?.told).toMatchObject({
      ...{ ...said, phone: area, other: { room: "3" } },
      choices: ["keepRoom", "noRoomTomorrow"],
    })
    // A better bed there costs them more as well.
    const { perNight } = CONFIG.betterBed
    const fine: GameState = { ...asks, innOwns: [bedIdOf(kept)] }
    expect(hudFor(fine)?.told?.about.bill).toBe(
      ((CONFIG.roomPrices[kept] + perNight) * pays) / 100,
    )
    const begun = { ...asks, step: 6 }
    expect(hudFor(begun)?.saying).toMatchObject([{ ...said, phone: area }])
    expect(hudFor(begun, "bob")?.saying).toMatchObject([said])
  })

  it("names the room whose coffee who calls envies", () => {
    const envies = { ...talk, line: "enviesCoffee" } as const
    const players = { ann: { place: AT_PHONE, talk: envies }, ...others }
    const called = gameWith(players, { guests: [caller], step: 6 })
    const envy = { "room-1": null, [room]: "room-1" }
    const troubles = { ...called.troubles, envy }
    const about = { room: "3", envied: "1" }
    const hud = hudFor({ ...called, troubles })
    expect(hud?.told).toMatchObject({ line: "enviesCoffee", about })
    expect(hud?.saying).toMatchObject([{ line: "enviesCoffee", about }])
  })
})

it("has every player say they are done with it once the children have left", () => {
  const morning = at(
    { ...fridayNight(bookedInn), visit: { served: SERVED.visit.served } },
    DAY + CONFIG.bedtime.wakeAt,
  )
  const { left } = leavingOf(bookedInn, { ...morning, players: [] }, CONFIG)!
  const gone = morning.step + Math.ceil(left * CONFIG.stepsPerSecond)
  const { says } = sighOf(
    bookedInn,
    { ...morning, step: gone + CONFIG.stepsPerSecond },
    CONFIG,
  )!
  const saidAt = (step: number) => {
    const { players } = gameWith({ ann: { place: BEHIND_DESK } })
    const current = { ...morning, players, step, guests: [] }
    return hudOf(
      bookedInn,
      { previous: current, current, alpha: 0 },
      "ann",
      CONFIG,
    )!.saying
  }
  expect(saidAt(says - 1)).toEqual([])
  expect(saidAt(says)).toMatchObject([
    { by: annHas, choice: "neverAgain", since: says },
  ])
  expect(saidAt(says + 200)).toEqual([])
})

describe("the news of a skunk", () => {
  const street = innWorld.rooms.street.markers["front-door"]
  const newsWith = (ann: Place, place: Place) =>
    hudFor({
      ...gameWith({ ann: { place: ann } }),
      skunk: { place, does: "sits", since: 0 },
    })?.skunkIn
  const upstairs = innWorld.rooms.hallway.markers["room-5-door"]

  it("says where it is to who can't see it, and nothing without one", () => {
    expect(newsWith(upstairs, street)).toBe("street")
    expect(newsWith(upstairs, innWorld.desk)).toBe("inn")
    expect(newsWith(street, street)).toBeNull()
    const calm = gameWith({ ann: { place: upstairs } })
    expect(hudFor(calm)?.skunkIn).toBeNull()
  })
})

describe("the news of people who complain of a day indoors", () => {
  const isNews = (plan: Guest["plan"], playerId: string) =>
    hudFor(
      gameWith(
        { ann: { place: IN_HALLWAY }, bob: { place: IN_LOBBY } },
        { guests: [{ ...guest, plan, place: innWorld.desk }] },
      ),
      playerId,
    )?.isFedUpAtDesk

  it("tells whoever can't see them at the desk", () => {
    expect(isNews("protest", "ann")).toBe(true)
    expect(isNews("protest", "bob")).toBe(false)
    expect(isNews("toProtest", "ann")).toBe(false)
  })

  it("marks who can be talked down from where one stands", () => {
    const hud = hudFor(
      gameWith(
        { ann: { place: innWorld.desk } },
        { guests: [{ ...guest, plan: "protest", place: innWorld.desk }] },
      ),
    )
    expect(hud).toMatchObject({
      ...{ tap: { kind: "soothe" }, marks: [{ kind: "guest", id: guest.id }] },
    })
  })
})

describe("what is to be answered in the stories", () => {
  const start = gameWith({ ann: { place: IN_LOBBY } }, { guests: [], step: 5 })
  const askedBy = (guest: string, line: LineId): GameState => ({
    ...start,
    maid: { ...start.maid, here: { place: IN_LOBBY } },
    handyman: {
      ...{ hired: [2], random: 1, day: 2, here: { place: IN_LOBBY } },
    },
    step: askedAt(line, 5),
    players: [{ ...start.players[0], talk: { guest, line, since: 5 } }],
  })

  it.each([
    [SALLY, "sallyAsksForJoan"],
    [LYLE, "lyleAsksOfWeb"],
    [CARD, "cardOfLyle"],
    [CASE, "caseIsShut"],
  ] as const)("has the answers to %s", (guest, line) => {
    const { told } = hudFor(askedBy(guest, line))!
    const { choices } = DIALOGUE[line]
    expect(told).toMatchObject({ line, choices: choices.map(({ id }) => id) })
  })
})
