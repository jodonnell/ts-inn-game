import { isRounds } from "@/src/outside/combat/sim/raid/check"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { isPackIn } from "@/src/outside/town/sim/check"
import { MADE_ROUNDS, placesIn } from "@/src/outside/town/sim/gives"
import {
  isBoolean,
  isId,
  isStep,
  isTrue,
  keyOf,
  listOf,
  maybe,
  recordOf,
  whole,
  type Is,
} from "@/src/shared/sim/is"
import { MOST_SMOKES, type LastingId, type Made } from "./making"
import { SHOT } from "./numbers"
import { HEARTS, TRIPS, type Wish, type Wishes } from "./wishes"
import type { Bag, Person, Refuge, Talk, Thing, Topic } from "./state"

/* Whether data from another window is how it stands in the diner. */

const isMany = whole(0, 1000)
const isTopic = keyOf<Topic>({ way: 0, self: 0, others: 0 })
const isThing = keyOf<Thing>({
  ...{ food: 0, bowl: 0, medicine: 0, battery: 0 },
  ...{ metal: 0, fuel: 0, wood: 0, treat: 0 },
})
const isPerson = recordOf<Person>({
  ...{ x: whole(0, 1e7), y: whole(0, 1e7), faces: whole(0, TURN - 1) },
  ...{ alive: isBoolean, trust: whole(-1000, 1000), fed: maybe(isTrue) },
  ...{ hungry: whole(0, TRIPS), asked: listOf(isTopic), met: maybe(isStep) },
  got: listOf(isThing),
})

export const isTalk = recordOf<Talk>({
  with: keyOf<Talk["with"]>({
    ...{ mother: 0, son: 0, mechanic: 0, cook: 0, bed: 0, fire: 0 },
    ...{ door: 0, shelf: 0, station: 0 },
  }),
  line: isId,
})
export const isShot = recordOf<NonNullable<Refuge["shot"]>>({
  ...{ held: whole(0, SHOT.lasts + 1), misses: isStep, waits: maybe(isTrue) },
})

const isMade = recordOf<Made>({
  owns: listOf(keyOf<LastingId>({ aerial: 0, frame: 0, vest: 0 })),
  rounds: whole(0, MADE_ROUNDS.cartridges.most),
  smokes: whole(0, MOST_SMOKES),
})

const isWish = recordOf<Wish>({
  ...{ hearts: whole(0, HEARTS.most), wants: isThing, met: maybe(isTrue) },
})
const isWishes = recordOf<Wishes>({
  ...{ mother: isWish, son: isWish, mechanic: isWish, cook: isWish },
})

export const isRefuge: Is<Refuge> = recordOf<Refuge>({
  ...{ day: whole(1, TRIPS), since: isStep },
  phase: keyOf<Refuge["phase"]>({
    ...{ leaving: 0, out: 0, evening: 0, morning: 0, over: 0 },
  }),
  bag: recordOf<Bag>({
    ...{ food: isMany, bowl: isMany, medicine: isMany, battery: isMany },
    ...{ metal: isMany, fuel: isMany, wood: isMany, treat: isMany },
  }),
  people: recordOf<Refuge["people"]>({
    ...{ mother: isPerson, son: isPerson, mechanic: isPerson, cook: isPerson },
  }),
  ...{ ate: isBoolean, dosed: maybe(isTrue), warm: maybe(isTrue) },
  wasWarm: maybe(isTrue),
  hand: keyOf<Refuge["hand"]>({ bad: 0, well: 0 }),
  machine: keyOf<Refuge["machine"]>({ dead: 0, tonight: 0, mended: 0 }),
  ...{ knowsWay: maybe(isTrue), promised: maybe(isTrue) },
  ...{ lied: maybe(isTrue), fell: maybe(isTrue) },
  ...{ talk: maybe(isTalk), shot: maybe(isShot) },
  report: listOf(isId),
  // As much as it can ever hold
  pack: isPackIn(placesIn(["backpack"])),
  ...{ rounds: maybe(isRounds), made: maybe(isMade) },
  wishes: maybe(isWishes),
})
