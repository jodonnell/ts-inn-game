import { brokenIn } from "@/src/sim/boards"
import { junkOf } from "@/src/sim/junk"
import { bucketIdsOf } from "@/src/sim/buckets"
import { cartAtHome, cartOnFloor } from "@/src/sim/cart"
import { isAsleep, isInSeat, isOffFeet } from "@/src/sim/beds"
import { isMudPatch } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { perCourse } from "@/src/sim/recipes"
import { untouchedDoors } from "@/src/sim/doors"
import { NO_EXTRAS } from "@/src/sim/extras"
import { leakSpots, puddlesUnder } from "@/src/sim/leaks"
import { bagSizeOf, thingOf } from "@/src/sim/litter"
import { roomOfWater } from "@/src/sim/erupting"
import { foamSpotsOf } from "@/src/sim/foam"
import { puddleSpots } from "@/src/sim/geyser"
import { isLooseGoose } from "@/src/sim/goose"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { luggageSizeOf, pieceOf } from "@/src/sim/luggage"
import { isLoose } from "@/src/sim/mice"
import { numberIdOf } from "@/src/sim/numbers"
import { OLD_KEYS } from "@/src/sim/oldKeys"
import { isWithin } from "@/src/sim/reach"
import { seatWith } from "@/src/sim/seats"
import type {
  AlarmClock,
  Choir,
  Call,
  Fighter,
  FixtureState,
  GameState,
  Guest,
  Hen,
  Inspection,
  Loose,
  Luggage,
  Mud,
  Payment,
  Singer,
  Rider,
  Snowball,
  Whereabouts,
} from "@/src/sim/state"
import { BEAT_IDS, type Stories } from "@/src/sim/stories/memory"
import { firstLaundry } from "@/src/sim/state"
import { alikeIn } from "@/src/sim/stormIn"
import { isStuckIn } from "@/src/sim/walking"
import { blownTo, WIND } from "@/src/sim/wind"
import {
  findRoom,
  middleOf,
  roomAt,
  type Place,
  type RoomMap,
  type World,
} from "@/src/sim/world"

/*
 * A save keeps places by room: the room something is in, and where in it from
 * the room's top left corner. So a game goes on in the same spot of the same
 * room, wherever the room is in the inn by then.
 */

/** A place as a save keeps it. */
export type RoomPlace = Readonly<{ room: string; x: number; y: number }>

type Placed = Readonly<{ place: RoomPlace }>

/** A place by its room, which is the one `at` is in. */
const byRoom = (world: World, place: Place, at: Place = place): RoomPlace => {
  const room = roomAt(world, at)
  const corner = world.rooms[room]
  return { room, x: place.x - corner.x, y: place.y - corner.y }
}

/** The size of something that lay on a floor at first. */
const sizeOf = (world: World, id: string) => {
  const { width, height } = thingOf(world, id).thing
  return { width, height }
}

/** Each thing, with what lies on a floor as `place` has it: a room says that it does. */
const withThingsPlaced = (
  things: Readonly<Record<string, Whereabouts>>,
  place: (id: string, lying: Place) => RoomPlace,
) =>
  Object.fromEntries(
    Object.entries(things).map(([id, at]) => [
      id,
      at.kind === "floor" ? place(id, at) : at,
    ]),
  )

/** Bags, towels or cups, each of a size, by the room it lies in. */
const looseByRoom = (
  world: World,
  loose: Readonly<Record<string, Loose | Luggage>>,
  sizeOf: (id: string) => Readonly<{ width: number; height: number }>,
) =>
  withThingsPlaced(loose, (id, lying) =>
    byRoom(world, lying, middleOf({ ...lying, ...sizeOf(id) })),
  )

/*
 * Of luggage, old keys and the numbers of rooms there can be some twenty at once. So each
 * is a row in a save: the room it lies in and where in it, or who else has it.
 */
type ThingRow = readonly unknown[]

const toRow = (at: RoomPlace | Whereabouts): ThingRow =>
  "room" in at ? [at.room, at.x, at.y] : [at]

const ofRow = (row: unknown): unknown => {
  const [room, x, y] = asList(row, 1, 3)
  return x === undefined && y === undefined ? room : { room, x, y }
}

/** The row of each of these, in their order, or 0 for one that isn't there. */
const rowsInOrder = (
  ids: readonly string[],
  things: Readonly<Record<string, RoomPlace | Whereabouts>>,
) =>
  Object.keys(things).length > 0
    ? ids.map((id) => (Object.hasOwn(things, id) ? toRow(things[id]) : 0))
    : undefined

/** The numbers of all guest rooms, by their ids. */
const numbersOf = ({ guestRooms }: World) =>
  Object.keys(guestRooms).sort().map(numberIdOf)

/** The luggage of each guest who has any, by their id: each piece is `h1` or `s2`, and its row. */
const luggageToSave = (
  luggage: Readonly<Record<string, RoomPlace | Whereabouts>>,
) =>
  Object.entries(luggage).reduce<Record<string, ThingRow[]>>(
    (all, [id, at]) => {
      const { kind, number, owner } = pieceOf(id)!
      const piece = [`${kind[0]}${number}`, ...toRow(at)]
      return { ...all, [owner]: [...(all[owner] ?? []), piece] }
    },
    {},
  )

/** The same pieces again, by their ids. */
const luggageOfSave = (saved: unknown) =>
  Object.fromEntries(
    Object.entries(asRecord(saved === undefined ? {} : saved)).flatMap(
      ([owner, pieces]) =>
        asList(pieces).map((each) => {
          const [piece, ...row] = asList(each, 2, 4)
          const [, kind, number] =
            /^([hs])([1-9]\d*)$/.exec(String(piece)) ?? []
          if (kind === undefined) throw new Error("No luggage")
          const id = `${kind === "h" ? "holdall" : "suitcase"}-${number}-${owner}`
          return [id, ofRow(row)]
        }),
    ),
  )

/** A call as when it comes, or, once that is known, who calls for what, and all else. */
const callToRow = ({ at, by, what, missed, envies }: Call) =>
  by === undefined
    ? at
    : [at, by, what, missed ?? 0, ...(envies ? [envies] : [])]

const callOfRow = (saved: unknown) => {
  if (typeof saved === "number") return { at: saved }
  const [at, by, what, missed, envies] = asList(saved, 4, 5)
  return {
    ...{ at, by, what },
    ...(missed !== 0 && { missed }),
    ...(envies !== undefined && { envies }),
  }
}

const phoneOfSave = (saved: unknown) => {
  const phone = asRecord(saved)
  return { ...phone, calls: asList(phone.calls).map(callOfRow) }
}

/** Without what is where it belongs, as most things are: that keeps codes short. */
const notPutAway = (litter: GameState["litter"]) =>
  Object.fromEntries(
    Object.entries(litter).filter(([, { kind }]) => kind !== "putAway"),
  )

/** All things of this inn, put away. */
const allPutAway = ({ rooms }: World): GameState["litter"] =>
  Object.fromEntries(
    Object.values(rooms).flatMap(({ litter }) =>
      litter.map(({ id }) => [id, { kind: "putAway" }]),
    ),
  )

/** What JSON leaves out if there is nothing in it, which keeps codes short too. */
const orNothing = <T extends object>(things: T): T | undefined =>
  Object.keys(things).length > 0 ? things : undefined

/** What is so for most guests most of the time. */
const USUAL_GUEST = {
  ...{ asked: false, moved: false, wrong: null, looked: 0 },
  ...{ wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
} satisfies Partial<Guest>

/** What is so for the fire while nobody puts wood on it. */
const NOT_BEGUN = { work: 0 }

/**
 * What went wrong on later days, with each event as its number in their list, as a long game
 * has seen them all. A beat of a story isn't in that, and goes by its name.
 */
const troublesByNumber = ({ due, seen, ...rest }: GameState["troubles"]) => {
  const numberOf = (event: string) => {
    const number = LATER_EVENTS.findIndex(({ id }) => id === event)
    return number < 0 ? event : number
  }
  return {
    ...rest,
    due: orNothing(due.map(({ id, at }) => [numberOf(id), at])),
    seen: orNothing(seen.map(numberOf)),
  }
}

const troublesOfNumbers = (data: unknown) => {
  const { due = [], seen = [], ...rest } = asRecord(data)
  const idOf = (saved: unknown) => {
    if (BEAT_IDS.some((id) => id === saved)) return String(saved)
    const event = LATER_EVENTS[Number(saved)]
    if (!event) throw new Error(`No event has the number ${String(saved)}`)
    return event.id
  }
  return {
    ...rest,
    due: asList(due).map((each) => {
      const [event, at] = asList(each, 2)
      return { id: idOf(event), at }
    }),
    seen: asList(seen).map(idOf),
  }
}

/** The stories, with each beat in a row, as they stay for good. */
const storiesToRows = (world: World, { beats, cast, ...rest }: Stories) => ({
  ...rest,
  ...(cast && {
    cast: cast.map((each) => withPlaces(each, (place) => byRoom(world, place))),
  }),
  beats: beats.map(({ beat, day, did, over }) => [
    ...[beat, day, over ? 1 : 0],
    ...did,
  ]),
})

const storiesOfRows = (
  world: World,
  data: unknown,
  withPlace: (each: Placed) => unknown,
) => {
  const { beats, cast, ...rest } = asRecord(data)
  return {
    ...rest,
    ...(cast !== undefined && {
      cast: asList(cast).map((each) => {
        // Who sits is in their seat, where nobody stands.
        const { seat } = asRecord(each)
        return seat === undefined
          ? withPlace(each as Placed)
          : {
              ...(each as Placed),
              place: inSeat(world, seat, (each as Placed).place),
            }
      }),
    }),
    beats: asList(beats).map((row) => {
      const [beat, day, over, ...did] = asList(row)
      return { beat, day, did, ...(over === 1 && { over: true }) }
    }),
  }
}

/** The fields of an inspection, in the order a save has them in. */
const INSPECTION_ROW = Object.keys({
  ...{ day: 0, at: 0, fine: 0, found: 0 },
} satisfies Record<keyof Inspection, 0>) as (keyof Inspection)[]

/** What is so for most mud. */
const USUAL_MUD = { ...CONFIG.mudPatch, work: 0 } satisfies Partial<Mud>

/**
 * Without what is as usual, which a save says nothing of. What could be, but isn't,
 * comes first, so that the same game is always written the same.
 */
const butUsual = <T extends object>(each: T, usual: Partial<T>): Partial<T> => {
  const all = { ...usual, ...each }
  return Object.fromEntries(
    Object.entries(all).filter(
      ([field, value]) =>
        !Object.hasOwn(usual, field) || value !== usual[field as keyof T],
    ),
  ) as Partial<T>
}

/** What is so for a fixture that nothing has been done to. */
const USUAL_FIXTURE = { done: false, work: 0 } satisfies FixtureState

/** Throws for what isn't a record, as what a save should have one of may be anything. */
const asRecord = (data: unknown): Readonly<Record<string, unknown>> => {
  if (typeof data !== "object" || data === null || Array.isArray(data))
    throw new Error("No record")
  return data as Readonly<Record<string, unknown>>
}

/** The same for a list, of so many things if it says how many. */
const asList = (data: unknown, ...lengths: number[]): readonly unknown[] => {
  if (!Array.isArray(data)) throw new Error("No list")
  if (lengths.length > 0 && !lengths.includes(data.length))
    throw new Error(`Not so many: ${data.length}`)
  return data as readonly unknown[]
}

/** All else that is said of something. It throws if that has a field that is said elsewhere. */
const othersIn = (data: unknown, elsewhere: readonly string[]) => {
  const others = asRecord(data)
  if (elsewhere.some((field) => Object.hasOwn(others, field)))
    throw new Error("Said twice")
  return others
}

/*
 * What there may be many of is a row in a save: only its values, one after another, as
 * the names of all its fields would take up half of a code.
 */

/** What every guest has, in the order in which a save has it, */
const GUEST_ROW = [
  ...(["id", "look", "personality", "trait", "purpose"] as const),
  ...(["cameOn", "checksOut", "plan", "room"] as const),
] satisfies (keyof Guest)[]
/** and all that a payment has: another field of one has to be added here. */
const PAYMENT_ROW = Object.keys({
  guest: 0,
  room: 0,
  amount: 0,
  fullPrice: 0,
  stars: 0,
  reasons: 0,
  paidAt: 0,
  // Last, as a row ends before it for all who were none
  review: 0,
} satisfies Record<keyof Payment, 0>) as (keyof Payment)[]

const lengthOf = ({ review }: Payment) =>
  review ? PAYMENT_ROW.length : PAYMENT_ROW.length - 1

/** The fields of these names, from the values of a row in the same order. */
const named = (fields: readonly string[], row: readonly unknown[]) =>
  Object.fromEntries(fields.map((field, i) => [field, row[i]]))

/** Where something is, was or goes, each given another way. */
const withPlaces = <From, To>(
  thing: Readonly<{
    from?: From
    place?: From
    back?: From
    to?: From
    way?: readonly From[]
  }>,
  change: (place: From) => To,
) => ({
  ...thing,
  ...(thing.place && { place: change(thing.place) }),
  ...(thing.back && { back: change(thing.back) }),
  ...(thing.from && { from: change(thing.from) }),
  ...(thing.to && { to: change(thing.to) }),
  ...(thing.way && { way: thing.way.map(change) }),
})

/** The hen and her eggs, with each place as `change` has it. */
const henWithPlaces = (
  { bird, eggs, ...hen }: Hen,
  change: (place: Place) => Place,
) => ({
  ...hen,
  ...(bird && { bird: withPlaces(bird, change) }),
  eggs: eggs.map((egg) => ({ ...egg, place: change(egg.place) })),
})

/**
 * A guest as what each has, where they are, all else there is to say, and then their
 * meters: how tired they are, how much they want to get out, and how much a coffee if
 * they drink any. Those say how long after the first they were as they say, as that is
 * mostly not at all.
 */
const guestToRow = (world: World, guest: Guest) => {
  const { place, tired, restless, craving, bitten, ...said } = guest
  const { pottersTo, ...given } = said
  const rest = {
    ...given,
    ...(pottersTo && { pottersTo: byRoom(world, pottersTo) }),
    ...(bitten && {
      bitten: withPlaces(bitten, (each) => byRoom(world, each)),
    }),
  }
  const { room, x, y } = byRoom(world, place)
  const others = Object.entries(butUsual(rest, USUAL_GUEST)).filter(
    ([field]) => !(GUEST_ROW as readonly string[]).includes(field),
  )
  return [
    ...GUEST_ROW.map((field) => guest[field]),
    ...[room, x, y, withSoAsNumber(Object.fromEntries(others))],
    ...[tired.level, tired.at, tired.rises, tired.falls],
    ...[restless, craving].flatMap((each) =>
      each ? [each.level, each.at - tired.at, each.rises] : [],
    ),
  ]
}

const OF_GUEST = GUEST_ROW.length
/** How long a row is for a guest who drinks no coffee, and for one who does. */
const GUEST_LENGTHS = [OF_GUEST + 11, OF_GUEST + 14]

/** What a row says of a guest elsewhere than among all else. */
const NOT_OTHERS = [...GUEST_ROW, "place", "tired", "restless", "craving"]

/**
 * All that can be so of a guest, or not, of what isn't said in a row. A save says it in one
 * number, which has a bit for each in this order. They are more than a number of JavaScript
 * tells apart, so it is a text of its digits. To change that takes a new version of saves. Any other is said by its name, so a new one needn't be here.
 */
const CAN_BE_SO = [
  ...(["asked", "moved", "wet", "wasHere", "cameLater"] as const),
  ...(["worksHere", "abed", "walked", "hungover", "fineBed"] as const),
  ...(["sawMouse", "sawCobwebs", "sawBrokenFloor", "sawLitter"] as const),
  ...(["madeUp", "notMadeUp", "lateWish", "noCoffee", "ignored"] as const),
  ...(["disturbed", "wantedQuiet", "heardSinging", "heardWasher"] as const),
  ...(["heardKaraoke", "doorLeftOpen", "cookies", "bathrobes"] as const),
  ...([
    "leavesMess",
    "tellsOfDoor",
    "passed",
    "stung",
    "sawRaccoon",
    "dogWalked",
  ] as const),
  ...(["leftOut", "heardChoir", "heardHiccups", "hiccupsCured"] as const),
  ...(["heardAlarm", "reviews", "missedTaxi", "noTaxi"] as const),
  ...(["heardDog", "likedLobby", "smelledSkunk", "wasCold"] as const),
  ...(["heardQuarrel", "keptApart", "quarreled", "satIn"] as const),
  ...(["letOutSoon", "stuckLong", "lostWay", "strangerIn"] as const),
  ...(["strangerCameIn", "wrongRoom", "madePeace"] as const),
  ...(["stillNotSpeaking", "goodParty", "partySpoiled"] as const),
  ...(["coldShower", "inFoam", "washerBanged"] as const),
  ...(["wetBed", "wetSlippers", "shelters", "coopedUp"] as const),
  ...(["sawGhost", "goodSeance", "snowed", "accused"] as const),
  ...(["foundInBed", "desperate"] as const),
] satisfies readonly (keyof Guest)[]

/** The same of a guest, with that as a number, if anything is so. */
const withSoAsNumber = (guest: Readonly<Record<string, unknown>>) => {
  const isIn = (field: string) =>
    guest[field] === true && CAN_BE_SO.some((each) => each === field)
  const is = CAN_BE_SO.reduce(
    (sum, field, i) => (isIn(field) ? sum + (1n << BigInt(i)) : sum),
    0n,
  )
  const others = Object.entries(guest).filter(([field]) => !isIn(field))
  return {
    ...Object.fromEntries(others),
    ...(is > 0n && { is: is.toString() }),
  }
}

/** What is so by such a number. It throws for one that says anything else, or nothing. */
const soByNumber = (is: unknown) => {
  if (is === undefined) return {}
  if (typeof is !== "string" || !/^[1-9]\d{0,99}$/.test(is))
    throw new Error("Not so")
  const number = BigInt(is)
  if (number >> BigInt(CAN_BE_SO.length) > 0n) throw new Error("Not so")
  return Object.fromEntries(
    CAN_BE_SO.flatMap((field, i) =>
      (number >> BigInt(i)) % 2n === 1n ? [[field, true]] : [],
    ),
  )
}

/**
 * Who only came in for shelter from a storm has a shorter row, without all that goes for
 * each of them: see stormIn.ts.
 */
const SHELTER_ROW = ["id", "look", "plan"] satisfies (keyof Guest)[]
const SHELTERS = { ...USUAL_GUEST, room: null, ...alikeIn(CONFIG) }

const sheltererToRow = (world: World, { place, ...guest }: Guest) => {
  const { room, x, y } = byRoom(world, place)
  const others = Object.entries(butUsual(guest, SHELTERS)).filter(
    ([field]) =>
      !(SHELTER_ROW as readonly string[]).includes(field) &&
      !["tired", "restless"].includes(field),
  )
  return [
    ...SHELTER_ROW.map((field) => guest[field]),
    ...[room, x, y, withSoAsNumber(Object.fromEntries(others))],
  ]
}

const sheltererOfRow = (row: readonly unknown[]) => {
  const [room, x, y, others] = row.slice(SHELTER_ROW.length)
  const elsewhere = [...SHELTER_ROW, "place", ...CAN_BE_SO]
  const { is, ...said } = othersIn(others, elsewhere)
  return {
    ...{ ...SHELTERS, ...said, ...soByNumber(is) },
    ...named(SHELTER_ROW, row),
    place: { room, x, y } as RoomPlace,
  } as Partial<Guest> & Placed
}

/** The same guest again, still by their room. It throws for a row of another length. */
const guestOfRow = (saved: unknown) => {
  const row = asList(saved, ...GUEST_LENGTHS, SHELTER_ROW.length + 4)
  if (row.length === SHELTER_ROW.length + 4) return sheltererOfRow(row)
  const [room, x, y, others, ...meters] = row.slice(OF_GUEST)
  const [level, at, rises, falls] = meters
  const from = (first: number) => ({
    // What is no number is refused by the check of the state.
    ...{ level: meters[first], at: Number(at) + Number(meters[first + 1]) },
    rises: meters[first + 2],
  })
  const { is, ...said } = othersIn(others, [...NOT_OTHERS, ...CAN_BE_SO])
  const guest = {
    ...{
      ...USUAL_GUEST,
      ...said,
      ...soByNumber(is),
      ...named(GUEST_ROW, row),
    },
    place: { room, x, y } as RoomPlace,
  } as Partial<Guest> & Placed
  return {
    ...guest,
    // Who is asleep gets less tired.
    tired: { level, at, isFalling: isAsleep(guest), rises, falls },
    restless: from(4),
    ...(meters.length === 10 && { craving: from(7) }),
  }
}

/** Ways turn in the middle of cells, which are a multiple of this from the corner of a room. */
const CORNERS = CONFIG.unitsPerTile / 4

/**
 * One who sings in the choir: who they are, and where. Then come the corners of their way,
 * if they have one, each with its room only if that isn't the one before.
 */
const singerToRow = (
  world: World,
  { id, look, after, quiet, out, place, way = [] }: Singer,
) => {
  const at = byRoom(world, place)
  let last = at.room
  const corners = way.flatMap((corner) => {
    const { room, x, y } = byRoom(world, corner)
    const isNew = room !== last
    last = room
    const at = [x / CORNERS, y / CORNERS]
    return isNew ? [room, ...at] : at
  })
  return [
    ...[id, look, after ?? 0, quiet ?? 0, out ? 1 : 0],
    ...[at.room, at.x, at.y, corners],
  ]
}

/** The same one again, still by their room. It throws for a row that says too little. */
const singerOfRow = (saved: unknown) => {
  const [id, look, after, quiet, out, ...at] = asList(saved, 9)
  const [here, x, y, corners] = at
  const all = asList(corners)
  const way: RoomPlace[] = []
  let room = here
  for (let i = 0; i < all.length; i += 2) {
    if (typeof all[i] === "string") {
      room = all[i]
      i += 1
    }
    const [x, y] = [all[i], all[i + 1]].map((each) =>
      Math.round(Number(each) * CORNERS),
    )
    way.push({ room, x, y } as RoomPlace)
  }
  return {
    ...{ id, look, place: { room: here, x, y } as RoomPlace },
    ...(way.length > 0 && { way }),
    ...(after !== 0 && { after }),
    ...(quiet !== 0 && { quiet }),
    ...(out !== 0 && { out: true }),
  }
}

/** The choir: a row of its own values, and then one for each singer. */
const choirToRow = (world: World, choir: Choir) => {
  const { random, since, woke, ends, says, singers } = choir
  return [
    [random, since, woke, ends ?? 0, says?.line ?? 0, says?.since ?? 0],
    ...singers.map((each) => singerToRow(world, each)),
  ]
}

/** The same choir again, still by its rooms. It throws for a row that says too little. */
const choirOfRow = (saved: unknown) => {
  const [own, ...singers] = asList(saved)
  const [random, since, woke, ends, line, said] = asList(own, 6)
  return {
    ...{ random, since, woke, singers: singers.map(singerOfRow) },
    ...(ends !== 0 && { ends }),
    ...(line !== 0 && { says: { line, since: said } }),
  }
}

/** An alarm clock: when it goes off, alone, or in a list if it has, with since when it rings. */
const clockToSave = ({ at, rings, off }: AlarmClock) =>
  off ? [at] : rings === undefined ? at : [at, rings]

const clockOfSave = (saved: unknown) => {
  if (!Array.isArray(saved)) return { at: saved }
  const [at, rings] = asList(saved, 1, 2)
  return rings === undefined ? { at, off: true } : { at, rings }
}

/** What is said of who came by bus in a row, where they are aside: all else is at its end. */
const riderToRow = (world: World, rider: Rider) => {
  const { id, look, place, does, since, ...others } = rider
  const { room, x, y } = byRoom(world, place)
  return [
    ...[id, look, room, x, y, does, since],
    ...(Object.keys(others).length > 0 ? [others] : []),
  ]
}

/** The same one again, still by their room. It throws for a row of another length. */
const riderOfRow = (saved: unknown) => {
  const row = asList(saved, 7, 8)
  const [id, look, room, x, y, does, since, others = {}] = row
  const elsewhere = ["id", "look", "place", "does", "since"]
  return {
    ...othersIn(others, elsewhere),
    ...{ id, look, place: { room, x, y } as RoomPlace, does, since },
  }
}

/** The step and the guest in the id of a patch that one has left: see mud.ts. */
const LEFT_BY = /^mud-(0|-?[1-9]\d{0,14})-(.+)$/s

/** What is unusual about a patch, but for where it is. */
const unusualOf = (patch: Omit<Mud, "id">) => {
  const { x: _, y: __, ...others } = butUsual(patch, USUAL_MUD)
  void [_, __]
  return others
}

/**
 * The places that the wind blows mud to, or that a geyser or a leak leaves water in, given
 * who a patch is by. There are none for what somebody has left.
 */
const spotsBy = (world: World, by: string): readonly Place[] => {
  if (by === WIND) return blownTo(world, CONFIG)
  const leak = leakSpots(world, CONFIG).find(({ id }) => id === by)
  if (leak) return puddlesUnder(leak, CONFIG)
  const room = roomOfWater(by)
  return room === undefined ? [] : puddleSpots(world, room, CONFIG)
}

/** Which of those this is, or -1. */
const spotAt = (world: World, by: string, { x, y }: Place) =>
  spotsBy(world, by).findIndex((each) => each.x === x && each.y === y)

/**
 * Each patch, the oldest first: how many steps after the one before it was left, or
 * its id if that says no step. Then where it is, and the room, who left it, and what is
 * unusual about it, but not if the first two are as before and there is nothing of that.
 * What the wind has blown in, or a geyser or a leak left, has that and a number instead, which say
 * where it is.
 */
const mudToRows = (world: World, mud: GameState["mud"]) => {
  let last: Readonly<{ step: number; room?: string; by?: string }> = { step: 0 }
  return mud.map(({ id, ...patch }) => {
    const { room, x, y } = byRoom(world, patch, middleOf(patch))
    const [, at, by] = LEFT_BY.exec(id) ?? []
    if (at === undefined || by === undefined)
      return [id, x, y, room, unusualOf(patch)]
    const step = Number(at)
    const after = step - last.step
    const others = unusualOf(patch)
    const isUsual = Object.keys(others).length === 0
    const isAsBefore = room === last.room && by === last.by
    last = { step, room, by }
    const spot = isUsual ? spotAt(world, by, patch) : -1
    if (spot >= 0) return [after, by, spot]
    return isAsBefore && isUsual
      ? [after, x, y]
      : [after, x, y, room, by, others]
  })
}

/** Where that spot is. It throws if this inn has none such. */
const placeOfSpot = (world: World, by: string, which: unknown): RoomPlace => {
  const place = spotsBy(world, by)[which as number] as Place | undefined
  if (!place) throw new Error("No such spot")
  return byRoom(world, place, middleOf({ ...CONFIG.mudPatch, ...place }))
}

/** The same patches again, still by their room. It throws if a row says too little. */
const mudOfRows = (world: World, saved: unknown): readonly RoomPlace[] => {
  let last: Readonly<{ step: number; room?: unknown; by?: unknown }> = {
    step: 0,
  }
  return asList(saved).map((each) => {
    const [first, second, third, ...rest] = asList(each, 3, 5, 6)
    const isAtSpot = typeof second === "string"
    const {
      room: whose,
      x,
      y,
    } = isAtSpot
      ? placeOfSpot(world, second, third)
      : { room: undefined, x: second, y: third }
    const patch = (id: string, room: unknown, others: unknown) =>
      ({
        ...USUAL_MUD,
        ...othersIn(others, ["id", "room", "x", "y"]),
        id,
        room,
        x,
        y,
      }) as unknown
    if (typeof first === "string") {
      const [room, others] = asList(rest, 2)
      return patch(first, room, others) as RoomPlace
    }
    if (!Number.isInteger(first)) throw new Error("No step")
    const [room, by, others] =
      rest.length > 0
        ? asList(rest, 3)
        : isAtSpot
          ? [whose, second, {}]
          : [last.room, last.by, {}]
    if (typeof by !== "string") throw new Error("Nobody left it")
    last = { step: last.step + (first as number), room, by }
    return patch(`mud-${last.step}-${by}`, room, others) as RoomPlace
  })
}

/**
 * What the inspector has noted. Mud that is still there is said by which it is among all of
 * it, counted from 0, as its id would be there twice: see inspector.ts.
 */
const NOTED_MUD = "mud:"
const notedToSave = (noted: readonly string[], mud: GameState["mud"]) =>
  noted.map((each) => {
    const which = mud.findIndex(({ id }) => each === `${NOTED_MUD}${id}`)
    return which < 0 ? each : which
  })

/** The same again, of the mud of that save. It throws for some that isn't there. */
const notedOfSave = (noted: unknown, mud: readonly unknown[]) =>
  asList(noted).map((each) => {
    if (typeof each === "string") return each
    return `${NOTED_MUD}${String(asRecord(mud[each as number]).id)}`
  })

/** Who has the key of each room, if it is nobody else: its guest, or it is on the rack. */
const usualKeys = (
  { guestRooms }: World,
  guests: readonly Partial<Pick<Guest, "id" | "room" | "plan">>[],
): Readonly<Record<string, unknown>> =>
  Object.fromEntries(
    Object.keys(guestRooms).map((each) => {
      const has = guests.find(
        ({ room, plan }) => room === each && plan !== "leave",
      )
      return [each, has ? { kind: "guest", id: has.id } : "rack"]
    }),
  )

/** The keys that somebody else has. */
const unusualKeys = (world: World, { keys, guests }: GameState) => {
  const usual = usualKeys(world, guests)
  return Object.fromEntries(
    Object.entries(keys).filter(
      ([room, holder]) =>
        JSON.stringify(holder) !== JSON.stringify(usual[room]),
    ),
  )
}

/*
 * Of cobwebs and broken floorboards there are many, and once players have seen to them
 * the state has something to say of each. So a save has them without their ids: by those
 * they are in order, whichever way the rooms are. Boards are one list, in which each is 0
 * if it is as at first. When each cobweb is back is a number that nothing else is like,
 * so that is packed tighter: see `websToSave`.
 */

const websOf = ({ rooms }: World): readonly string[] =>
  Object.values(rooms)
    .flatMap(({ webs = [] }) => webs.map(({ id }) => id))
    .sort()

const boardsOf = (world: World): readonly string[] =>
  [...brokenIn(world)].sort()

const junkIn = (world: World): readonly string[] =>
  [...junkOf(world).keys()].sort()

/** What `say` says of each of these that isn't as at first, or nothing if all are. */
const listOf = <T>(
  ids: readonly string[],
  things: Readonly<Record<string, T>>,
  say: (thing: T) => unknown,
) =>
  Object.keys(things).length > 0
    ? ids.map((id) => (Object.hasOwn(things, id) ? say(things[id]) : 0))
    : undefined

/** The same things again, of a list if there is any. One that this inn hasn't is forgotten. */
const ofList = (
  ids: readonly string[],
  list: unknown,
  read: (said: unknown) => unknown,
) =>
  Object.fromEntries(
    asList(list === undefined ? [] : list).flatMap((said, i) =>
      said === 0 || i >= ids.length ? [] : [[ids[i], read(said)]],
    ),
  )

/** Digits of numbers, from 0 to v. */
const BASE = 32

/**
 * The cobwebs, if any isn't as at first: the first digits of when each is back as one text,
 * then their second ones, and so on, with 0 for those that aren't swept. Those that are
 * being swept come last, by their number, if there are any.
 */
const websToSave = (world: World, webs: GameState["webs"]) => {
  if (Object.keys(webs).length === 0) return undefined
  const all = websOf(world).map((id) => webs[id])
  const times = all.map((web) =>
    (web && "backAt" in web ? web.backAt : 0).toString(BASE),
  )
  const digits = Math.max(...times.map(({ length }) => length))
  const begun = all.flatMap((web, i) =>
    web && !("backAt" in web) ? [[i, web] as const] : [],
  )
  return [
    ...Array.from({ length: digits }, (_, digit) =>
      times.map((time) => time.padStart(digits, "0")[digit]).join(""),
    ),
    ...(begun.length > 0 ? [Object.fromEntries(begun)] : []),
  ]
}

/** The same cobwebs again. It throws if there aren't as many as in this inn. */
const websOfSave = (world: World, saved: unknown) => {
  if (saved === undefined) return {}
  const ids = websOf(world)
  const all = asList(saved)
  const texts = all.filter((each) => typeof each === "string")
  if (texts.some(({ length }) => length !== ids.length))
    throw new Error("Other cobwebs")
  const others = all.slice(texts.length)
  const begun = others.length > 0 ? asRecord(asList(others, 1)[0]) : {}
  if (Object.keys(begun).some((i) => !Object.hasOwn(ids, i)))
    throw new Error("No such cobweb")
  return Object.fromEntries(
    ids.flatMap((id, i) => {
      if (Object.hasOwn(begun, i)) return [[id, begun[i]]]
      const time = texts.map((text) => text[i]).join("")
      const backAt = time === "" ? 0 : Number.parseInt(time, BASE)
      return backAt === 0 ? [] : [[id, { backAt }]]
    }),
  )
}

/** The phone, with a row for each call that more is known of than when it comes. */
const phoneToSave = (phone: GameState["phone"]) => ({
  ...phone,
  calls: phone.calls.map(callToRow),
})

/** What is in the laundry, but for what is as at first. */
const laundryToSave = ({ lent, ...others }: GameState["laundry"]) => {
  const { lent: _, ...first } = firstLaundry(CONFIG)
  void _
  return {
    ...butUsual(others, first),
    ...(Object.keys(lent).length > 0 && { lent }),
  }
}

/**
 * The foam with a number for each spot, from the washer on to the last that has some: 0 for
 * none there, or one more than the steps of work it has had.
 */
const foamToSave = (world: World, foam: GameState["foam"]) => {
  if (!foam) return undefined
  const all = foamSpotsOf(world)
  const isThere = ({ id }: { id: string }) => Object.hasOwn(foam.spots, id)
  const spots = all
    .slice(0, all.findLastIndex(isThere) + 1)
    .map((spot) => (isThere(spot) ? foam.spots[spot.id] + 1 : 0))
  return { ...foam, spots }
}

/** Each leak as its number among all that there can be, and how long it has dripped. */
const leaksToSave = (world: World, leaks: GameState["leaks"]) => {
  const ids = leakSpots(world, CONFIG).map(({ id }) => id)
  const rows = Object.entries(leaks).map(([id, at]) => [ids.indexOf(id), at])
  return rows.length > 0 ? rows : undefined
}

/** The same leaks again. One that this inn can't have is forgotten. */
const leaksInInn = (world: World, saved: unknown) => {
  const spots = leakSpots(world, CONFIG)
  return Object.fromEntries(
    asList(saved ?? []).flatMap((row) => {
      const [which, at] = asList(row, 2)
      const spot = spots.at(which as number)
      return spot ? [[spot.id, at]] : []
    }),
  )
}

/** Each bucket as its number, who has it or where it stands, and how much is in it. */
const bucketsToSave = (world: World, buckets: GameState["buckets"]) => {
  const ids = bucketIdsOf(CONFIG)
  const { bucketSize } = CONFIG.leaks
  const rows = Object.entries(buckets).map(([id, bucket]) => {
    const which = ids.indexOf(id)
    if (bucket.kind === "carried") return [which, bucket.by, bucket.water]
    const middle = middleOf({ ...bucket, ...bucketSize })
    const { room, x, y } = byRoom(world, bucket, middle)
    return [which, room, x, y, bucket.water]
  })
  return rows.length > 0 ? rows : undefined
}

/** The same buckets again, still by their room. */
const bucketsOfRows = (saved: unknown) =>
  Object.fromEntries(
    asList(saved ?? []).map((row) => {
      const [which, where, ...rest] = asList(row, 3, 5)
      const [water] = rest.slice(-1)
      const at =
        rest.length === 1
          ? { kind: "carried", by: where }
          : { room: where, x: rest[0], y: rest[1] }
      return [bucketIdsOf(CONFIG)[which as number], { ...at, water }]
    }),
  )

/** The cart by its room, unless it is where it was at first. */
const cartToSave = (world: World, state: GameState) => {
  const { cart } = state
  if (cart?.kind !== "floor") return cart ?? undefined
  const home = cartAtHome(world, CONFIG)
  const isAtHome =
    home?.kind === "floor" && home.x === cart.x && home.y === cart.y
  return isAtHome
    ? undefined
    : {
        ...{ ...cart },
        ...byRoom(world, cart, middleOf(cartOnFloor(state, CONFIG)!)),
      }
}

/** The bins, the big cans or the big bins of this inn, each with nothing in it. */
const emptyIn = (
  { rooms }: World,
  kind: "bin" | "can" | "dumpster",
): Readonly<Record<string, number>> =>
  Object.fromEntries(
    Object.entries(rooms).flatMap(([room, has]) =>
      has[kind] ? [[room, 0]] : [],
    ),
  )

/** Every fixture of this inn, with what a save says of it. */
const fixturesInInn = ({ rooms }: World, saved: unknown) => {
  const said = asRecord(saved)
  const ids = Object.values(rooms).flatMap(({ fixtures }) =>
    fixtures.map(({ id }) => id),
  )
  return Object.fromEntries(
    [...new Set([...ids, ...Object.keys(said)])].map((id) => [
      id,
      { ...USUAL_FIXTURE, ...(Object.hasOwn(said, id) && asRecord(said[id])) },
    ]),
  )
}

/** A saved séance, with the place of what makes its noises on the map again. */
const withTeethInInn = (world: World, seance: Record<string, unknown>) => {
  const teeth = asRecord(seance.teeth)
  return {
    ...seance,
    teeth: { ...teeth, at: inInn(world, teeth.at as RoomPlace) },
  }
}

/** What each neighbor in a snowball fight has, in order, before where they are and go, */
const FIGHTER_ROW = [
  ...(["id", "look", "next", "left", "hits"] as const),
] satisfies (keyof Fighter)[]
/** and what a snowball has, before from where to where it flies, and at whom. */
const BALL_ROW = ["by", "since", "lands"] satisfies (keyof Snowball)[]

const spotToRow = (world: World, place: Place) => {
  const { room, x, y } = byRoom(world, place)
  return [room, x, y]
}
const fighterToRow = (world: World, fighter: Fighter) => {
  const {
    id: _,
    look: __,
    next: ___,
    left: ____,
    hits: _____,
    ...all
  } = fighter
  void [_, __, ___, ____, _____]
  const { place, way, ...others } = all
  return [
    ...FIGHTER_ROW.map((field) => fighter[field]),
    ...[spotToRow(world, place), way?.map((at) => spotToRow(world, at)) ?? 0],
    others,
  ]
}
const ballToRow = (world: World, ball: Snowball) => [
  ...BALL_ROW.map((field) => ball[field]),
  ...[spotToRow(world, ball.from), spotToRow(world, ball.to)],
  ...(ball.at === undefined ? [] : [ball.at]),
]

/**
 * Everybody's place, all mud's and all that lies on a floor, by their room, as
 * a save keeps them.
 */
export const placedByRoom = (world: World, state: GameState) => ({
  ...state,
  players: state.players.map((player) => ({
    ...player,
    place: byRoom(world, player.place),
  })),
  guests: state.guests.map((guest) =>
    guest.shelters && !guest.bitten
      ? sheltererToRow(world, guest)
      : guestToRow(world, guest),
  ),
  maid: {
    ...state.maid,
    ...(state.maid.here && {
      here: {
        ...state.maid.here,
        place: byRoom(world, state.maid.here.place),
      },
    }),
  },
  ...(state.handyman?.here && {
    handyman: {
      ...state.handyman,
      here: {
        ...state.handyman.here,
        place: byRoom(world, state.handyman.here.place),
      },
    },
  }),
  ...(state.cleaners && {
    cleaners: Object.fromEntries(
      Object.entries(state.cleaners).map(([id, { here, ...her }]) => [
        id,
        {
          ...her,
          ...(here && { here: { ...here, place: byRoom(world, here.place) } }),
        },
      ]),
    ),
  }),
  ...(state.chef?.here && {
    chef: {
      ...state.chef,
      here: {
        ...state.chef.here,
        place: byRoom(world, state.chef.here.place),
      },
    },
  }),
  ...(state.valuer?.here && {
    valuer: {
      ...state.valuer,
      here: {
        ...state.valuer.here,
        place: byRoom(world, state.valuer.here.place),
      },
    },
  }),
  // Mostly there is none, nor has there been one.
  inspector: state.inspector
    ? {
        ...withPlaces(state.inspector, (place) => byRoom(world, place)),
        noted: notedToSave(state.inspector.noted, state.mud),
      }
    : undefined,
  inspections: orNothing(
    state.inspections.map((each) => INSPECTION_ROW.map((field) => each[field])),
  ),
  bus: state.bus
    ? {
        ...state.bus,
        riders: state.bus.riders.map((rider) => riderToRow(world, rider)),
      }
    : undefined,
  mice: Object.fromEntries(
    Object.entries(state.mice).map(([room, mouse]) => [
      room,
      isLoose(mouse)
        ? withPlaces(mouse, (place) => byRoom(world, place))
        : mouse,
    ]),
  ),
  ...(isLoose(state.trevor) && {
    trevor: withPlaces(state.trevor, (place) => byRoom(world, place)),
  }),
  // Nothing is said of it until it has come.
  goose: isLooseGoose(state.goose)
    ? withPlaces(state.goose, (place) => byRoom(world, place))
    : state.goose === "notYet"
      ? undefined
      : state.goose,
  grudge: state.grudge ?? undefined,
  gooseReturns: state.gooseReturns ?? undefined,
  hen: state.hen && henWithPlaces(state.hen, (at) => byRoom(world, at)),
  ...(state.bees && {
    bees: withPlaces(state.bees, (place) => byRoom(world, place)),
  }),
  ...(state.raccoon && {
    raccoon: withPlaces(state.raccoon, (place) => byRoom(world, place)),
  }),
  choir: state.choir && choirToRow(world, state.choir),
  bat: state.bat
    ? {
        ...state.bat,
        flies: withPlaces(state.bat.flies, (place) => byRoom(world, place)),
      }
    : undefined,
  ...(state.dog && {
    dog: withPlaces(state.dog, (place) => byRoom(world, place)),
  }),
  skunk:
    state.skunk && withPlaces(state.skunk, (place) => byRoom(world, place)),
  // Nor of a ring while none is down a drain.
  ring: state.ring ?? undefined,
  // Mostly it stands in its place.
  walker:
    state.walker && withPlaces(state.walker, (place) => byRoom(world, place)),
  seance: state.seance && {
    ...state.seance,
    teeth: {
      ...state.seance.teeth,
      at: byRoom(world, state.seance.teeth.at),
    },
  },
  ...(state.snowFight && {
    snowFight: {
      ...state.snowFight,
      fighters: state.snowFight.fighters.map((each) =>
        fighterToRow(world, each),
      ),
      balls: state.snowFight.balls.map((each) => ballToRow(world, each)),
    },
  }),
  ...(state.toddler && {
    toddler: withPlaces(state.toddler, (place) => byRoom(world, place)),
  }),
  ...(state.strayBob && {
    strayBob: { ...state.strayBob, place: byRoom(world, state.strayBob.place) },
  }),
  // Nothing is said of a shoe that nobody misses, or a broken bed while there is none.
  shoe: state.shoe ?? undefined,
  brokenBed: state.brokenBed
    ? {
        ...state.brokenBed,
        spare: byRoom(world, state.brokenBed.spare),
      }
    : undefined,
  ...(state.stories && { stories: storiesToRows(world, state.stories) }),
  // Mud is in the room its middle is in.
  mud: mudToRows(world, state.mud),
  payments: state.payments.map((paid) =>
    PAYMENT_ROW.map((field) => paid[field]).slice(0, lengthOf(paid)),
  ),
  keys: unusualKeys(world, state),
  bins: butUsual(state.bins, emptyIn(world, "bin")),
  fixtures: Object.fromEntries(
    Object.entries(state.fixtures)
      .map(([id, each]) => [id, butUsual(each, USUAL_FIXTURE)] as const)
      .filter(([, each]) => Object.keys(each).length > 0),
  ),
  // One that isn't there is shut, if it can be.
  doors: butUsual(state.doors, untouchedDoors(world)),
  // So is what lies on a floor.
  litter: withThingsPlaced(notPutAway(state.litter), (id, lying) =>
    byRoom(world, lying, middleOf({ ...lying, ...sizeOf(world, id) })),
  ),
  fire: butUsual(state.fire, NOT_BEGUN),
  clocks: state.clocks
    ? { ...state.clocks, all: state.clocks.all.map(clockToSave) }
    : undefined,
  bell: state.bell ?? undefined,
  foam: foamToSave(world, state.foam),
  smoke: state.smoke ?? undefined,
  stormIn: state.stormIn ?? undefined,
  troubles: troublesByNumber(state.troubles),
  webs: websToSave(world, state.webs),
  phone: phoneToSave(state.phone),
  wrongHook: state.wrongHook ?? undefined,
  lockedIn: state.lockedIn ?? undefined,
  oldKeys: rowsInOrder(
    OLD_KEYS,
    looseByRoom(world, state.oldKeys, () => CONFIG.lockedIn.keySize),
  ),
  boards: listOf(boardsOf(world), state.boards, (board) =>
    board === "mended" ? 1 : board,
  ),
  junk: listOf(junkIn(world), state.junk, (piece) =>
    piece === "gone" ? 1 : piece,
  ),
  // Mostly nobody has fallen out, or naps.
  nap: state.nap ?? undefined,
  ...{ feud: state.feud ?? undefined, feudWaits: state.feudWaits ?? undefined },
  closedRooms: state.closedRooms.length > 0 ? state.closedRooms : undefined,
  stormHit: orNothing(state.stormHit),
  reopensOn: orNothing(state.reopensOn),
  innOwns: state.innOwns.length > 0 ? state.innOwns : undefined,
  kitchen: state.kitchen ?? undefined,
  bar: barByRoom(world, state.bar),
  extras: Object.values(state.extras).some((days) => days.length > 0)
    ? state.extras
    : undefined,
  // Mostly there are none.
  cans: orNothing(butUsual(state.cans, emptyIn(world, "can"))),
  dumpsters: orNothing(butUsual(state.dumpsters, emptyIn(world, "dumpster"))),
  bags: orNothing(
    Object.fromEntries(
      Object.entries(
        looseByRoom(world, state.bags, (id) => bagSizeOf(id, CONFIG)),
      ).map(([id, at]) => {
        const { count } = state.bags[id]
        return [id, { ...at, ...(count !== undefined && { count }) }]
      }),
    ),
  ),
  towels: orNothing(
    Object.fromEntries(
      Object.entries(
        looseByRoom(world, state.towels, () => CONFIG.towel.size),
      ).map(([id, at]) => {
        const { is, count } = state.towels[id]
        return [id, { ...at, is, count }]
      }),
    ),
  ),
  cups: orNothing(looseByRoom(world, state.cups, () => CONFIG.coffee.cupSize)),
  trays: orNothing(
    Object.fromEntries(
      Object.entries(
        looseByRoom(world, state.trays, () => CONFIG.breakfast.traySize),
      ).map(([id, at]) => {
        const { since, used, warm, fillings, for: guest } = state.trays[id]
        const on = perCourse((course) => state.trays[id][course])
        return [id, { ...at, ...on, since, used, warm, fillings, for: guest }]
      }),
    ),
  ),
  keepsakes: orNothing(
    looseByRoom(world, state.keepsakes, () => CONFIG.keepsakes.size),
  ),
  linen: orNothing(
    Object.fromEntries(
      Object.entries(
        looseByRoom(world, state.linen, () => CONFIG.linen.size),
      ).map(([id, at]) => [id, { ...at, is: state.linen[id].is }]),
    ),
  ),
  luggage: orNothing(
    luggageToSave(
      looseByRoom(world, state.luggage, (id) => luggageSizeOf(id, CONFIG)),
    ),
  ),
  cart: cartToSave(world, state),
  numbers: rowsInOrder(
    numbersOf(world),
    looseByRoom(world, state.numbers, () => CONFIG.numbers.size),
  ),
  wrongNumbers: orNothing(state.wrongNumbers),
  leaks: leaksToSave(world, state.leaks),
  buckets: bucketsToSave(world, state.buckets),
  laundry: orNothing(laundryToSave(state.laundry)),
  party: state.party
    ? {
        ...state.party,
        friends: state.party.friends.map((friend) =>
          withPlaces(friend, (place) => byRoom(world, place)),
        ),
      }
    : undefined,
  partyWaits: state.partyWaits ?? undefined,
  wedding: state.wedding ?? undefined,
  tips: state.tips > 0 ? state.tips : undefined,
})

/** Where something kept by its room is in this inn. */
const inInn = <T extends RoomPlace>(world: World, { room, ...rest }: T) => {
  if (!Object.hasOwn(world.rooms, room)) {
    throw new Error(`There is no room "${room}"`)
  }
  if (!Number.isInteger(rest.x) || !Number.isInteger(rest.y)) {
    throw new Error(`No place: ${rest.x}, ${rest.y}`)
  }
  const corner = world.rooms[room]
  return { ...rest, x: corner.x + rest.x, y: corner.y + rest.y }
}

/** Where somebody sits who has this seat: it may stand elsewhere in the lobby by now. */
const inSeat = (world: World, seat: unknown, place: RoomPlace): Place => {
  const was = inInn(world, place)
  return seatWith(world, seat as string | undefined)?.down ?? was
}

/** The bar with those from the town, each by the room they are in. */
const barByRoom = (world: World, bar: GameState["bar"]) =>
  bar?.town
    ? {
        ...bar,
        town: {
          ...bar.town,
          people: bar.town.people.map((who) =>
            withPlaces(who, (place) => byRoom(world, place)),
          ),
        },
      }
    : bar

/** The same in this inn, but for who sat in a seat that there is no more. */
const barInInn = (
  world: World,
  saved: unknown,
  stands: <T extends Placed>(each: T) => T | Readonly<{ place: Place }>,
) => {
  const { town, ...bar } = asRecord(saved)
  if (town === undefined) return bar
  const people = asList(asRecord(town).people).flatMap((each) => {
    const who = each as Placed & Readonly<{ seat?: string }>
    if (who.seat === undefined) return [stands(who)]
    const seat = seatWith(world, who.seat)
    if (!seat) return []
    const isDown = ["sits", "rises"].includes(String(asRecord(each).does))
    return [isDown ? { ...who, place: seat.down } : stands(who)]
  })
  return { ...bar, town: { ...asRecord(town), people } }
}

const choirInInn = (world: World, saved: unknown) => {
  const { singers, ...choir } = choirOfRow(saved)
  return {
    ...choir,
    singers: singers.map((each) => withPlaces(each, (at) => inInn(world, at))),
  }
}

/** Which doors of this inn are open in a save. One it doesn't have open is closed. */
export const openDoorsIn = (
  world: World,
  doors: unknown,
): GameState["doors"] => {
  const saved = (doors ?? {}) as Readonly<Record<string, unknown>>
  return Object.fromEntries(
    Object.values(world.rooms).flatMap((room) =>
      room.doors.map(({ id, isArch }) => [id, isArch ?? saved[id] === true]),
    ),
  )
}

/** The mice of a save, where they are in this inn, and are on their way to. */
const miceInInn = (world: World, mice: unknown) =>
  Object.fromEntries(
    Object.entries(asRecord(mice)).map(([room, saved]) => [
      room,
      typeof saved === "object" && saved !== null
        ? withPlaces(saved as Placed, (place) => inInn(world, place))
        : saved,
    ]),
  )

/** The bat of a save, where it is in this inn, or null if there is none. */
const batInInn = (world: World, bat: unknown) => {
  if (typeof bat !== "object" || bat === null) return null
  const flies = asRecord((bat as Readonly<{ flies?: unknown }>).flies)
  const placed = withPlaces(flies as Placed, (place) => inInn(world, place))
  return { ...bat, flies: placed }
}

/** The place that three values of a row say, in this inn. */
const spotInInn = (world: World, saved: unknown) => {
  const [room, x, y] = asList(saved, 3)
  return inInn(world, { room, x, y } as RoomPlace)
}
const fighterOfRow = (world: World, saved: unknown) => {
  const row = asList(saved, FIGHTER_ROW.length + 3)
  const [at, way, others] = row.slice(FIGHTER_ROW.length)
  return {
    ...othersIn(others, [...FIGHTER_ROW, "place", "way"]),
    ...named(FIGHTER_ROW, row),
    place: spotInInn(world, at),
    ...(way !== 0 && {
      way: asList(way).map((corner) => spotInInn(world, corner)),
    }),
  }
}
const ballOfRow = (world: World, saved: unknown) => {
  const row = asList(saved, BALL_ROW.length + 2, BALL_ROW.length + 3)
  const [from, to, at] = row.slice(BALL_ROW.length)
  return {
    ...named(BALL_ROW, row),
    ...{ from: spotInInn(world, from), to: spotInInn(world, to) },
    ...(at !== undefined && { at }),
  }
}

/** A snowball fight of a save, where it is in this inn. */
const snowFightInInn = (world: World, saved: unknown) => {
  const { fighters, balls, ...fight } = asRecord(saved)
  return {
    ...fight,
    fighters: asList(fighters).map((each) => fighterOfRow(world, each)),
    balls: asList(balls).map((each) => ballOfRow(world, each)),
  }
}

/** The broken bed of a save, with the spare one where it is in this inn, or null if none is. */
const brokenBedInInn = (
  saved: unknown,
  /** Where it is, clear of what stands there by now, as it is dragged like somebody walks */
  spotOf: (spare: RoomPlace) => Place,
) => {
  if (typeof saved !== "object" || saved === null) return null
  const { spare } = saved as Readonly<{ spare: RoomPlace }>
  return { ...saved, spare: spotOf(spare) }
}

/** How far apart the spots are that somebody stuck may be put on. */
const STEP = CONFIG.unitsPerTile / 8

/**
 * The spots of a room where somebody can stand, with these doors open: one
 * every STEP across it, in order.
 */
const standingSpotsIn = (
  world: World,
  doors: GameState["doors"],
  junk: GameState["junk"],
  room: string,
): Place[] => {
  const { x, y, width, height } = world.rooms[room]
  const spots: Place[] = []
  for (let across = x; across < x + width; across += STEP) {
    for (let down = y; down < y + height; down += STEP) {
      const spot = { x: across, y: down }
      if (
        findRoom(world, spot) === room &&
        !isStuckIn(world, doors, spot, CONFIG, junk)
      ) {
        spots.push(spot)
      }
    }
  }
  return spots
}

const squaredDistance = (one: Place, other: Place) =>
  (one.x - other.x) ** 2 + (one.y - other.y) ** 2

/** The foam of a save. Any on a spot that this inn doesn't have is forgotten. */
const foamInInn = (world: World, saved: unknown) => {
  if (saved === undefined) return null
  const { spots, ...foam } = asRecord(saved)
  const all = foamSpotsOf(world)
  return {
    ...foam,
    spots: Object.fromEntries(
      asList(spots).flatMap((said, i) =>
        said === 0 || i >= all.length
          ? []
          : [[all[i].id, typeof said === "number" ? said - 1 : said]],
      ),
    ),
  }
}

type Size = Readonly<{ width: number; height: number }>

/** What stands in the middle of the lobby, and may be moved about there, and a banister. */
const MOVED: readonly RoomMap["furniture"][number]["kind"][] = [
  ...(["settee", "armchair", "table", "stairs"] as const),
]

type Patch = Place & Size

/**
 * Whether mud lies on nothing: its middle, by which the game knows its room,
 * isn't in that room any more, or something of the room stands on it. Only a
 * patch that is right but for where it lies: the check of the state refuses
 * any other.
 */
const isOnNothing = (world: World, room: string, mud: unknown) => {
  if (!isMudPatch(CONFIG)(mud)) return false
  const middle = middleOf(mud as Patch)
  const { furniture, fixtures } = world.rooms[room]
  return (
    findRoom(world, middle) !== room ||
    [...furniture, ...fixtures].some((thing) => isWithin(middle, thing))
  )
}

/**
 * Everybody, all mud and all that lies on a floor, where they are in this inn,
 * from the state of a save that nothing has checked yet. It throws if a room isn't in this inn. All is in
 * the order it was, so the same game is always written the same.
 *
 * Nobody is stuck: whoever can't stand where they were, as their room changed,
 * is put on its nearest spot where they can. Who is in bed or on a chair stays there, and
 * goes along with a seat of the lobby that has moved. Somebody in the doorway of an open
 * door can. Mud on nothing is gone. The doors are this inn's.
 */
export const placedInInn =
  (world: World) => (state: Readonly<Record<string, unknown>>) => {
    const doors = openDoorsIn(world, state.doors)
    const junk = ofList(junkIn(world), state.junk, (said) =>
      said === 1 ? "gone" : said,
    ) as GameState["junk"]
    const canStand = (room: string, spot: Place) =>
      findRoom(world, spot) === room &&
      !isStuckIn(world, doors, spot, CONFIG, junk)
    // Found once for each room, and only for those somebody is stuck in.
    const spotsIn = new Map<string, Place[]>()
    /**
     * The spot of a room nearest to this place where somebody can stand: the
     * place itself, if they can. If there is none, which no room the world
     * check lets through has, it stays.
     */
    const standingSpot = (room: string, place: Place): Place => {
      if (canStand(room, place)) return place
      const spots =
        spotsIn.get(room) ?? standingSpotsIn(world, doors, junk, room)
      spotsIn.set(room, spots)
      return (
        spots.reduce<Place | undefined>(
          (best, spot) =>
            best && squaredDistance(best, place) <= squaredDistance(spot, place)
              ? best
              : spot,
          undefined,
        ) ?? place
      )
    }
    /**
     * Where something lies: as it did, or clear of a seat, a table, a banister or junk that
     * is there by now, as nobody would see it under there.
     */
    const clearOfAll = <T extends Place>(at: T, room: string, size: Size) => {
      const middle = middleOf({ ...at, ...size })
      const { furniture, junk: pieces = [] } = world.rooms[room]
      const isUnder =
        furniture.some(
          (piece) => MOVED.includes(piece.kind) && isWithin(middle, piece),
        ) ||
        pieces.some(
          (each) => junk[each.id] !== "gone" && isWithin(middle, each),
        )
      if (!isUnder) return at
      const spot = standingSpot(room, middle)
      const [x, y] = [at.x + spot.x - middle.x, at.y + spot.y - middle.y]
      return { ...at, x: Math.round(x), y: Math.round(y) }
    }
    const thingsInInn = (things: unknown, sizeOf: (id: string) => Size) =>
      Object.fromEntries(
        Object.entries(
          (things ?? {}) as Readonly<Record<string, Partial<RoomPlace>>>,
        ).map(([id, at]) => [
          id,
          at.room === undefined
            ? at
            : {
                kind: "floor",
                ...clearOfAll(
                  inInn(world, at as RoomPlace),
                  at.room,
                  sizeOf(id),
                ),
              },
        ]),
      )
    const withPlace = <T extends Placed>(each: T) => ({
      ...each,
      place: standingSpot(each.place.room, inInn(world, each.place)),
    })
    const guests = asList(state.guests).map((saved) => {
      const { bitten, pottersTo, ...guest } = guestOfRow(saved)
      const each = {
        ...guest,
        ...(pottersTo && {
          pottersTo: inInn(world, pottersTo as unknown as RoomPlace),
        }),
        ...(bitten && {
          bitten: withPlaces(bitten as Readonly<{ back?: RoomPlace }>, (at) =>
            inInn(world, at),
          ),
        }),
      }
      // Nobody can stand there.
      if (isInSeat(each))
        return { ...each, place: inSeat(world, each.seat, each.place) }
      return isOffFeet(each)
        ? { ...each, place: inInn(world, each.place) }
        : withPlace(each)
    })
    const { here, ...maid } = asRecord(state.maid)
    const him = asRecord(state.handyman ?? {})
    const mud = mudOfRows(world, state.mud)
    const valuerInInn = (valuer: Readonly<Record<string, unknown>>) =>
      valuer.here === undefined
        ? valuer
        : { ...valuer, here: withPlace(valuer.here as Placed) }
    const chefInInn = (chef: Readonly<Record<string, unknown>>) => {
      if (chef.here === undefined) return chef
      const here = chef.here as Placed & Readonly<{ sits?: true }>
      // Nobody else can be where he sits.
      const placed = here.sits
        ? { ...here, place: inInn(world, here.place) }
        : withPlace(here)
      return { ...chef, here: placed }
    }
    const busInInn = (saved: unknown) => {
      const bus = asRecord(saved)
      const riders = asList(bus.riders).map(riderOfRow)
      return { ...bus, riders: riders.map(withPlace) }
    }
    return {
      ...state,
      maid: {
        ...maid,
        ...(here !== undefined && { here: withPlace(here as Placed) }),
      },
      ...(him.here !== undefined && {
        handyman: { ...him, here: withPlace(him.here as Placed) },
      }),
      ...(state.cleaners !== undefined && {
        cleaners: Object.fromEntries(
          Object.entries(asRecord(state.cleaners)).map(([id, saved]) => {
            const her = asRecord(saved)
            const { here } = her
            return [
              id,
              here === undefined
                ? her
                : { ...her, here: withPlace(here as Placed) },
            ]
          }),
        ),
      }),
      ...(state.chef !== undefined && {
        chef: chefInInn(asRecord(state.chef)),
      }),
      ...(state.valuer !== undefined && {
        valuer: valuerInInn(asRecord(state.valuer)),
      }),
      inspector: state.inspector
        ? {
            ...withPlace(state.inspector as Placed),
            noted: notedOfSave(asRecord(state.inspector).noted, mud),
          }
        : null,
      inspections: asList(state.inspections ?? []).map((each) =>
        named(INSPECTION_ROW, asList(each, INSPECTION_ROW.length)),
      ),
      bus: state.bus === undefined ? null : busInInn(state.bus),
      fixtures: fixturesInInn(world, state.fixtures),
      bins: { ...emptyIn(world, "bin"), ...asRecord(state.bins) },
      keys: { ...usualKeys(world, guests), ...asRecord(state.keys) },
      payments: asList(state.payments).map((paid) => {
        const all = PAYMENT_ROW.length
        const row = asList(paid, all - 1, all)
        return named(PAYMENT_ROW.slice(0, row.length), row)
      }),
      // Those of this inn: a new one is shut, and one there is no more is gone.
      doors,
      players: (state.players as readonly Placed[]).map(withPlace),
      guests,
      mice: miceInInn(world, state.mice),
      ...(typeof state.trevor === "object" &&
        state.trevor !== null && {
          trevor: withPlaces(state.trevor as Placed, (at) => inInn(world, at)),
        }),
      goose:
        typeof state.goose === "object" && state.goose !== null
          ? withPlaces(state.goose as Placed, (at) => inInn(world, at))
          : (state.goose ?? "notYet"),
      grudge: state.grudge ?? null,
      gooseReturns: state.gooseReturns ?? null,
      ...(state.hen !== undefined && {
        hen: henWithPlaces(state.hen as Hen, (at) =>
          inInn(world, at as RoomPlace),
        ),
      }),
      ...(typeof state.bees === "object" &&
        state.bees !== null && {
          bees: withPlaces(state.bees as Placed, (at) => inInn(world, at)),
        }),
      ...(state.raccoon !== undefined && {
        raccoon: withPlaces(state.raccoon as Placed, (at) => inInn(world, at)),
      }),
      ...(state.choir !== undefined && {
        choir: choirInInn(world, state.choir),
      }),
      bat: batInInn(world, state.bat),
      ...(state.dog !== undefined && {
        dog: withPlaces(asRecord(state.dog) as Placed, (at) =>
          inInn(world, at),
        ),
      }),
      ...(state.skunk !== undefined && {
        skunk: withPlaces(state.skunk as Placed, (at) => inInn(world, at)),
      }),
      ring: state.ring ?? null,
      ...(state.walker !== undefined && {
        walker: withPlaces(state.walker as Placed, (at) => inInn(world, at)),
      }),
      ...(state.seance !== undefined && {
        seance: withTeethInInn(world, asRecord(state.seance)),
      }),
      ...(state.snowFight !== undefined && {
        snowFight: snowFightInInn(world, state.snowFight),
      }),
      ...(state.toddler !== undefined && {
        toddler: withPlaces(state.toddler as Placed, (at) => inInn(world, at)),
      }),
      ...(state.strayBob !== undefined && {
        strayBob: withPlace(state.strayBob as Placed),
      }),
      ...(state.stories !== undefined && {
        stories: storiesOfRows(world, state.stories, withPlace),
      }),
      brokenBed: brokenBedInInn(state.brokenBed, (spare) =>
        standingSpot(spare.room, inInn(world, spare)),
      ),
      shoe: state.shoe ?? null,
      mud: mud.flatMap((each) => {
        const placed = inInn(world, each)
        return isOnNothing(world, each.room, placed) ? [] : [placed]
      }),
      // What a save doesn't have is put away.
      litter: {
        ...allPutAway(world),
        ...thingsInInn(state.litter, (id) => sizeOf(world, id)),
      },
      webs: websOfSave(world, state.webs),
      boards: ofList(boardsOf(world), state.boards, (said) =>
        said === 1 ? "mended" : said,
      ),
      junk,
      bell: state.bell ?? null,
      lockedIn: state.lockedIn ?? null,
      oldKeys: thingsInInn(
        ofList(OLD_KEYS, state.oldKeys, ofRow),
        () => CONFIG.lockedIn.keySize,
      ),
      phone: phoneOfSave(state.phone),
      ...{ feud: state.feud ?? null, feudWaits: state.feudWaits ?? null },
      nap: state.nap ?? null,
      foam: foamInInn(world, state.foam),
      closedRooms: state.closedRooms ?? [],
      stormHit: state.stormHit ?? {},
      reopensOn: state.reopensOn ?? {},
      innOwns: state.innOwns ?? [],
      kitchen: state.kitchen ?? null,
      ...(state.bar !== undefined && {
        bar: barInInn(world, state.bar, withPlace),
      }),
      extras: state.extras ?? NO_EXTRAS,
      clocks:
        state.clocks === undefined
          ? null
          : {
              ...asRecord(state.clocks),
              all: asList(asRecord(state.clocks).all).map(clockOfSave),
            },
      wrongHook: state.wrongHook ?? null,
      fire: { ...NOT_BEGUN, ...(state.fire as Partial<GameState["fire"]>) },
      smoke: state.smoke ?? null,
      stormIn: state.stormIn ?? null,
      troubles: troublesOfNumbers(state.troubles),
      cans: {
        ...emptyIn(world, "can"),
        ...(state.cans !== undefined && asRecord(state.cans)),
      },
      dumpsters: {
        ...emptyIn(world, "dumpster"),
        ...(state.dumpsters !== undefined && asRecord(state.dumpsters)),
      },
      party: state.party
        ? {
            ...asRecord(state.party),
            friends: asList(asRecord(state.party).friends).map((friend) =>
              withPlace(friend as Placed),
            ),
          }
        : null,
      partyWaits: state.partyWaits ?? null,
      wedding: state.wedding ?? null,
      tips: state.tips ?? 0,
      bags: thingsInInn(state.bags, (id) => bagSizeOf(id, CONFIG)),
      towels: thingsInInn(state.towels, () => CONFIG.towel.size),
      cups: thingsInInn(state.cups, () => CONFIG.coffee.cupSize),
      trays: thingsInInn(state.trays, () => CONFIG.breakfast.traySize),
      keepsakes: thingsInInn(state.keepsakes, () => CONFIG.keepsakes.size),
      linen: thingsInInn(state.linen, () => CONFIG.linen.size),
      luggage: thingsInInn(luggageOfSave(state.luggage), (id) =>
        luggageSizeOf(id, CONFIG),
      ),
      cart:
        state.cart === undefined
          ? cartAtHome(world, CONFIG)
          : thingsInInn({ cart: state.cart }, () => CONFIG.luggage.cart.size)
              .cart,
      numbers: thingsInInn(
        ofList(numbersOf(world), state.numbers, ofRow),
        () => CONFIG.numbers.size,
      ),
      wrongNumbers: state.wrongNumbers ?? {},
      leaks: leaksInInn(world, state.leaks),
      buckets: thingsInInn(
        bucketsOfRows(state.buckets),
        () => CONFIG.leaks.bucketSize,
      ),
      laundry: {
        ...firstLaundry(CONFIG),
        ...(state.laundry !== undefined && asRecord(state.laundry)),
      },
    }
  }
