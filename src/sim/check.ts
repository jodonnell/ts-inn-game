import { bedOf } from "./beds"
import { bedIdOf } from "./betterBeds"
import { barIn } from "./check/bar"
import { eventsIn } from "./check/events"
import { geyserIn } from "./check/geyser"
import { guestIn, isReason } from "./check/guests"
import {
  type Is,
  MOST_DAYS,
  MOST_MONEY,
  recordOf,
  areOf,
  listOf,
  setOf,
  maybe,
  orNull,
  where,
  isWhole,
  whole,
  keyOf,
  isId,
  isStep,
  isTrue,
  isMinute,
  isRandom,
  isDay,
} from "./check/is"
import { placesIn } from "./check/places"
import { playerIn } from "./check/players"
import { storiesIn } from "./check/stories"
import { thingsIn } from "./check/things"
import { goesTogether } from "./check/together"
import { CONFIG, type Config } from "./config"
import { allTrayIds } from "./cooking"
import { MENU } from "./menu"
import { perCourse } from "./recipes"
import { stepsToPress } from "./kitchen"
import type { LineId } from "./dialogue"
import { REPEATS } from "./parrot"
import type {
  Fire,
  GameState,
  Kitchen,
  Portions,
  Payment,
  WrongHook,
  Tip,
} from "./state"
import { worldOf } from "./wings"
import type { World } from "./world"
import { townIn } from "./town/check"
import { isYard } from "./yard/check"

/*
 * Checks a state that came from outside: from another player, or a save. It
 * must be one that this world could have, so that nothing that reads it can
 * fail. It isn't checked whether a game could have led to it.
 *
 * Each type of the state has its fields listed here once. One that is missing
 * fails the type check, and a field that isn't listed is refused, so every test
 * of a whole story fails until it is.
 *
 * What it is checked with is in check/: what goes together, in together.ts.
 */

/** What each world and config are checked with, as it takes long to put together. */
const CHECKS = new WeakMap<World, WeakMap<Config, Is<GameState>>>()

/** The doors of an inn, by their ids. */
const doorsIn = ({ rooms }: World): ReadonlySet<string> =>
  new Set(
    Object.values(rooms).flatMap(({ doors }) => doors.map(({ id }) => id)),
  )

/** The beds of guests, by their ids. */
const bedsOf = (world: World) =>
  Object.fromEntries(
    Object.keys(world.guestRooms).flatMap((room) => {
      const bed = bedOf(world, room)
      return bed ? [[bed.id, 0]] : []
    }),
  )

/** So many portions of each that breakfast is made of. */
const isFood = recordOf<Portions>(perCourse(() => maybe(whole(0, 100))))

/** Whether it is something that the parrot repeats. */
const isRepeated: Is<LineId> = (data): data is LineId =>
  REPEATS.some((line) => line === data)

/** Whether each part of a state is right by itself. */
const stateIn = (world: World, config: Config): Is<GameState> => {
  const known = CHECKS.get(world)?.get(config)
  if (known) return known
  const { isGuestRoom } = placesIn(world)
  const isState = recordOf<GameState>({
    step: isStep,
    playFrom: orNull(isStep),
    random: isRandom,
    players: listOf(playerIn(world, config)),
    guests: listOf(guestIn(world, config)),
    pileUp: maybe(isWhole),
    geyser: maybe(geyserIn(world, config)),
    fire: recordOf<Fire>({
      fed: isMinute,
      work: whole(0, config.fire.workSteps - 1),
    }),
    payments: listOf(
      recordOf<Payment>({
        guest: isId,
        room: isGuestRoom,
        amount: whole(0, MOST_MONEY),
        fullPrice: whole(0, MOST_MONEY),
        stars: whole(config.stars.least, config.stars.most),
        reasons: setOf(isReason),
        paidAt: isStep,
        review: maybe(isTrue),
      }),
    ),
    takenBefore: whole(0, MOST_MONEY),
    eggMoney: maybe(whole(1, MOST_MONEY)),
    junkSpent: maybe(
      recordOf({
        wood: whole(0, MOST_MONEY),
        metal: whole(0, MOST_MONEY),
        paid: whole(0, MOST_MONEY),
      }),
    ),
    tips: whole(0, MOST_MONEY),
    rewards: maybe(
      listOf(recordOf<Tip>({ amount: whole(0, MOST_MONEY), paidAt: isStep })),
    ),
    spent: recordOf<GameState["spent"]>({
      mortgage: whole(0, MOST_MONEY),
      shop: whole(0, MOST_MONEY),
      wages: whole(0, MOST_MONEY),
      fines: maybe(whole(1, MOST_MONEY)),
      stolen: maybe(whole(1, MOST_MONEY)),
    }),
    earned: maybe(
      where(
        recordOf<NonNullable<GameState["earned"]>>({
          inAll: whole(0, MOST_MONEY),
          day: isDay,
          onDay: whole(0, MOST_MONEY),
        }),
        ({ inAll, onDay }) => onDay <= inAll,
      ),
    ),
    paidUp: whole(-1, MOST_DAYS),
    wrongHook: orNull(
      recordOf<WrongHook>({
        ...{ key: isGuestRoom, hook: isGuestRoom, told: maybe(isId) },
      }),
    ),
    wings: maybe(
      areOf(
        new Set(Object.keys(world.wings ?? {})),
        recordOf<NonNullable<GameState["wings"]>[string]>({
          ...{ opensOn: isDay, isOpen: maybe(isTrue) },
        }),
      ),
    ),
    noVacancy: maybe(isTrue),
    closedRooms: setOf(isGuestRoom),
    stormHit: areOf(new Set(Object.keys(world.guestRooms)), isStep),
    reopensOn: areOf(new Set(Object.keys(world.guestRooms)), isDay),
    innOwns: setOf(
      keyOf<GameState["innOwns"][number]>({
        ...config.innShop,
        ...Object.fromEntries(
          Object.keys(world.guestRooms).map((room) => [bedIdOf(room), 0]),
        ),
      }),
    ),
    parrot: maybe(
      recordOf<NonNullable<GameState["parrot"]>>({
        heard: maybe(isRepeated),
        says: maybe(
          recordOf<NonNullable<NonNullable<GameState["parrot"]>["says"]>>({
            line: isRepeated,
            since: isStep,
          }),
        ),
      }),
    ),
    cat: maybe(
      recordOf<NonNullable<GameState["cat"]>>({
        random: isRandom,
        on: maybe(keyOf(bedsOf(world))),
        until: isMinute,
      }),
    ),
    ajar: maybe(areOf(doorsIn(world), isStep)),
    kitchen: orNull(
      recordOf<Kitchen>({
        opensOn: isDay,
        ...perCourse(() => maybe(isStep)),
        eaten: maybe(
          where(
            areOf(
              new Set(allTrayIds(config)),
              recordOf({ room: isGuestRoom, until: isMinute }),
            ),
            (eaten) => Object.keys(eaten).length > 0,
          ),
        ),
        sink: maybe(whole(1, allTrayIds(config).length)),
        work: maybe(whole(1, config.breakfast.washing.workSteps - 1)),
        rack: maybe(whole(1, allTrayIds(config).length)),
        menu: maybe(areOf(new Set(MENU), isDay)),
        stage: maybe(recordOf(perCourse(() => maybe(whole(1, 9))))),
        served: maybe(
          recordOf(
            perCourse((course) =>
              maybe(whole(1, (config.recipes[course].portions ?? 1) - 1)),
            ),
          ),
        ),
        pressed: maybe(whole(1, stepsToPress(config) - 1)),
        gone: maybe(isFood),
        left: maybe(isFood),
      }),
    ),
    bar: maybe(barIn(world, config)),
    extras: recordOf<GameState["extras"]>({
      fullDays: listOf(isDay),
      coffeeBreaks: listOf(isDay),
      gum: maybe(listOf(isDay)),
    }),
    stories: maybe(storiesIn(world, config)),
    yard: maybe(isYard),
    town: maybe(townIn(world)),
    ...thingsIn(world, config),
    ...eventsIn(world, config),
  })
  if (!CHECKS.has(world)) CHECKS.set(world, new WeakMap())
  CHECKS.get(world)!.set(config, isState)
  return isState
}

/**
 * The state in this data, or null if any of it is wrong. It may have grown out of the world
 * that is given: see wings.ts.
 */
export const stateOf = (
  data: unknown,
  world: World,
  config: Config = CONFIG,
): GameState | null => {
  const inn = worldOf(world, data as GameState | null | undefined)
  return stateIn(inn, config)(data) && goesTogether(inn, data, config)
    ? data
    : null
}

export { isMudPatch } from "./check/things"
