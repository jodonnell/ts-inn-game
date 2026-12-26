import { brokenIn } from "../boards"
import { junkOf } from "../junk"
import { CONFIG, type Config } from "../config"
import { stepsIn } from "../clock"
import { isAnyOn, isVessel } from "../cooking"
import { COURSES, perCourse } from "../recipes"
import { linenIdsOf } from "../linen"
import { luggageSizeOf } from "../luggage"
import { isSandwich } from "./guests"
import { bagKindOf, bagSizeOf } from "../litter"
import { leakSpots } from "../leaks"
import type {
  Cooked,
  Bucket,
  FixtureState,
  Laundry,
  Linen,
  Load,
  Towels,
  Tray,
  GameState,
  KeyHolder,
  Loose,
  Mud,
  WebState,
  BoardState,
  Whereabouts,
  Cart,
  Luggage,
} from "../state"
import { middleOf, type Litter, type World } from "../world"
import {
  type Is,
  type Size,
  type Fields,
  MOST_IN_LIST,
  isRecord,
  recordOf,
  areOf,
  perId,
  listOf,
  maybe,
  orNull,
  isWhole,
  where,
  whole,
  keyOf,
  isBoolean,
  isId,
  isMinute,
  isStep,
  isTrue,
  idsOf,
} from "@/src/shared/sim/is"
import { placesIn, isPerson } from "./places"

/** Whether there is only in a pan what burns in it. */
const isPanOf = (id: string, pan: Tray, { recipes }: Config): boolean =>
  COURSES.every(
    (course) =>
      pan[course] === undefined ||
      (pan[course] === "burnt" && recipes[course].vessel === id),
  )
const isCooked = keyOf<Cooked>({ good: 0, burnt: 0 })
const isLinenKind = keyOf<Linen["is"]>({ used: 0, wet: 0, clean: 0 })

/** Whether this data is a patch of mud, wherever it lies. */
export const isMudPatch = (config: Config = CONFIG): Is<Mud> =>
  recordOf<Mud>({
    x: isWhole,
    y: isWhole,
    id: isId,
    width: whole(1, config.mudPatch.width),
    height: whole(1, config.mudPatch.height),
    work: whole(0, config.mudWorkSteps - 1),
  })

/** What is checked of the things in an inn, by the names of a state. */
export const thingsIn = (
  world: World,
  config: Config,
): Pick<
  Fields<GameState>,
  | "fixtures"
  | "litter"
  | "bins"
  | "cans"
  | "dumpsters"
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "oldKeys"
  | "keepsakes"
  | "linen"
  | "luggage"
  | "cart"
  | "numbers"
  | "wrongNumbers"
  | "leaks"
  | "buckets"
  | "laundry"
  | "webs"
  | "boards"
  | "junk"
  | "keys"
  | "doors"
  | "mud"
> => {
  const { isInRoom, isGuestRoom } = placesIn(world)
  const isMud = where(isMudPatch(config), (mud) => isInRoom(middleOf(mud)))

  const { beds, hallway, lobby } = config.leaks.over
  const leaks = beds + hallway + lobby

  const fixtures = Object.values(world.rooms).flatMap((room) => room.fixtures)
  const litter = Object.values(world.rooms).flatMap((room) => room.litter)
  const litterIds = idsOf(litter)
  type Lying = Extract<Whereabouts, { kind: "floor" }>
  /** On a floor of the inn, with its middle in a room, if it is this size. */
  const isLyingOf = ({ width, height }: Size): Is<Lying> =>
    where(
      recordOf<Lying>({ kind: keyOf({ floor: 0 }), x: isWhole, y: isWhole }),
      ({ x, y }) => isInRoom(middleOf({ x, y, width, height })),
    )
  const isCarried = recordOf<Extract<Whereabouts, { kind: "carried" }>>({
    kind: keyOf({ carried: 0 }),
    by: isId,
  })
  /** On a floor, in hand, or put away, or used or in the wash if it is towels. */
  const isWhereabouts = (thing: Litter): Is<Whereabouts> => {
    const isLying = isLyingOf(thing)
    const isPutAway = recordOf<Extract<Whereabouts, { kind: "putAway" }>>({
      kind: keyOf({ putAway: 0 }),
    })
    const isUsed = recordOf<Extract<Whereabouts, { kind: "used" }>>({
      kind: keyOf({ used: 0 }),
    })
    const isInWash = recordOf<Extract<Whereabouts, { kind: "inWash" }>>({
      kind: keyOf({ inWash: 0 }),
    })
    const isToReplace = (data: unknown) => isUsed(data) || isInWash(data)
    // Most of them are put away.
    return (data): data is Whereabouts =>
      isPutAway(data) ||
      isLying(data) ||
      isCarried(data) ||
      (thing.kind === "towels" && isToReplace(data))
  }
  /** Bags, towels, cups or linen of one of these sizes by their ids, which no thing of the inn has. */
  const isLoose = (
    sizeOf: (id: string) => Size,
  ): Is<Readonly<Record<string, Loose>>> => {
    const isLying = (id: string, at: unknown) => isLyingOf(sizeOf(id))(at)
    return (data): data is Readonly<Record<string, Loose>> =>
      isRecord(data) &&
      Object.keys(data).length <= MOST_IN_LIST &&
      Object.entries(data).every(
        ([id, at]) =>
          isId(id) && !litterIds.has(id) && (isLying(id, at) || isCarried(at)),
      )
  }
  const isCount = whole(2, config.canHolds)
  /** Only a big bag says how many are in it. */
  const isBags: Is<GameState["bags"]> = (data): data is GameState["bags"] =>
    isRecord(data) &&
    Object.entries(data).every(
      ([id, bag]) =>
        !isRecord(bag) ||
        !Object.hasOwn(bag, "count") ||
        (bagKindOf(id) === "bigBag" && isCount(bag.count)),
    ) &&
    isLoose((id) => bagSizeOf(id, config))(
      Object.fromEntries(
        Object.entries(data).map(([id, bag]) => {
          if (!isRecord(bag)) return [id, bag]
          const { count: _, ...at } = bag
          void _
          return [id, at]
        }),
      ),
    )
  /** As many sheets or towels as there can be: far fewer, but nobody counts on it. */
  const isStock = whole(0, MOST_IN_LIST)
  const isLoad = where(
    recordOf<Load>({
      // How many one can bring goes by whether they have a basket: see together.ts.
      ...{ sheets: whole(0, config.shop.basket.holds), towels: isStock },
      until: isMinute,
    }),
    ({ sheets, towels }) => sheets + towels > 0,
  )
  /** Only of rooms that have any */
  const isLent: Is<Laundry["lent"]> = (data): data is Laundry["lent"] =>
    isRecord(data) &&
    Object.entries(data).every(
      ([room, count]) => isGuestRoom(room) && isStock(count) && count > 0,
    )
  /** With the spare ones to buy, which not every inn has: see together.ts. */
  const mostSheets = linenIdsOf(world, { innOwns: ["spareLinen"] }, config)
  const isLaundry = recordOf<Laundry>({
    ...{ sheets: whole(0, mostSheets.length), towels: isStock },
    lent: isLent,
    ...{ washer: orNull(isLoad), dryer: orNull(isLoad) },
  })
  /** The same, or on the cart. */
  const isLuggage: Is<GameState["luggage"]> = (
    data,
  ): data is GameState["luggage"] =>
    isRecord(data) &&
    Object.keys(data).length <= MOST_IN_LIST &&
    Object.entries(data).every(
      ([id, at]) =>
        isOnCart(at) || isLoose(() => luggageSizeOf(id, config))({ [id]: at }),
    )
  const isOnCart = recordOf<Extract<Luggage, { kind: "onCart" }>>({
    kind: keyOf({ onCart: 0 }),
  })
  const isWay = whole(-1, 1)
  const isPushed = recordOf<Extract<Cart, { kind: "carried" }>>({
    kind: keyOf({ carried: 0 }),
    by: isId,
    ahead: recordOf<Extract<Cart, { kind: "carried" }>["ahead"]>({
      ...{ x: isWay, y: isWay },
    }),
  })
  const isCart: Is<Cart> = (data): data is Cart =>
    isLyingOf(config.luggage.cart.size)(data) || isPushed(data)
  /** The same for what says more than where it is. */
  const isLooseWith =
    <T>(
      size: Size,
      more: Readonly<Record<string, Is<unknown>>>,
    ): Is<Readonly<Record<string, T>>> =>
    (data): data is Readonly<Record<string, T>> => {
      if (!isRecord(data)) return false
      const places = Object.entries(data).flatMap(([id, each]) => {
        if (!isRecord(each)) return []
        if (!Object.entries(more).every(([key, is]) => is(each[key]))) return []
        const at = Object.entries(each).filter(
          ([key]) => !Object.hasOwn(more, key),
        )
        return [[id, Object.fromEntries(at)] as const]
      })
      return (
        places.length === Object.keys(data).length &&
        isLoose(() => size)(Object.fromEntries(places))
      )
    }
  const isFixture = ({ type, workSteps }: (typeof fixtures)[number]) =>
    where(
      recordOf<FixtureState>({
        done: isBoolean,
        work: whole(0, workSteps - 1),
        linen: maybe(keyOf({ used: 0, none: 0 })),
        // How many it can hold goes by what the inn has: see together.ts.
        cups: maybe(whole(1, MOST_IN_LIST)),
      }),
      // Only a bed has linen, and a used one isn't made before it is stripped.
      // There is coffee in a machine for as long as there are cups of it.
      ({ done, work, linen, cups }) =>
        !(done && work > 0) &&
        (cups !== undefined) === (type === "coffee" && done) &&
        (linen === undefined || (type === "bed" && !done)) &&
        !(linen === "used" && work > 0),
    )

  const websOfInn = idsOf(
    Object.values(world.rooms).flatMap(({ webs = [] }) => webs),
  )
  const isSwept = recordOf<Extract<WebState, { work: number }>>({
    work: whole(1, config.cobweb.workSteps - 1),
  })
  const isGone = recordOf<Extract<WebState, { backAt: number }>>({
    backAt: isMinute,
  })
  const isWeb: Is<WebState> = (data): data is WebState =>
    isGone(data) || isSwept(data)

  const isBegun = recordOf<Exclude<BoardState, string>>({
    work: whole(1, config.board.workSteps - 1),
  })
  const isBoard: Is<BoardState> = (data): data is BoardState =>
    data === "mended" || isBegun(data)

  const junk = junkOf(world)
  const isJunk: Is<GameState["junk"]> = (data): data is GameState["junk"] =>
    isRecord(data) &&
    Object.entries(data).every(([id, each]) => {
      const piece = junk.get(id)
      if (!piece || each === "gone") return piece !== undefined
      const { workSteps } = config.cellar.junk[piece.kind]
      return recordOf({ work: whole(1, workSteps - 1) })(each)
    })

  const isHolder: Is<KeyHolder> = (data) => data === "rack" || isPerson(data)

  return {
    fixtures: perId(
      fixtures.map((fixture) => [fixture.id, isFixture(fixture)]),
    ),
    litter: perId(litter.map((thing) => [thing.id, isWhereabouts(thing)])),
    bins: perId(
      Object.entries(world.rooms).flatMap(([room, { bin }]) =>
        // With the bigger ones, which not every inn has: see together.ts.
        bin ? [[room, whole(0, config.innShop.biggerBins.holds)]] : [],
      ),
    ),
    cans: perId(
      Object.entries(world.rooms).flatMap(([room, { can }]) =>
        can ? [[room, whole(0, config.canHolds)]] : [],
      ),
    ),
    dumpsters: perId(
      Object.entries(world.rooms).flatMap(([room, { dumpster }]) =>
        dumpster ? [[room, whole(0, config.garbage.binHolds)]] : [],
      ),
    ),
    bags: isBags,
    towels: isLooseWith<Towels>(config.towel.size, {
      is: isLinenKind,
      count: whole(1, MOST_IN_LIST),
    }),
    cups: isLoose(() => config.coffee.cupSize),
    // It gets cold from when anything is on it, and is used once there no longer is.
    trays: where(
      isLooseWith<Tray>(config.breakfast.traySize, {
        ...perCourse(() => maybe(isCooked)),
        since: maybe(isStep),
        warm: maybe(isStep),
        fillings: maybe(isSandwich),
        used: maybe(isTrue),
        for: maybe(isId),
      }),
      (trays) =>
        Object.entries(trays).every(
          ([id, tray]) =>
            (tray.warm === undefined || tray.kind === "floor") &&
            (tray.sandwich !== undefined) === (tray.fillings !== undefined) &&
            (!isAnyOn(tray) || (tray.since !== undefined && !tray.used)) &&
            // Food is somebody's as long as it is on there.
            (tray.for === undefined || isAnyOn(tray)) &&
            // A pan is only taken with something burnt in it.
            !(isVessel(id) && (tray.used || !isPanOf(id, tray, config))),
        ),
    ),
    oldKeys: isLoose(() => config.lockedIn.keySize),
    keepsakes: isLoose(() => config.keepsakes.size),
    linen: isLooseWith<Linen>(config.linen.size, { is: isLinenKind }),
    luggage: isLuggage,
    cart: orNull(isCart),
    numbers: isLoose(() => config.numbers.size),
    wrongNumbers: areOf(
      new Set(Object.keys(world.guestRooms)),
      (data): data is string => isGuestRoom(data),
    ),
    leaks: areOf(
      idsOf(leakSpots(world, config)),
      whole(
        -leaks * stepsIn(config.leaks.every, config),
        config.leaks.spillSteps - 1,
      ),
    ),
    buckets: isLooseWith<Bucket>(config.leaks.bucketSize, {
      water: whole(0, config.leaks.holds),
    }),
    laundry: isLaundry,
    webs: areOf(websOfInn, isWeb),
    boards: areOf(brokenIn(world), isBoard),
    junk: isJunk,
    keys: perId(Object.keys(world.guestRooms).map((room) => [room, isHolder])),
    doors: perId(
      Object.values(world.rooms).flatMap((room) =>
        room.doors.map(({ id, isArch }): [string, Is<boolean>] => [
          id,
          isArch ? isTrue : isBoolean,
        ]),
      ),
    ),
    mud: listOf(isMud),
  }
}
