import { longestCeremony } from "../ceremony"
import type { Config } from "../config"
import {
  DIALOGUE,
  type GooseWordId,
  type SnowWordId,
  type HushId,
  TimeId,
  type SootheId,
  type KindWordId,
  type ShoeWordId,
  type OwnWordId,
  type LineId,
  type SaidId,
} from "../dialogue"
import type { Player } from "../state"
import type { World } from "../world"
import {
  type Is,
  recordOf,
  setOf,
  maybe,
  where,
  whole,
  keyOf,
  isTrue,
  isId,
  isStep,
  isDay,
} from "./is"
import { placesIn } from "./places"

/** The answers a player can give a guest, which closing a page is not. */
const ANSWERS: Readonly<Record<string, true>> = Object.fromEntries([
  ...Object.values(DIALOGUE).flatMap(({ choices }) =>
    choices.map(({ id }) => [id, true]),
  ),
  ["rightWithYou", true],
])

const KIND_WORDS: Readonly<Record<KindWordId, 0>> = {
  ...{ goodMorning: 0, goodAfternoon: 0, goodEvening: 0 },
  ...{ haveANiceDay: 0, haveANiceEvening: 0, sleepWell: 0 },
  ...{ enjoyYourStay: 0, safeTravels: 0 },
}
const TIME: Readonly<Record<TimeId, 0>> = { clocksWentBack: 0 }
const HUSH: Readonly<Record<HushId | SootheId, 0>> = {
  ...{ keepItDown: 0, willTellTheWeather: 0 },
}
const GOOSE_WORDS: Readonly<Record<GooseWordId, 0>> = {
  ...{ ouch: 0, itFollowsMe: 0, shutTheDoor: 0 },
}
const SNOW_WORDS: Readonly<Record<SnowWordId, 0>> = {
  ...{ brr: 0, takeThat: 0, takeItOutside: 0 },
}
const OWN_WORDS: Readonly<Record<OwnWordId, 0>> = {
  ...{ andStayOut: 0, theDoor: 0, andStayShut: 0, theLights: 0 },
  ...{ theChimney: 0, theFuses: 0, neverAgain: 0, hotWaterForTwo: 0 },
}
const SHOE_WORDS: Readonly<Record<ShoeWordId, 0>> = {
  ...{ hereIsShoe: 0, shoeIsComing: 0, sorryForShoe: 0 },
}
/** All that a player can have over their head. */
const SAID: Readonly<Record<string, unknown>> = {
  ...{ ...ANSWERS, ...KIND_WORDS, ...HUSH, ...TIME, ...OWN_WORDS },
  ...{ ...GOOSE_WORDS, ...SNOW_WORDS, ...SHOE_WORDS },
}

/** Whether data is a player in this inn. */
export const playerIn = (world: World, config: Config): Is<Player> => {
  const { isPlace, isGuestRoom } = placesIn(world)
  const isMove = whole(-1, 1) as Is<-1 | 0 | 1>

  return recordOf<Player>({
    id: isId,
    place: isPlace,
    tired: maybe(whole(1, config.running.steps)),
    puffs: maybe(whole(1, config.running.puffSteps)),
    workIn: maybe(whole(0, config.tapSteps)),
    talk: maybe(
      recordOf({
        guest: isId,
        line: keyOf<LineId>(DIALOGUE),
        since: isStep,
      }),
    ),
    said: maybe(
      recordOf({
        choice: keyOf<SaidId>(SAID),
        since: isStep,
        room: maybe(isGuestRoom),
      }),
    ),
    lastKindWord: maybe(keyOf(KIND_WORDS)),
    bitten: maybe(
      recordOf({
        left: whole(1, config.goose.yelpSteps),
        moveX: isMove,
        moveY: isMove,
      }),
    ),
    reads: maybe(whole(0, longestCeremony(config))),
    page: maybe(keyOf<NonNullable<Player["page"]>>({ mortgage: 0, shop: 0 })),
    owns: maybe(where(setOf(keyOf(config.shop)), (items) => items.length > 0)),
    inBed: maybe(isDay),
    skips: maybe(isTrue),
    away: maybe(isTrue),
  })
}
