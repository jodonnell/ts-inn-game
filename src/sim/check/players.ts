import { longestCeremony } from "../ceremony"
import type { Config } from "../config"
import {
  DIALOGUE,
  type BarWordId,
  type BeeWordId,
  type DogWordId,
  type GooseWordId,
  type RaccoonWordId,
  type SnowWordId,
  type HushId,
  type HiccupWordId,
  type SearchWordId,
  TimeId,
  type SootheId,
  type KindWordId,
  type BobWordId,
  type LobbyWordId,
  type MotherWordId,
  type ShoeWordId,
  type OwnWordId,
  type SkunkWordId,
  type LineId,
  type SaidId,
  type StallId,
} from "../dialogue"
import type { Player } from "../state"
import type { World } from "../world"
import {
  type Is,
  MOST_IN_LIST,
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
} from "@/src/shared/sim/is"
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
const SEARCH: Readonly<Record<SearchWordId, 0>> = {
  ...{ thereYouAre: 0, nobodyHere: 0 },
}
const TIME: Readonly<Record<TimeId, 0>> = { clocksWentBack: 0 }
const HUSH: Readonly<Record<HushId | DogWordId | SootheId | BarWordId, 0>> = {
  ...{ lastOne: 0, timeToGoHome: 0 },
  ...{ keepItDown: 0, comeHereDog: 0, willTellTheWeather: 0 },
}
const HICCUP_WORDS: Readonly<Record<HiccupWordId, 0>> = {
  ...{ boo: 0, haveSomeWater: 0 },
}
const GOOSE_WORDS: Readonly<Record<GooseWordId, 0>> = {
  ...{ ouch: 0, itFollowsMe: 0, shutTheDoor: 0 },
  ...{ wasThatAHonk: 0, itsHerAgain: 0 },
}
const BEE_WORDS: Readonly<Record<BeeWordId, 0>> = {
  ...{ beesLikeSugar: 0, beeOuch: 0 },
}
const RACCOON_WORDS: Readonly<Record<RaccoonWordId, 0>> = {
  openForRaccoon: 0,
}
const SKUNK_WORDS: Readonly<Record<SkunkWordId, 0>> = {
  ...{ itIsHungry: 0, easyNow: 0, needABath: 0, goodSkunk: 0 },
}
const SNOW_WORDS: Readonly<Record<SnowWordId, 0>> = {
  ...{ brr: 0, takeThat: 0, takeItOutside: 0 },
}
const OWN_WORDS: Readonly<Record<OwnWordId, 0>> = {
  ...{
    andStayOut: 0,
    theDoor: 0,
    andStayShut: 0,
    theLights: 0,
    theGenerator: 0,
  },
  ...{ theChimney: 0, theFuses: 0, neverAgain: 0, anEgg: 0, waitOneMore: 0 },
  ...{ hotWaterForTwo: 0, doorIsStuck: 0 },
}
const STALLS: Readonly<Record<StallId, 0>> = {
  ...{ seenTheCarpet: 0, seenTheCabinets: 0, seenTheWall: 0 },
}
const SHOE_WORDS: Readonly<Record<ShoeWordId, 0>> = {
  ...{ hereIsShoe: 0, shoeIsComing: 0, sorryForShoe: 0 },
}
const LOBBY_WORDS: Readonly<Record<LobbyWordId, 0>> = { weWillFindThem: 0 }
const BOB_WORDS: Readonly<Record<BobWordId, 0>> = { weWillFindJane: 0 }
const MOTHER_WORDS: Readonly<Record<MotherWordId, 0>> = {
  ...{ hereIsMother: 0, motherIsComing: 0 },
}
/** All that a player can have over their head. */
const SAID: Readonly<Record<string, unknown>> = {
  ...{
    ...ANSWERS,
    ...KIND_WORDS,
    ...HUSH,
    ...SEARCH,
    ...TIME,
    ...OWN_WORDS,
    ...BEE_WORDS,
    ...RACCOON_WORDS,
    ...HICCUP_WORDS,
  },
  ...SKUNK_WORDS,
  ...STALLS,
  ...{
    ...GOOSE_WORDS,
    ...SNOW_WORDS,
    ...SHOE_WORDS,
    ...MOTHER_WORDS,
    ...LOBBY_WORDS,
    ...BOB_WORDS,
  },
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
        left: whole(1, Math.max(config.goose.yelpSteps, config.hen.downSteps)),
        moveX: isMove,
        moveY: isMove,
        by: maybe(keyOf({ egg: 0 })),
      }),
    ),
    reeks: maybe(
      recordOf({
        left: whole(1, config.skunk.reekSteps),
        work: whole(0, config.skunk.washSteps - 1),
      }),
    ),
    reads: maybe(
      whole(0, longestCeremony(config) + config.bedtime.falls.liesSteps),
    ),
    page: maybe(keyOf<NonNullable<Player["page"]>>({ mortgage: 0, shop: 0 })),
    eggs: maybe(whole(1, MOST_IN_LIST)),
    owns: maybe(where(setOf(keyOf(config.shop)), (items) => items.length > 0)),
    inBed: maybe(isDay),
    skips: maybe(isTrue),
    away: maybe(isTrue),
  })
}
