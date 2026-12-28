import { stateOf as innOf } from "@/src/sim/check"
import {
  isDay,
  isId,
  isRandom,
  isStep,
  isTrue,
  keyOf,
  listOf,
  orNull,
  maybe,
  recordOf,
  setOf,
  where,
  whole,
  type Is,
} from "@/src/shared/sim/is"
import { placesIn } from "@/src/sim/check/places"
import { configOf } from "./config"
import { GUN_STEPS } from "@/src/outside/combat/sim/raid/betters"
import { isGunId, isRounds } from "@/src/outside/combat/sim/raid/check"
import {
  isBags,
  isLeft,
  isRescued,
  isLoot,
  isNight,
  isPackIn,
  isLootList,
  isYardOfTown,
  listed,
} from "@/src/outside/town/sim/check"
import {
  blueWith,
  LOOT,
  MEALS,
  placesIn as placesOfPack,
  WARES,
} from "@/src/outside/town/sim/gives"
import { LINES } from "@/src/outside/town/sim/lines"
import { roomOfChest } from "@/src/outside/town/sim/chest"
import { SHELVES } from "@/src/outside/town/sim/numbers"
import { hasSuch, isWellPacked } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { worldOf } from "@/src/sim/wings"
import type { World } from "@/src/sim/world"
import { MAP_IDS } from "@/src/outside/combat/sim/yard/arena"
import { isFoughtBy } from "@/src/outside/combat/sim/yard/check"
import { AIR, airHeld } from "./air"
import { BATTERY, hasStep } from "./scrubber"
import { areEventsIn, withInnsOwn } from "./events/check"
import { FULL, isBarrelRight } from "./barrel"
import { TANK } from "./generator"
import type { Breakfast } from "./breakfast"
import type { Tonight } from "./tonight"
import type { Tip } from "./barter"
import { FAVORS, type Favor } from "./favors"
import type { Before, Meanwhile } from "./meanwhile"
import { isOut, type Person } from "./people"
import { PORTIONS } from "./portions"
import { areStories } from "./stories/check"
import type {
  Resident,
  Look,
  NightNews,
  Opening,
  Talk,
  Town,
  WholeState,
} from "./state"

/* Whether data from a friend's window is a whole game. */

/** As much air as there can be, whatever the scrubber is like */
const MOST_AIR = AIR.holds + AIR.holdsMore
/** As many as a backpack ever has */
const MOST_PLACES = placesOfPack(["backpack"])
/** More guests would only be there to hold a window up. */
const MOST = 500
const MOST_HEARTS = 100

const isOneOfThem = (world: World): Is<Resident> => {
  const { isPlace, isThrough } = placesIn(world)
  return recordOf<Resident>({
    ...{ since: isDay, place: isPlace, through: maybe(isThrough) },
    seat: maybe(
      keyOf(Object.fromEntries(world.seats.map(({ id }) => [id, 0]))),
    ),
    hungry: maybe(isTrue),
    thirsty: maybe(isTrue),
    thanked: setOf(isId),
  })
}

const isMadeSoOften = where(
  listOf(whole(0, 1000)),
  ({ length }: readonly number[]) => length <= GUN_STEPS,
)
const areMade = recordOf<NonNullable<Town["made"]>>({
  ...{ shotgun: maybe(isMadeSoOften), nailer: maybe(isMadeSoOften) },
})

const townIn = (world: World): Is<Town> => {
  const isRoom = keyOf(world.guestRooms)
  const isOne = maybe(isOneOfThem(world))
  const isHeard = keyOf({
    armorer: 0,
    baker: 0,
    sally: 0,
    lyle: 0,
    auguste: 0,
    ramona: 0,
    villa: 0,
    fridge: 0,
  })
  return recordOf<Town>({
    ...{ seed: isRandom, nights: isDay, map: maybe(keyOf(MAP_IDS)) },
    today: maybe(
      recordOf<NonNullable<Town["today"]>>({
        ...{ day: isDay, trips: whole(1, 100_000), left: maybe(isLeft) },
      }),
    ),
    before: maybe(
      listed(
        recordOf<Before>({
          guests: listed(orNull(isId)),
          ...{ isDark: maybe(isTrue), isFireLow: maybe(isTrue) },
          ...{ isAirBad: maybe(isTrue), lost: maybe(isLootList) },
        }),
      ),
    ),
    errands: maybe(setOf(isId)),
    stock: recordOf<Town["stock"]>(
      Object.fromEntries(
        LOOT.map((each) => [each, whole(0, 100_000)]),
      ) as Readonly<Record<LootId, Is<number>>>,
    ),
    // In the largest one here, and by what they own below
    ...{
      chest: isPackIn(roomOfChest(SHELVES.most)),
      packs: listed(isPackIn(MOST_PLACES)),
    },
    shelves: maybe(whole(1, SHELVES.most)),
    barrel: maybe(
      recordOf<NonNullable<Town["barrel"]>>({
        ...{ since: isStep, left: whole(0, FULL) },
      }),
    ),
    ...{ luxuries: maybe(isTrue), fevered: maybe(isDay) },
    asked: maybe(setOf(isId)),
    tips: maybe(listOf(recordOf<Tip>({ spot: isId, what: isLoot }))),
    favor: maybe(
      recordOf<Favor>({
        ...{ guest: isId, what: keyOf(FAVORS.pays), since: isStep },
        ...{ over: maybe(keyOf({ got: 0, never: 0 })), said: maybe(isStep) },
      }),
    ),
    opened: maybe(whole(1, PORTIONS.box - 1)),
    openedWater: maybe(whole(1, PORTIONS.box - 1)),
    tonight: maybe(
      recordOf<Tonight>({
        ...{ day: isDay, dish: keyOf({ soup: 0, usual: 0, feast: 0 }) },
      }),
    ),
    dishes: maybe(isTrue),
    breakfast: maybe(
      recordOf<Breakfast>({
        ...{ day: isDay, carries: maybe(isId), had: setOf(isId) },
        set: maybe(
          recordOf<NonNullable<Breakfast["set"]>>({
            since: isStep,
            how: keyOf({ thin: 0, proper: 0, alone: 0 }),
          }),
        ),
        isOver: maybe(isTrue),
      }),
    ),
    looks: maybe(
      listed(
        recordOf<Look>({
          ...{ since: isStep, stands: maybe(isTrue), buyer: maybe(isId) },
          ...{ maker: maybe(isRescued), stove: maybe(isTrue) },
        }),
      ),
    ),
    unpacks: maybe(listed(keyOf({ now: 0, known: 0 }))),
    ...{ tank: whole(0, TANK.holds), air: maybe(whole(0, MOST_AIR - 1)) },
    battery: maybe(whole(0, BATTERY.runs - 1)),
    airing: maybe(isStep),
    // It is never there between two steps.
    outThere: (value): value is undefined => value === undefined,
    ...{ had: setOf(isLoot), heard: setOf(isHeard), bags: isBags },
    people: listed(
      recordOf<Person>({
        ...{ at: keyOf({ inn: 0, street: 0 }), hearts: whole(0, MOST_HEARTS) },
        blue: maybe(whole(0, MOST_HEARTS)),
        ...{ arms: setOf(isGunId), rounds: isRounds },
      }),
    ),
    ...{ owns: setOf(keyOf(WARES)), made: maybe(areMade) },
    ...{ meals: listed(setOf(keyOf(MEALS))) },
    teller: maybe(isId),
    leaver: maybe(isId),
    unseen: maybe(isTrue),
    residents: recordOf<Town["residents"]>({
      ...{
        armorer: isOne,
        baker: isOne,
        sally: isOne,
        lyle: isOne,
        auguste: isOne,
        ramona: isOne,
      },
    }),
    bread: maybe(
      recordOf<NonNullable<Town["bread"]>>({
        ...{ day: isDay, loaves: whole(0, 100), coffee: maybe(isTrue) },
        wanted: listOf(
          recordOf<NonNullable<Town["bread"]>["wanted"][number]>({
            ...{ guest: isId, since: isStep },
          }),
        ),
        had: setOf(isId),
      }),
    ),
    carries: setOf(isId),
    talks: listed(
      recordOf<Talk>({ who: isId, line: keyOf(LINES), page: whole(0, 20) }),
    ),
    hasDined: maybe(isTrue),
    supplied: maybe(
      recordOf<NonNullable<Town["supplied"]>>({
        ...{ day: isDay, food: maybe(setOf(isId)), water: maybe(setOf(isId)) },
      }),
    ),
    ...{ rests: setOf(isId), night: maybe(isNight) },
    events: maybe(areEventsIn(world)),
    stories: maybe(areStories),
    opening: maybe(
      recordOf<Opening>({
        ...{
          at: keyOf({ wakes: 0, seeks: 0, pours: 0, lights: 0, title: 0 }),
          since: isStep,
        },
        took: setOf(keyOf({ siphon: 0, pistol: 0, can: 0 })),
        nearest: maybe(
          recordOf<NonNullable<Opening["nearest"]>>({
            ...{ doors: isStep, since: isStep },
          }),
        ),
        lit: maybe(listed(isStep)),
        ...{ waits: maybe(isStep), skips: setOf(isId) },
      }),
    ),
    news: maybe(
      listed(
        recordOf<NightNews>({
          kind: keyOf({ home: 0, dawn: 0, down: 0, noAir: 0 }),
          lost: maybe(isLootList),
          ...{ at: isStep, brought: isLootList, rescued: maybe(isRescued) },
          meanwhile: maybe(
            recordOf<Meanwhile>({
              ...{ waits: whole(0, MOST), rings: maybe(isTrue) },
              ...{ left: listOf(isRoom), gaveUp: whole(0, MOST) },
              out: setOf(keyOf({ power: 0, fire: 0, air: 0 })),
              battery: maybe(whole(1, 24)),
            }),
          ),
        }),
      ),
    ),
  })
}

const isJust = (all: object, ids: readonly string[]) =>
  Object.keys(all).length === ids.length &&
  ids.every((id) => Object.hasOwn(all, id))

/** All of these are players, though it needn't be all of them. */
const isOfThem = (all: object | undefined, ids: readonly string[]) =>
  Object.keys(all ?? {}).every((id) => ids.includes(id))

/** Whoever lives in a room was saved, and nobody has more blue hearts than there are. */
const areTheirsRight = ({ town, livedIn = {} }: WholeState) =>
  !town ||
  (Object.values(livedIn).every((who) => Object.hasOwn(town.residents, who)) &&
    Object.values(town.people).every(
      ({ blue = 0 }) => blue <= blueWith(town.owns),
    ))

/** Who is out in the town fights there, nobody else does, and nobody is out without that. */
const isTownRight = ({ yard, town, players }: WholeState) => {
  const ids = players.map(({ id }) => id)
  const out = ids.filter((id) => isOut({ town }, id))
  return (
    !town ||
    (isJust(town.people, ids) &&
      (town.night !== undefined) === out.length > 0 &&
      (!town.night || isJust(town.night.packs, out)) &&
      isOfThem(town.night?.leaves, out) &&
      isOfThem(town.news, ids) &&
      isOfThem(town.before, ids) &&
      (!yard || isJust(yard.fighters, out)))
  )
}

/** The air is no better than the scrubber can make it, which has a battery if one is charged. */
const isAirRight = (state: WholeState) =>
  (state.town?.air ?? 0) < airHeld(state) &&
  (state.town?.battery === undefined || hasStep(state, "battery"))

const isStoreRight = ({ yard, town, players, projects }: WholeState) =>
  (!projects?.shelves || (town?.shelves ?? 0) === projects.shelves.stage) &&
  (!town || isWellPacked(town.chest, roomOfChest(town.shelves))) &&
  Object.values(town?.packs ?? {}).every(
    (pack) =>
      isWellPacked(pack, placesOfPack(town!.owns)) &&
      pack.every(({ what }, i) => !hasSuch(pack.toSpliced(i, 1), what)),
  ) &&
  isOfThem(
    town?.looks,
    players.map(({ id }) => id),
  ) &&
  isOfThem(
    town?.unpacks,
    players.map(({ id }) => id),
  ) &&
  (yard?.arena === "street") === (town?.night !== undefined) &&
  (!town?.night || yard?.map === town.map)

/**
 * The state in this data, or null if any of it is wrong: of the inn, which is checked as it
 * is without anything outside, and of what there is outside. With a town it goes by the numbers
 * of one, as the game does.
 */
export const stateOf = (data: unknown, world: World): WholeState | null => {
  if (typeof data !== "object" || data === null) return null
  const { yard, town, ...rest } = data as Partial<WholeState>
  const config = configOf(data)
  const inn = innOf(town ? withInnsOwn(rest, config) : rest, world, config)
  if (!inn || !maybe(isYardOfTown)(yard)) return null
  if (!maybe(townIn(worldOf(world, inn)))(town)) return null
  if (yard && !town && !isFoughtBy(yard, inn.players)) return null
  const state = data as WholeState
  return isTownRight(state) &&
    isStoreRight(state) &&
    isBarrelRight(state) &&
    isAirRight(state) &&
    areTheirsRight(state)
    ? state
    : null
}
