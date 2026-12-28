import { ownField } from "@/src/shared/sim/input"
import {
  isId,
  isStep,
  isTrue,
  isWhole,
  keyOf,
  listOf,
  maybe,
  recordOf,
  where,
  whole,
  type Is,
} from "@/src/shared/sim/is"
import { isLoot, listed } from "@/src/outside/town/sim/check"
import { dayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { placesIn } from "@/src/sim/check/places"
import type { World } from "@/src/sim/world"
import type { WholeState } from "../state"
import { TANK } from "../generator"
import { EVENT_LINES, NOTES } from "./lines"
import { NEW_EVENTS } from "./list"
import {
  FILTER,
  HOSE,
  NO_MASK,
  ONE_TOO_MANY,
  PANTRY,
  TWO_GROUPS,
  VISIT,
} from "./numbers"
import { ASKING } from "./state"
import type {
  Asking,
  Count,
  EventsNow,
  EventTalk,
  Fever,
  Filter,
  Halloway,
  Hose,
  NoMask,
  Group,
  OnlyOne,
  OwnAir,
  Pantry,
  TwoGroups,
  Visit,
  Vote,
  WalkAlong,
  WentOut,
} from "./state"

/* Whether data from a friend's window is right in what the events of a town have to do with. */

const isNew = (id: unknown): boolean => NEW_EVENTS.some((one) => one.id === id)

const isDue = where(
  recordOf<WholeState["troubles"]["due"][number]>({ id: isId, at: isStep }),
  ({ id }) => isNew(id),
)

/**
 * A state as the inn by itself can check it: without the names of events in it that only a
 * game with a town has. Whatever else is wrong stays so.
 */
export const withInnsOwn = <T extends object>(data: T, config: Config): T => {
  const troubles = ownField(data, "troubles")
  const [due, seen] = [ownField(troubles, "due"), ownField(troubles, "seen")]
  if (!Array.isArray(due) || !Array.isArray(seen)) return data
  const own = {
    // One that isn't right stays, and the inn knows of no such event.
    due: due.filter(
      (each, i) =>
        !isDue(each) ||
        dayOf(each.at, config) !== ownField(troubles, "day") ||
        due.findIndex((one) => ownField(one, "id") === each.id) !== i,
    ),
    seen: seen.filter((id) => !isNew(id)),
  }
  return { ...data, troubles: { ...(troubles as object), ...own } }
}

/** Whether what goes on of them is right in this inn. */
export const areEventsIn = (world: World): Is<EventsNow> => {
  const { isPlace, isThrough } = placesIn(world)
  const isSeat = keyOf(Object.fromEntries(world.seats.map(({ id }) => [id, 0])))
  const walker = { place: isPlace, through: maybe(isThrough) }
  return recordOf<EventsNow>({
    talks: maybe(
      listed(
        recordOf<EventTalk>({
          ...{ who: isId, line: keyOf(EVENT_LINES), page: whole(0, 20) },
        }),
      ),
    ),
    note: maybe(
      recordOf<NonNullable<EventsNow["note"]>>({
        ...{ id: keyOf(NOTES), since: isStep, what: maybe(isLoot) },
        room: maybe(keyOf(world.guestRooms)),
      }),
    ),
    hose: maybe(
      recordOf<Hose>({
        ...{
          who: isId,
          since: isStep,
          drops: where(listOf(isPlace), ({ length }) => length <= HOSE.drops),
        },
        does: keyOf({ goes: 0, siphons: 0, back: 0, hides: 0 }),
        ...{ took: whole(0, TANK.holds), most: whole(0, TANK.holds) },
        ...{ isCaught: maybe(isTrue), isTold: maybe(isTrue) },
      }),
    ),
    wentOut: maybe(
      recordOf<WentOut>({
        ...{ who: isId, since: isStep, isTold: maybe(isTrue) },
        does: keyOf({ goes: 0, isOut: 0, sought: 0, thanks: 0, stands: 0 }),
        at: recordOf<WentOut["at"]>({ x: isWhole, y: isWhole }),
      }),
    ),
    pantry: maybe(
      recordOf<Pantry>({
        ...{ ...walker, to: isPlace, since: isStep, hasEaten: maybe(isTrue) },
        does: keyOf({ hides: 0, about: 0, flees: 0, curls: 0 }),
        dashes: whole(0, PANTRY.dashes),
      }),
    ),
    filter: maybe(
      recordOf<Filter>({
        ...{ since: isStep, work: whole(0, FILTER.takes) },
        ...{ isTold: maybe(isTrue), doneAt: maybe(isStep) },
      }),
    ),
    fever: maybe(
      recordOf<Fever>({
        ...{ who: isId, since: isStep, until: isWhole },
        does: keyOf({ goes: 0, lies: 0, leaves: 0 }),
        ...{ isTold: maybe(isTrue), water: maybe(isTrue) },
        ...{ given: maybe(isWhole), isUp: maybe(isTrue) },
        goneAt: maybe(isStep),
      }),
    ),
    homeward: maybe(listOf(isId)),
    halloway: maybe(
      recordOf<Halloway>({
        ...{ friend: isId, seat: isSeat, since: isStep },
        does: keyOf({ comes: 0, asks: 0, sits: 0, goes: 0 }),
      }),
    ),
    visit: maybe(
      recordOf<Visit>({
        ones: where(
          listOf(
            recordOf<Visit["ones"][number]>({
              ...{ ...walker, id: isId, look: whole(1, VISIT.looks) },
            }),
          ),
          ({ length }) => length > 0 && length <= VISIT.looks,
        ),
        ...{
          of: (id): id is Asking => ASKING.includes(id as Asking),
          since: isStep,
        },
        does: keyOf({ comes: 0, asks: 0, goes: 0 }),
      }),
    ),
    onlyOne: maybe(
      recordOf<OnlyOne>({ guest: isId, since: isStep, others: listOf(isId) }),
    ),
    ownAir: maybe(
      recordOf<OwnAir>({
        ...{ who: isId, at: isPlace, since: isStep, isPaid: maybe(isTrue) },
      }),
    ),
    vote: maybe(
      recordOf<Vote>({
        ...{ who: isId, since: isStep, voters: maybe(listOf(isId)) },
        aloneSince: maybe(isStep),
        does: keyOf({ comes: 0, asks: 0, trusts: 0 }),
      }),
    ),
    walkAlong: maybe(
      recordOf<WalkAlong>({
        ...{ who: isId, since: isStep },
        does: keyOf({
          ...{ comes: 0, asks: 0, ready: 0, walks: 0 },
          ...{ there: 0, lost: 0, alone: 0 },
        }),
        to: recordOf<WalkAlong["to"]>({ x: isWhole, y: isWhole }),
      }),
    ),
    count: maybe(
      recordOf<Count>({
        ...{ who: isId, left: listOf(keyOf(world.guestRooms)) },
        ...{ did: whole(0, 100), does: keyOf({ goes: 0, knocks: 0 }) },
        ...{ since: isStep, work: whole(0, ONE_TOO_MANY.quiet) },
        ...{ isHelped: maybe(isTrue), hasKnocked: maybe(isTrue) },
      }),
    ),
    twoGroups: maybe(
      recordOf<TwoGroups>({
        ones: where(
          listOf(
            recordOf<Group>({
              ...{ ...walker, id: isId, look: whole(1, TWO_GROUPS.looks) },
              offers: keyOf({ fuel: 0, food: 0, medicine: 0, metal: 0 }),
            }),
          ),
          ({ length }) => length > 0 && length <= 2,
        ),
        ...{ does: keyOf({ come: 0, ask: 0, goes: 0 }), since: isStep },
      }),
    ),
    noMask: maybe(
      recordOf<NoMask>({
        ...{ ...walker, id: isId, look: whole(1, NO_MASK.looks) },
        ...{ gift: isLoot, since: isStep, isThere: maybe(isTrue) },
        does: keyOf({ waits: 0, isOdd: 0, isWell: 0, leaves: 0 }),
        odd: maybe(keyOf({ wall: 0, counts: 0, names: 0 })),
      }),
    ),
  })
}
