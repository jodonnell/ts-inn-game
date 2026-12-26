import { aTowel, towelsOf } from "../sim/towelsOf"
import { describe, expect, it } from "vitest"
import {
  LONGEST_SAVE,
  readSave,
  SAVE_VERSION,
  writeSave,
} from "@/src/save/format"
import { stopBus } from "@/src/sim/bus"
import { CONFIG } from "@/src/sim/config"
import { isBroken } from "@/src/sim/disrepair"
import { todayOf } from "@/src/sim/clock"
import { innPlan, innWorld } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Guest,
  type Mud,
  type Payment,
} from "@/src/sim/state"
import { blownTo } from "@/src/sim/wind"
import { middleOf, roomAt, type Point } from "@/src/sim/world"
import { innMovedBy, innWith, movedInto } from "./movedInn"
import { at, DAY, HOUR, minutesOf } from "../sim/saturday"
import { emptyInn } from "../sim/sallysDay"
import { neglectedGame } from "./neglected"
import { playAlone, playTogether } from "./stories"

/** An id of a game, as it is made up for one. */
const G1 = "G".repeat(24)

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })

it("gives back the game that was saved", () => {
  expect(readSave(writeSave(game))).toEqual({ ok: true, state: game })
})

it.each(["", "a save", '{ "state": ', null, 5])(
  "takes %o for no save, as it isn't JSON text",
  (text) => expect(readSave(text)).toEqual({ ok: false, problem: "notASave" }),
)

/** A save as it would be with something else in it. */
const saveWith = (change: object) => {
  const saved = JSON.parse(writeSave(game)) as object
  return JSON.stringify({ ...saved, ...change })
}

/** What a save of it says. */
const savedGame = () =>
  JSON.parse(writeSave(game)) as {
    state: Readonly<{ guests: readonly (readonly unknown[])[] }>
  }

/** Two players in different rooms, a guest, and mud. */
const apart = playTogether().history.find(
  (state) =>
    state.mud.length > 0 &&
    new Set(state.players.map(({ place }) => roomAt(innWorld, place))).size ===
      2,
)!

/** Something that lay on a floor at first, as the world has it. */
const thingOf = (id: string) =>
  Object.values(innWorld.rooms)
    .flatMap(({ litter }) => litter)
    .find((thing) => thing.id === id)!

/** A place as a room and the spot in it, from its top left corner. */
const inItsRoom = (place: Point, at: Point = place) => {
  const room = roomAt(innWorld, at)
  const corner = innWorld.rooms[room]
  return { room, x: place.x - corner.x, y: place.y - corner.y }
}

/** Something without what these fields say. */
const without = <T extends object, Field extends keyof T>(
  all: T,
  fields: readonly Field[],
) =>
  Object.fromEntries(
    Object.entries(all).filter(([field]) => !fields.includes(field as Field)),
  ) as Omit<T, Field>

it("says which version of saves it is, and where everybody is by their room", () => {
  const { state, ...saved } = JSON.parse(writeSave(apart)) as {
    state: unknown
  }
  expect(saved).toStrictEqual({ version: SAVE_VERSION })
  const placed = <T extends { place: Point }>(each: T) => ({
    ...each,
    place: inItsRoom(each.place),
  })
  // Of what there is none of, it says nothing.
  const there = without(apart, [
    "cans",
    "bags",
    "towels",
    "cups",
    "linen",
    "luggage",
    "cart",
    "laundry",
    "webs",
    "boards",
    "junk",
    "junkSpent",
    "goose",
    "pileUp",
    "rewards",
    "shoe",
    "priscilla",
    "mother",
    "otherLobby",
    "strayBob",
    "bobWrites",
    "priscillaWaits",
    "valuer",
    "valued",
    "inspector",
    "inspections",
    "closedRooms",
    "stormHit",
    "reopensOn",
    "innOwns",
    "extras",
    "geyser",
    "ring",
    "foam",
    "walker",
    "leaks",
    "buckets",
    "smoke",
    "stormIn",
    "seance",
    "seanceBy",
    "lightsBackAt",
    "snowFight",
    "toddler",
    "toddlerWaits",
    "brokenBed",
    "bedWaits",
    "roused",
    "thiefWaits",
    "keepsakes",
    "singersGo",
    "batComesBy",
    "bat",
    "dogComesOn",
    "skunk",
    "fumes",
    "wrongHook",
    "lockedIn",
    "oldKeys",
    "numbers",
    "wrongNumbers",
    "noVacancy",
    "dumpsters",
    "feud",
    "feudWaits",
    "bus",
    "nap",
    "tips",
    "party",
    "partyWaits",
    "wedding",
    "ajar",
    "earned",
    "parrot",
    "cat",
    "handyman",
    "kitchen",
    "trays",
    "grudge",
    "gooseReturns",
    "hen",
    "eggMoney",
    "bees",
    "raccoon",
    "trevor",
    "clocks",
    "bell",
    "choir",
  ])
  /** Without what is as it mostly is, which it says nothing of either. */
  const butUsual = (each: object, usual: Readonly<Record<string, unknown>>) =>
    Object.fromEntries(
      Object.entries(each).filter(
        ([field, value]) => !(field in usual) || usual[field] !== value,
      ),
    )
  /** What a list has first of each guest, whoever they are. */
  const rowOf = ({ place: at, ...guest }: GameState["guests"][number]) => {
    const { id, look, personality, trait, purpose } = guest
    const { cameOn, checksOut, plan, room } = guest
    const { room: inRoom, x, y } = inItsRoom(at)
    return [
      ...[id, look, personality, trait, purpose],
      ...[cameOn, checksOut, plan, room, inRoom, x, y],
    ]
  }
  const inRow = ["id", "look", "personality", "trait", "purpose"]
  inRow.push("cameOn", "checksOut", "plan", "room", "place")
  const usualGuest = {
    ...{ asked: false, moved: false, wrong: null, looked: 0 },
    ...{ wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
  }
  expect(state).toStrictEqual({
    ...there,
    // Nothing has gone wrong on a later day, so it says only what that is drawn by.
    troubles: { random: there.troubles.random, day: there.troubles.day },
    players: apart.players.map(placed),
    // Each is a row, with all else there is to say of them, and then all their meters.
    guests: apart.guests.map((each) => {
      const { tired, restless, craving, ...guest } = each
      const others = Object.entries(butUsual(guest, usualGuest)).filter(
        ([field, value]) => !inRow.includes(field) && value !== true,
      )
      const isAnySo = Object.values(guest).includes(true)
      return [
        ...rowOf(each),
        {
          ...Object.fromEntries(others),
          // What is so of them is one number: see below.
          ...(isAnySo && { is: expect.any(String) as unknown }),
        },
        ...[tired.level, tired.at, tired.rises, tired.falls],
        ...[restless.level, restless.at - tired.at, restless.rises],
        ...(craving
          ? [craving.level, craving.at - tired.at, craving.rises]
          : []),
      ]
    }),
    // Mud is in the room its middle is in, and so is what lies on a floor. What it
    // looks like in a list is tested below.
    mud: expect.any(Array) as unknown,
    // Only what isn't as at first, of what can be done
    fixtures: Object.fromEntries(
      Object.entries(apart.fixtures)
        .map(([id, each]) => [id, butUsual(each, { done: false, work: 0 })])
        .filter(([, each]) => Object.keys(each).length > 0),
    ),
    bins: butUsual(
      apart.bins,
      Object.fromEntries(Object.keys(apart.bins).map((room) => [room, 0])),
    ),
    // Guests have the keys of their rooms, and the rest are on the rack.
    keys: Object.fromEntries(
      Object.entries(apart.keys).filter(
        ([, holder]) => holder !== "rack" && holder.kind === "player",
      ),
    ),
    payments: [],
    doors: Object.fromEntries(
      Object.entries(apart.doors).filter(([, isOpen]) => isOpen),
    ),
    fire: butUsual(apart.fire, { work: 0 }),
    // What isn't there is put away.
    litter: Object.fromEntries(
      Object.entries(apart.litter)
        .filter(([, { kind }]) => kind !== "putAway")
        .map(([id, at]) => {
          if (at.kind !== "floor") return [id, at]
          const { width, height } = thingOf(id)
          // By its room it lies on a floor.
          const { kind: _, ...lying } = at
          void _
          return [
            id,
            {
              ...lying,
              ...inItsRoom(at, middleOf({ ...at, width, height })),
            },
          ]
        }),
    ),
    // No guest of theirs has a dog, the inn hasn't grown, nor has anybody to clean that, and no
    // story has begun.
  } satisfies Record<
    Exclude<keyof typeof there, "dog" | "stories" | "wings" | "cleaners">,
    unknown
  >)
})

it("keeps what is carried, and what was put down in another room, where it is", () => {
  const { width, height } = thingOf("pillow-1")
  const hallway = middleOf(innWorld.rooms.hallway.floors[0])
  const moved = innMovedBy({ x: 1, y: 2 })
  for (const pillow of [
    {
      kind: "floor",
      x: hallway.x - Math.floor(width / 2),
      y: hallway.y - Math.floor(height / 2),
    },
    { kind: "carried", by: "bob" },
  ] as const) {
    const state = { ...game, litter: { ...game.litter, "pillow-1": pillow } }
    expect(readSave(writeSave(state), { world: moved })).toEqual({
      ok: true,
      state: movedInto(innWorld, moved, state),
    })
  }
})

it("keeps nothing of what is put away, which it is again", () => {
  const { litter } = game
  const away = Object.fromEntries(
    Object.keys(litter).map((id) => [id, { kind: "putAway" }] as const),
  )
  const state = { ...game, litter: away }
  const saved = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.state.litter).toEqual({})
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says in one number all that is so of a guest", () => {
  const isSo = { asked: true, sawMouse: true, sawLitter: true } as const
  const state: GameState = {
    ...game,
    guests: game.guests.map((guest) => ({ ...guest, ...isSo })),
  }
  type Saved = ReturnType<typeof savedGame>
  const { guests } = (JSON.parse(writeSave(state)) as Saved).state
  for (const row of guests) {
    for (const field of Object.keys(isSo))
      expect(row[12]).not.toHaveProperty(field)
    expect(row[12]).toHaveProperty("is", expect.any(String))
  }
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says which mud the inspector has noted by where that is among the rest", () => {
  const { x, y } = innWorld.desk
  const lying = { ...CONFIG.mudPatch, work: 0, x, y }
  const mud = [3, 7].map((step) => ({ id: `mud-${step}-gus`, ...lying }))
  // One of them has been mopped up since.
  const noted = ["mud:mud-7-gus", "web:lobby", "mud:mud-1-gus", "mud:mud-3-gus"]
  const inspector = { place: innWorld.desk, seen: ["lobby"], noted }
  const state: GameState = { ...game, mud, inspector }
  const saved = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.state.inspector!.noted).toEqual([
    ...[1, "web:lobby", "mud:mud-1-gus", 0],
  ])
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  for (const wrong of [2, -1, 0.5, null, "3"]) {
    const inspector = { ...saved.state.inspector, noted: [wrong] }
    const text = JSON.stringify({
      ...saved,
      state: { ...saved.state, inspector },
    })
    const isId = typeof wrong === "string"
    expect(readSave(text)).toMatchObject(
      isId ? { ok: true } : { ok: false, problem: "damaged" },
    )
  }
})

it("says of a call that nobody has made yet only when it comes", () => {
  const calls = [
    { at: DAY },
    { at: DAY + HOUR, by: "guest-1", what: "towel" as const },
  ]
  const state = { ...game, phone: { ...game.phone, calls } }
  const saved = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.state.phone.calls).toEqual([
    ...[DAY, [DAY + HOUR, "guest-1", "towel", 0]],
  ])
  // The guest who calls isn't there, but for that it is the same game.
  const known = { ...state, phone: { ...state.phone, calls: [calls[0]] } }
  expect(readSave(writeSave(known))).toEqual({ ok: true, state: known })
})

it("leaves out what is as usual, and has it again", () => {
  type Saved = Readonly<{ state: Readonly<Record<string, unknown>> }>
  const { state } = JSON.parse(writeSave(game)) as Saved
  // What is said of each besides what all have: see above.
  const [walkIn, sleeper] = (state.guests as unknown[][]).map((row) => row[12])
  const usual = ["asked", "moved", "wrong", "looked", "unanswered"]
  for (const field of usual) expect(sleeper).not.toHaveProperty(field)
  for (const field of ["wet", "sinceMud", "waited"])
    expect(sleeper).not.toHaveProperty(field)
  // But what isn't usual is there, also if it is nothing.
  expect(walkIn).toMatchObject({ waited: null })
  expect(state.doors).toEqual({})
  // Of keys, whose guest is in their room, there is nothing to say.
  expect(state.keys).toEqual({})
  expect(readSave(writeSave(game))).toEqual({ ok: true, state: game })

  const [door] = Object.keys(game.doors)
  const other: GameState = {
    ...{ ...game, doors: { ...game.doors, [door]: true } },
    mud: game.mud.map((patch) => ({ ...patch, work: 1 })),
    guests: game.guests.map((guest) => ({
      ...{ ...guest, asked: true, moved: true, looked: 3 },
      ...{ sinceMud: 5, unanswered: 7, waited: 9 },
    })),
  }
  expect(readSave(writeSave(other))).toEqual({ ok: true, state: other })
})

it("has a row for each patch of mud, with what is as for the one before left out", () => {
  const [walkIn, other] = game.guests
  const { lobby, hallway } = innWorld.rooms
  const patchAt = (step: number, by: string, room: typeof lobby): Mud => ({
    ...{ id: `mud-${step}-${by}`, work: 0 },
    ...{ width: CONFIG.mudPatch.width, height: CONFIG.mudPatch.height },
    ...{ x: room.x + 9000, y: room.y + 26000 },
  })
  const mud = [
    // From before the game's first step
    patchAt(-8, walkIn.id, lobby),
    patchAt(7, walkIn.id, lobby),
    { ...patchAt(9, walkIn.id, lobby), work: 3 },
    patchAt(9, other.id, lobby),
    { ...patchAt(30, other.id, hallway), width: 5 },
    { ...patchAt(31, other.id, hallway), id: "mud-01-gus" },
    { ...patchAt(32, other.id, hallway), id: "some mud" },
    patchAt(35, other.id, hallway),
  ]
  const state = { ...game, mud }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: { mud: unknown }
  }
  const [x, y] = [9000, 26000]
  expect(saved.mud).toEqual([
    [-8, x, y, "lobby", walkIn.id, {}],
    [15, x, y],
    [2, x, y, "lobby", walkIn.id, { work: 3 }],
    [0, x, y, "lobby", other.id, {}],
    [21, x, y, "hallway", other.id, { width: 5 }],
    ["mud-01-gus", x, y, "hallway", {}],
    ["some mud", x, y, "hallway", {}],
    [5, x, y],
  ])
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says of what the wind has blown in only which patch of it", () => {
  const mud = blownTo(innWorld, CONFIG).map((place, i): Mud => ({
    ...{ ...CONFIG.mudPatch, ...place, id: `mud-${20 + i}-wind`, work: 0 },
  }))
  const state = { ...game, mud }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: { mud: unknown[] }
  }
  expect(saved.mud.slice(0, 2)).toEqual([
    [20, "wind", 0],
    [1, "wind", 1],
  ])
  const moved = innMovedBy({ x: 1, y: 2 })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
  for (const row of [
    [20, "wind", mud.length],
    [20, "room-1", 0],
    [20, "wind", -1],
  ]) {
    const { state: all, ...rest } = JSON.parse(writeSave(state)) as {
      state: object
    }
    const bad = JSON.stringify({ ...rest, state: { ...all, mud: [row] } })
    expect(readSave(bad)).toMatchObject({ ok: false })
  }
})

it("keeps a key that isn't with the guest of its room, or on the rack without one", () => {
  const [guest] = game.guests.filter(({ room }) => room !== null)
  const room = guest.room!
  const player = { kind: "player", id: "bob" } as const
  // On their way out, with their room to be let again
  const { abed: _, doing: __, ...up } = guest
  void [_, __]
  const leaving: Guest = {
    ...{ ...up, plan: "leave", place: innWorld.desk },
    tired: { ...up.tired, isFalling: false },
  }
  const left = game.guests.map((each) => (each === guest ? leaving : each))
  for (const [guests, holder] of [
    [game.guests, "rack"],
    [game.guests, player],
    [left, "rack"],
    [left, player],
  ] as const) {
    const state = { ...game, guests, keys: { ...game.keys, [room]: holder } }
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  }
})

it("gives back a full inn that nobody cleans, as it was at any time", () => {
  let step = 0
  for (const state of neglectedGame(105)) {
    if (minutesOf(state) >= 2 * DAY) break
    step += 1
    if (step % 1500 !== 0) continue
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  }
})

it("says nothing of a ring while none is down a drain", () => {
  const { state: saved } = JSON.parse(writeSave(game)) as { state: object }
  expect(saved).not.toHaveProperty("ring")
  expect(readSave(writeSave(game))).toEqual({ ok: true, state: game })
})

it("has a row for each payment", () => {
  const paid: Payment = {
    ...{ guest: "gus", room: "room-1", amount: 90, fullPrice: 90 },
    ...{ stars: 4, reasons: ["mouse"], paidAt: 0 },
  }
  const state = { ...game, payments: [paid] }
  const { state: saved } = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.payments).toEqual([["gus", "room-1", 90, 90, 4, ["mouse"], 0]])
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

/** How many cobwebs there are. */
const WEBS = Object.values(innWorld.rooms).flatMap(
  ({ webs = [] }) => webs,
).length

it("has a value for each cobweb and each broken board, once any isn't as at first", () => {
  const rooms = Object.values(innWorld.rooms)
  const webs = rooms.flatMap(({ webs = [] }) => webs.map(({ id }) => id))
  const boards = rooms.flatMap(({ boards = [] }) =>
    boards.filter(isBroken).map(({ id }) => id),
  )
  const [swept, begun] = webs.toSorted()
  const [mended, loose] = boards.toSorted()
  const state: GameState = {
    ...game,
    webs: { [begun]: { work: 5 }, [swept]: { backAt: 3000 } },
    boards: { [loose]: { work: 6 }, [mended]: "mended" },
  }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: Record<"webs" | "boards", unknown[]>
  }
  // When each is back, by the first digits of all, then their second ones, and so on
  const digits = saved.webs.slice(0, -1) as string[]
  for (const each of digits) expect(each).toHaveLength(webs.length)
  const first = digits.map((each) => each[0]).join("")
  expect(Number.parseInt(first, 32)).toBe(3000)
  expect(saved.webs.at(-1)).toEqual({ 1: { work: 5 } })
  expect(saved.boards).toHaveLength(boards.length)
  expect(saved.boards.slice(0, 3)).toEqual([1, { work: 6 }, 0])
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  for (const field of ["webs", "boards"])
    expect(savedGame().state).not.toHaveProperty(field)
})

it("knows which junk is gone, and keeps the work on the rest", () => {
  const cellar = innWorld.rooms[innWorld.cellar!]
  const [begun, ...others] = cellar.junk!
  const gone = Object.fromEntries(others.map(({ id }) => [id, "gone" as const]))
  const state: GameState = {
    ...emptyInn(CONFIG.cellar.opensOn, 12 * HOUR),
    // Where junk was somebody can stand, and is still there afterwards.
    players: [{ id: "ann", place: middleOf(cellar.floors[0]) }],
    junk: { [begun.id]: { work: 7 }, ...gone },
    junkSpent: { wood: 3, metal: 1, paid: 2 },
  }
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  for (const field of ["junk", "junkSpent"])
    expect(savedGame().state).not.toHaveProperty(field)
})

it("has only the time of a call of which nothing else is known yet", () => {
  const calls = [
    { at: 700, by: game.guests[0].id, what: "towel" as const },
    { at: 800 },
  ]
  const state = { ...game, phone: { ...game.phone, day: 0, calls } }
  const { state: saved } = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.phone.calls[1]).toBe(800)
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says nothing of bags and towels while there are none about", () => {
  const { state: saved } = JSON.parse(writeSave(game)) as { state: object }
  expect(saved).not.toHaveProperty("bags")
  expect(saved).not.toHaveProperty("towels")
  expect(readSave(writeSave(game))).toEqual({ ok: true, state: game })
})

it("keeps a towel from the closet as it keeps a bag", () => {
  const { width, height } = CONFIG.towel.size
  // Over the edge of the room, which its middle is in
  const { x, y } = innWorld.rooms.hallway.floors[0]
  const lying = { kind: "floor", x: x - width / 2 + 1, y } as const
  const towels = { ...towelsOf("ann", "bob"), "towel-1": aTowel(lying) }
  const state = { ...game, towels }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: GameState
  }
  expect(saved.towels["towel-1"]).toEqual({
    ...inItsRoom(lying, middleOf({ ...lying, width, height })),
    ...{ is: "clean", count: 1 },
  })
  const moved = innMovedBy({ x: 1, y: 2 })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
})

it("keeps luggage as it keeps a bag, and says nothing of it while there is none", () => {
  const { state: none } = JSON.parse(writeSave(game)) as { state: object }
  expect(none).not.toHaveProperty("luggage")
  const from = CONFIG.luggage.fromDay
  const later = emptyInn(from, 12 * HOUR)
  const [guest] = game.guests
  const owner = {
    ...guest,
    id: "guest-1",
    cameLater: true as const,
    cameOn: from,
  }
  const { x, y } = innWorld.luggage!.area
  const luggage = {
    "suitcase-1-guest-1": { kind: "floor", x, y },
    "holdall-2-guest-1": { kind: "carried", by: "ann" },
  } as const
  const state: GameState = {
    ...{ ...later, luggage, arrivals: { day: from, came: 1, due: [] } },
    guests: [{ ...owner, checksOut: from + 1 }],
  }
  const { state: saved } = JSON.parse(writeSave(state)) as { state: GameState }
  const { width, height } = CONFIG.luggage.sizes.suitcase
  const at = inItsRoom({ x, y }, middleOf({ x, y, width, height }))
  expect(saved.luggage).toEqual({
    "guest-1": [
      ["s1", at.room, at.x, at.y],
      ["h2", { kind: "carried", by: "ann" }],
    ],
  })
  const moved = innMovedBy({ x: 1, y: 2 })
  const read = readSave(writeSave(state), { world: moved })
  expect(read.ok && read.state.luggage).toEqual(
    movedInto(innWorld, moved, state).luggage,
  )
})

it("keeps what is so of a guest, however much else can be", () => {
  const [guest, ...others] = game.guests
  const all = { moved: true, goodParty: true, madePeace: true } as const
  const state = { ...game, guests: [{ ...guest, ...all }, ...others] }
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("keeps cobwebs that are back at very different times", () => {
  const webs = Object.values(innWorld.rooms).flatMap(({ webs = [] }) => webs)
  const swept = Object.fromEntries(
    webs.slice(1).map(({ id }, i) => [id, { backAt: 500 + i ** 4 }]),
  )
  const state: GameState = { ...game, webs: swept }
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("has a row for each call: when it comes, and who wants what once that is known", () => {
  const [one, two, three] = game.guests.map(({ id }) => id)
  const calls = [
    ...[{ at: 400 }, { at: 410, by: one, what: "towel" }],
    ...[{ at: 420, by: two, what: "bin", missed: 1 }],
    { at: 430, by: three, what: "coffee", envies: "room-2" },
  ] as GameState["phone"]["calls"]
  const state = { ...game, phone: { ...game.phone, calls } }
  const { state: saved } = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.phone.calls).toEqual([
    ...[400, [410, one, "towel", 0], [420, two, "bin", 1]],
    [430, three, "coffee", 0, "room-2"],
  ])
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("has a row for each who came by bus, with what only some have at its end", () => {
  const { bus } = stopBus(innWorld, game, CONFIG)
  const [first, second, ...others] = bus!.riders
  const says = { line: "busFindsOne", since: 3 } as const
  const goes = { ...first, does: "goes", room: "room-1", says } as const
  const { says: _, ...waits } = { ...second, place: innWorld.desk }
  void _
  const riders = [goes, waits, ...others]
  const state: GameState = { ...game, bus: { ...bus!, riders } }
  const { state: saved } = JSON.parse(writeSave(state)) as { state: GameState }
  const [one, two] = [goes, waits].map(({ place }) => inItsRoom(place))
  expect(saved.bus!.riders.slice(0, 2)).toEqual([
    [
      ...[goes.id, goes.look, one.room, one.x, one.y, "goes", goes.since],
      { room: "room-1", says },
    ],
    [waits.id, waits.look, two.room, two.x, two.y, "waits", waits.since],
  ])
  const moved = innMovedBy({ x: 1, y: 2 })
  const read = readSave(writeSave(state), { world: moved })
  expect(read.ok && read.state.bus!.riders.map(({ id }) => id)).toEqual(
    riders.map(({ id }) => id),
  )
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("keeps Sally in the same spot of the room she is in", () => {
  const day = CONFIG.maid.firstDay
  const from = day * DAY + CONFIG.maid.comes.from
  const now = at(createGame(innWorld, { seed: 1, players: ["ann"] }), from)
  const here = { place: innWorld.smokingSpot! }
  const shift = { from, until: from + 60 }
  const state = { ...now, maid: { random: 1, day, shift, here } }
  const moved = innMovedBy({ x: 1, y: 2 })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
})

it("keeps a bag in the same spot of the room it lies in, or in the same hands", () => {
  const { width, height } = CONFIG.bagSize
  const hallway = middleOf(innWorld.rooms.hallway.floors[0])
  const lying = {
    kind: "floor",
    x: hallway.x - Math.floor(width / 2),
    y: hallway.y - Math.floor(height / 2),
  } as const
  const bags = {
    "bag-room-1-40": lying,
    "bag-room-3-9": { kind: "carried", by: "bob" },
  } as const
  const state = { ...game, step: 90, bags }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: GameState
  }
  expect(saved.bags["bag-room-1-40"]).toEqual(
    inItsRoom(lying, middleOf({ ...lying, width, height })),
  )
  const moved = innMovedBy({ x: 1, y: 2 })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
})

it("keeps a big bag where its middle is, as large as it is", () => {
  // Where a smaller one's middle would be in the room beside this
  const { width, height } = CONFIG.bigBagSize
  const { x, y } = innWorld.rooms.hallway.floors[0]
  const lying = { kind: "floor", x: x - width / 2 + 1, y } as const
  const bags = { "big-bag-supply-closet-40": lying }
  const state = { ...game, step: 90, bags }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: GameState
  }
  expect(saved.bags["big-bag-supply-closet-40"]).toEqual(
    inItsRoom(lying, middleOf({ ...lying, width, height })),
  )
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("keeps which rooms are closed, and says nothing of it while none is", () => {
  // None that is kept for somebody
  const free = Object.entries(innWorld.guestRooms).flatMap(
    ([room, { reservedOn }]) => (reservedOn === undefined ? [room] : []),
  )
  const [first, , third] = free
  const state = {
    ...{ ...game, guests: game.guests.filter(({ room }) => room === null) },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    closedRooms: [first, third],
  } satisfies GameState
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  expect(savedGame().state).not.toHaveProperty("closedRooms")
  const saved = JSON.parse(writeSave(state)) as { state: object }
  expect(saved.state).toHaveProperty("closedRooms", [first, third])
})

it("keeps when the storm got into a room, and says nothing of it until it has", () => {
  const [room] = Object.keys(innWorld.guestRooms)
  const state = { ...game, stormHit: { [room]: game.step } }
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  expect(savedGame().state).not.toHaveProperty("stormHit")
  const saved = JSON.parse(writeSave(state)) as { state: object }
  expect(saved.state).toHaveProperty("stormHit", state.stormHit)
})

it("says on which day a repaired room is open again, once any is paid for", () => {
  const room = Object.keys(innWorld.guestRooms).find((each) =>
    game.guests.every((guest) => guest.room !== each),
  )!
  const state = {
    ...{ ...game, closedRooms: [room], stormHit: { [room]: game.step } },
    reopensOn: { [room]: todayOf(game, CONFIG) + 1 },
  }
  expect(savedGame().state).not.toHaveProperty("reopensOn")
  const saved = JSON.parse(writeSave(state)) as { state: unknown }
  expect(saved.state).toHaveProperty("reopensOn", state.reopensOn)
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says what the inn has bought, once it has", () => {
  const state: GameState = { ...game, innOwns: ["bigCoffeeMachine"] }
  expect(savedGame().state).not.toHaveProperty("innOwns")
  const saved = JSON.parse(writeSave(state)) as { state: unknown }
  expect(saved.state).toHaveProperty("innOwns", state.innOwns)
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says what was agreed on with Sally, once anything has been", () => {
  const { firstDay } = CONFIG.maid
  const evening = emptyInn(firstDay + 1, 21 * HOUR)
  const state: GameState = {
    ...evening,
    extras: { fullDays: [firstDay + 1], coffeeBreaks: [firstDay + 2] },
  }
  expect(savedGame().state).not.toHaveProperty("extras")
  const saved = JSON.parse(writeSave(state)) as { state: unknown }
  expect(saved.state).toHaveProperty("extras", state.extras)
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says how full the big can is, and nothing of it while it is empty", () => {
  const savedOf = (state: GameState) =>
    (JSON.parse(writeSave(state)) as { state: object }).state
  expect(savedOf(game)).not.toHaveProperty("cans")
  const full = { ...game, cans: { "supply-closet": CONFIG.canHolds } }
  expect(savedOf(full)).toMatchObject({ cans: full.cans })
  for (const state of [game, full])
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("says how full the big bin is, and how many bags a big one has in it", () => {
  const lying = {
    kind: "floor",
    ...innWorld.rooms.street.markers["front-door"],
  }
  const state = {
    ...{ ...game, step: 90, dumpsters: { street: 3 } },
    bags: { "big-bag-supply-closet-40": { ...lying, count: 4 } },
  } as GameState
  const saved = (JSON.parse(writeSave(state)) as { state: object }).state
  expect(saved).toHaveProperty("dumpsters", state.dumpsters)
  const empty = (JSON.parse(writeSave(game)) as { state: object }).state
  expect(empty).not.toHaveProperty("dumpsters")
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

describe("a game read back into an inn whose rooms have all moved", () => {
  const moved = innMovedBy({ x: 1, y: 1 })
  const alone = playAlone().history.find((state) => state.mud.length > 0)!

  it.each([
    ["alone", alone],
    ["together, in different rooms", apart],
  ])(
    "has everybody and all mud in the same spot of the same room, %s",
    (_, state) => {
      expect(readSave(writeSave(state), { world: moved })).toEqual({
        ok: true,
        state: movedInto(innWorld, moved, state),
      })
    },
  )
})

it("keeps mud in the room its middle is in, which may not be its corner's", () => {
  const door = innWorld.rooms.lobby.doors.find(
    ({ to }) => to.room === "hallway",
  )!
  const doorway = door.doorway!
  const { width, height } = CONFIG.mudPatch
  // Its corner just on the hallway's half of the doorway, its middle on the lobby's
  const mud = {
    ...{ id: "mud-1", width, height, work: 0 },
    x: doorway.x + doorway.width / 2 - 1,
    y: doorway.y + doorway.height / 2,
  }
  expect(roomAt(innWorld, mud)).toBe("hallway")
  expect(roomAt(innWorld, middleOf(mud))).toBe("lobby")
  const state = {
    ...game,
    doors: { ...game.doors, [door.id]: true },
    mud: [mud],
  }
  const at = innPlan.rooms.lobby.at
  const moved = innWith({ lobby: { ...at, y: at.y + 100 } })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
})

it("gives back which game it is, if it says so in a text that can be one", () => {
  const text = writeSave(game, { game: G1 })
  expect(readSave(text)).toStrictEqual({ ok: true, state: game, game: G1 })
  expect(readSave(writeSave(game))).toStrictEqual({ ok: true, state: game })
  for (const other of [5, "", null, "x".repeat(65), [G1], "G1", "g".repeat(24)])
    expect(readSave(saveWith({ game: other }))).toStrictEqual({
      ...{ ok: true, state: game },
    })
})

it.each([
  ["nothing", "null"],
  ["a number", "5"],
  ["a text", '"version"'],
  ["a list", "[]"],
  ["an empty record", "{}"],
  ["a game by itself", JSON.stringify(game)],
  ["a save without a version", saveWith({ version: undefined })],
  ["a version that is text", saveWith({ version: "1" })],
  ["a version before the first", saveWith({ version: 0 })],
  ["half a version", saveWith({ version: 1.5 })],
])("takes other JSON for no save: %s", (_, text) =>
  expect(readSave(text)).toEqual({ ok: false, problem: "notASave" }),
)

it.each([
  // The last before things were carried
  5,
  // The last before bins
  6,
  // The last before bags
  7,
  // The last before the street
  8,
  // The last before the towel rails
  9,
  // The last before talking on the move
  10,
  // The last before the supply closet
  11,
  // The last before Room 3
  12,
  // The last before Rooms 4 and 5
  13,
  // The last before guests waited for their turn to talk
  14,
  // The last before the coffee machine
  15,
  // The last before the rooms were numbered from the lobby
  16,
  // The last before guests lost their patience
  17,
  // The last before people slept in the rooms as a game starts
  18,
  // The last before guests went to bed
  19,
  // The last before guests had a day to check out
  20,
  // The last before noise woke guests
  21,
  // The last before guest rooms had a desk
  22,
  // The last before guests woke in the morning
  23,
  // The last before they got up
  24,
  // The last before a room leaked
  25,
  // The last before guests checked out
  26,
  // The last before guests went out for a while
  27,
  // The last before guests said how they feel in passing
  28,
  // The last before guests called on the phone
  29,
  // The last before players brought towels
  30,
  // The last before mud was quick to mop up
  31,
  // The last before players said something kind
  32,
  // The last before guests were angry at who walks in on them
  33,
  // The last before the rooms of guests who are out were made up
  34,
  // The last before mud was seldom left in the hallway
  35,
  // The last before towels from the closet could be put down
  36,
  // The last before the report told of bins
  37,
  // The last before guests got tired
  39,
  // The last before who comes home from a party sang
  41,
  // The last before guests sat in the lobby
  42,
  // The last before some worked there
  43,
  // The last before they fetched coffee
  44,
  // The last before they wanted to get out of their room
  45,
  // The last before blocked toilets, and while mud was quick to mop up
  46,
  // Of two lines of work at once, each with some of what is in the next
  47,
  48,
  49,
  50,
  51,
  52,
  53,
  // The last before the mortgage
  54,
  // The last before the shop
  55,
  // The last before coffee was made every morning, and before the big can in the
  // supply closet
  56,
  // The last before beds were stripped
  57,
  // The last before towels were in the wash
  58,
  // The last with either the linen of beds or the big can, but not both
  59,
  // The last before guests left books and shoes about
  60,
  // The last before the standard rooms were small, the closet had a washer, and Sally
  // was paid
  61,
  // The last without one of these, in one branch or another: linen that is washed and
  // dried, cobwebs that can be swept, floorboards that can be repaired, and Sally, who
  // comes in, works and can be talked to
  ...[62, 63, 64, 65, 66],
  // The last before the power could go out, and the leak became a mouse
  67,
  // The last in which those who come in by day come at other times
  68,
  // The last in which the wind waits for nobody
  69,
  // The last before the goose
  70,
  // The last before guests who were promised a room left in the end
  71,
  // The last in which nobody waited at the desk for the reserved room
  73,
  // The last in which nobody new came in after the first day
  75,
  // The last in which all paid the full price, whatever their stars
  76,
  // The last in which the bank didn't write
  77,
  // The last in which every room was open
  78,
  // The last in which the storm got into no room
  79,
  // The last in which no closed room could be repaired
  80,
  // The last in which coffee lasted all day
  81,
  // The last in which the shop had nothing for the inn but repairs
  82,
  // The last in which Sally worked no full days
  83,
  // The last in which she had no coffee
  84,
  // The last with all that guests have ever paid, one by one
  85,
  // The last with the name of each cobweb that was swept
  86,
  // The last in which guests had no luggage
  87,
  // The last in which who came in dry said that they were soaked
  88,
  // The last in which nobody had a basket
  89,
  // The last in which no guest had cookies or bathrobes
  90,
  // The last in which no door shut itself
  91,
  // The last in which nothing went wrong by chance
  92,
  // The last in which nobody phoned for a room for tomorrow, there was nobody else to
  // hire and no kitchen to buy, and with a name for each thing that is so of a guest
  93,
  // The last with a mouse of its own, and not a list of what later days bring
  94,
  // The last without a cellar, in which repairs cost money alone
  95,
])("refuses a save of version %i", (version) => {
  expect(SAVE_VERSION).toBe(96)
  expect(readSave(saveWith({ version }))).toEqual({
    ok: false,
    problem: "older",
  })
})

it("leaves a save of a newer version of the game alone", () => {
  const text = saveWith({ version: SAVE_VERSION + 1 })
  expect(readSave(text)).toEqual({ ok: false, problem: "newer" })
})

it.each<[string, object]>([
  ["no game", { state: undefined }],
  ["a game that is nothing", { state: null }],
  ["a field missing", { state: { ...savedGame().state, step: undefined } }],
  [
    "a field it doesn't know",
    { state: { ...savedGame().state, weather: "rain" } },
  ],
  ["a value out of range", { state: { ...savedGame().state, step: -1 } }],
  [
    "a key held by nobody here",
    {
      state: {
        ...savedGame().state,
        keys: { "room-3": { kind: "player", id: "eve" } },
      },
    },
  ],
  [
    "somebody in a room this inn hasn't",
    {
      state: {
        ...savedGame().state,
        players: [{ id: "ann", place: { room: "attic", x: 0, y: 0 } }],
      },
    },
  ],
  ...[null, "0", 0.5].map((x): [string, object] => [
    `somebody at ${JSON.stringify(x)} across their room`,
    {
      state: {
        ...savedGame().state,
        players: [{ id: "ann", place: { room: "lobby", x, y: x } }],
      },
    },
  ]),
  ...[undefined, [], [0, 0, 60, 170], ["0", 0, 60, 170, 0, 0, 200]].map(
    (meters): [string, object] => {
      const { state } = savedGame()
      const guests = state.guests.map((row) => [
        ...row.slice(0, 13),
        ...(meters ?? []),
      ])
      return [
        `guests whose meters are ${JSON.stringify(meters)}`,
        { state: { ...state, guests } },
      ]
    },
  ),
  ...Object.entries({
    guests: [
      ...[undefined, null, 5, "guests", {}, [null], [5], [{}], [[]]],
      // Nobody has a room of that name.
      [savedGame().state.guests[0].with(9, "attic")],
      [savedGame().state.guests[0].with(12, null)],
      [savedGame().state.guests[0].with(12, ["wet"])],
      [savedGame().state.guests[0].with(12, { plan: "wait" })],
      // What is so of them is one whole number, of things that can be.
      ...[null, 1, "0", "-1", "0.5", "wet", `1${"0".repeat(40)}`, true].map(
        (is) => [savedGame().state.guests[0].with(12, { is })],
      ),
    ],
    mud: [
      ...[undefined, null, {}, [null], [5], [{}], [[]]],
      // As the one before, but there is none
      [[5, 9000, 26000]],
      [[0.5, 9000, 26000, "lobby", "gus", {}]],
      [["5", 9000]],
      [[null, 9000, 26000, "lobby", "gus", {}]],
      [[5, 9000, 26000, "lobby", null, {}]],
      [[5, 9000, 26000, "lobby", "gus"]],
      [[5, 9000, 26000, "lobby", "gus", null]],
      [[5, 9000, 26000, "lobby", "gus", { id: "mud-1" }]],
      [["mud-1", 9000, 26000, "lobby", "gus", {}, 1]],
      [[5, "9000", 26000, "lobby", "gus", {}]],
    ],
    fixtures: [
      ...[undefined, null, [], 5, { oven: { done: true } }],
      ...[{ "bed-1": null }, { "bed-1": 5 }, { "bed-1": { work: -1 } }],
    ],
    webs: [
      ...[null, {}, 5, [null], [-1], ["3000"], [{ work: -1 }]],
      [{ 0: { work: -1 } }],
      ["-".repeat(WEBS)],
      ["0".repeat(WEBS + 1)],
    ],
    choir: [null, 5, [], {}, [[1, 2, 0, 0, 0, 0]], [[1, 2, 0, 0, 0, 0], []]],
    luggage: [
      ...[null, [], 5, { gus: 5 }, { gus: [[]] }, { gus: [["s1"]] }],
      ...[{ gus: [["x1", "lobby", 1, 1]] }, { gus: [["s1", "lobby", 1]] }],
    ],
    oldKeys: [null, {}, 5, [5], [["lobby", 1, 1]]],
    numbers: [null, {}, 5, [5], [["attic", 1, 1]]],
    phone: [null, 5, {}, { calls: [["0", "gus"]] }],
    bus: [null, 5, {}, { riders: [5] }, { riders: [["rider-1"]] }],
    boards: [null, {}, 5, [null], [2], ["gone"], [{ work: -1 }]],
    junk: [null, {}, 5, [null], [2], ["mended"], [{ work: -1 }]],
    bins: [undefined, null, [], 5, { "room-1": null }, { attic: 1 }],
    cans: [null, [], 5, { "supply-closet": null }, { "room-1": 1 }],
    dumpsters: [null, [], 5, { street: null }, { "room-1": 1 }],
    keys: [undefined, null, [], 5, { "room-1": null }, { attic: "rack" }],
    payments: [
      ...[undefined, null, {}, [null], [5], [{}], [[]]],
      [["gus", "room-1", 90, 90, 4]],
      [["gus", "room-1", 90, 90, 4, 0, 0]],
    ],
  }).flatMap(([field, all]) =>
    all.map((is): [string, object] => [
      `${field} that are ${JSON.stringify(is)}`,
      { state: { ...savedGame().state, [field]: is } },
    ]),
  ),
])("refuses a save with %s as damaged", (_, change) =>
  expect(readSave(saveWith(change))).toEqual({ ok: false, problem: "damaged" }),
)

it("doesn't even look at a text that is longer than any save", () => {
  // Spaces at the end of JSON mean nothing.
  const longest = writeSave(game).padEnd(LONGEST_SAVE)
  expect(readSave(longest)).toEqual({ ok: true, state: game })
  const tooLong = { ok: false, problem: "tooLong" }
  expect(readSave(`${longest} `)).toEqual(tooLong)
})

it("refuses a save of any older version, as old saves don't open", () => {
  const older = Array.from({ length: SAVE_VERSION - 1 }, (_, at) => at + 1)
  expect(older).not.toHaveLength(0)
  for (const version of older) {
    expect(readSave(saveWith({ version }))).toEqual({
      ok: false,
      problem: "older",
    })
  }
})

it("says nothing of the bins that are empty, and has them all the same", () => {
  const rooms = Object.keys(
    createGame(innWorld, { seed: 1, players: ["ann"] }).bins,
  )
  const [full, ...others] = rooms
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  const bins = {
    ...Object.fromEntries(others.map((room) => [room, 0])),
    [full]: 2,
  }
  const text = writeSave({ ...game, bins })
  expect(JSON.parse(text).state.bins).toEqual({ [full]: 2 })
  const read = readSave(text)
  expect(read.ok && read.state.bins).toEqual(bins)
})

it("says nothing of work that nobody has begun, and has none again", () => {
  const { fixtures } = game
  const [begun, ...others] = Object.keys(fixtures)
  const state: GameState = {
    ...game,
    fixtures: {
      ...Object.fromEntries(others.map((id) => [id, { done: true, work: 0 }])),
      [begun]: { done: false, work: 3 },
    },
  }
  const saved = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.state.fixtures[begun]).toEqual({ work: 3 })
  expect(saved.state.fixtures[others[0]]).toEqual({ done: true })
  expect(saved.state.fire).toEqual({ fed: state.fire.fed })
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

describe("a save from before a guest was told yes or no", () => {
  /** What players said then, which named a room, or none. */
  const OLD = [
    { choice: "offerRoom5" },
    { choice: "offerRoom", room: "room-2" },
    { choice: "offerMaster" },
    { choice: "letThemChoose" },
  ]
  const { replySteps } = CONFIG
  const [ann, bob] = game.players
  const [guest] = game.guests

  it.each(OLD)("has the player say yes in place of %o", (old) => {
    const since = game.step
    const talk = { guest: guest.id, since: since + replySteps }
    const saying = (said: object, line: string) => ({
      ...game,
      players: [{ ...ann, talk: { ...talk, line }, said }, bob],
    })
    // Lines that nobody says any more are there to be heard out.
    for (const line of ["willWait", "willWaitLonger", "choosesMaster"]) {
      const before = saying({ ...old, since }, line) as GameState
      expect(readSave(writeSave(before))).toEqual({
        ok: true,
        state: saying({ choice: "weHaveRoom", since }, line),
      })
    }
  })

  it("has who complained be found another room in place of the one that was named", () => {
    const since = game.step
    const saying = (more: object) => ({
      ...game,
      players: [
        { ...ann, said: { choice: "offerOther", since, ...more } },
        bob,
      ],
    })
    const before = saying({ room: "room-2" }) as GameState
    expect(readSave(writeSave(before))).toEqual({ ok: true, state: saying({}) })
  })

  it("is no save if it only looks like one", () => {
    const { state } = savedGame()
    for (const players of [null, 5, [null], [{ said: 5 }], [{ said: {} }]])
      expect(readSave(saveWith({ state: { ...state, players } }))).toEqual({
        ok: false,
        problem: "damaged",
      })
  })
})
