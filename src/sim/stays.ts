import { mindsHour } from "./clocksBack"
import { CONFIG, type Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { BAT, MOUSE } from "./fears"
import type { Guest, Meal, Wrong } from "./state"

/** What each breakfast is told as, in the order that they are. */
const MEALS = [
  ...([["good", "goodBreakfast"]] as const),
  ...([["burnt", "burntBreakfast"]] as const),
  ...([["late", "lateBreakfast"]] as const),
  ...([["cold", "coldBreakfast"]] as const),
  ...([["none", "noBreakfast"]] as const),
] as const satisfies readonly (readonly [Meal, keyof Config["stars"]])[]
import { bellCostsOf } from "./stuckBell"

/**
 * What made a stay better or worse than one in a room that was simply ready. What
 * was wrong with their room says that they had to complain of it. They could choose
 * only if they also got the room that they chose.
 */
export type Reason =
  | "couldChoose"
  | Wrong
  | "longWait"
  | "disturbed"
  | "woken"
  | "hungover"
  | "heardSinging"
  | "heardChoir"
  | "heardWasher"
  | "heardKaraoke"
  | "heardHiccups"
  | "hiccupsCured"
  | "heardAlarm"
  | "quarreled"
  | "keptApart"
  | "heardQuarrel"
  | "washerBanged"
  | "ignored"
  | "sawLitter"
  | "sawCobwebs"
  | "sawBrokenFloor"
  | "thirsty"
  | "doorLeftOpen"
  | "wrongRoom"
  | "strangerCameIn"
  | "foundInBed"
  | "foundAsleep"
  | "mouse"
  | "mouseGoneAtOnce"
  | "sawMouse"
  | "sawRaccoon"
  | "trevorHome"
  | "trevorGone"
  | "bat"
  | "batOutAtOnce"
  | "inFoam"
  | "wetBed"
  | "gooseBit"
  | "slipped"
  | "stung"
  | "heardBell"
  | "heardDog"
  | "dogWalked"
  | "smelledSkunk"
  | "lostWay"
  | "strangerIn"
  | "stuckLong"
  | "letOutSoon"
  | "wetSlippers"
  | "coldShower"
  | "smokedOut"
  | "sawGhost"
  | "goodSeance"
  | "snowed"
  | "bobBack"
  | "bobLost"
  | "fedAtNight"
  | "billedForFood"
  | "toddlerBack"
  | "toddlerLate"
  | "accused"
  | "lateWish"
  | "leftOut"
  | "wasCold"
  | "noCoffee"
  | "missedTaxi"
  | "noTaxi"
  | "notReserved"
  | "hourEarly"
  | "coopedUp"
  | "madeUp"
  | "bathrobes"
  | "notMadeUp"
  | "luggageSoon"
  | "luggageLate"
  | "carriedLuggage"
  | "cookies"
  | "expectedMore"
  | (typeof MEALS)[number][1]
  | "coaxed"
  | "carriedOut"
  | "likedLobby"
  | "satIn"
  | "madePeace"
  | "stillNotSpeaking"
  | "goodParty"
  | "partySpoiled"
  | "ringBack"
  | "ringLost"
  | "newBedSoon"
  | "noNewBed"
  | "keepsakesBack"
  | "keepsakesLost"

/** How a guest's stay went. The reasons always come in the same order. */
export type Stay = Readonly<{ stars: number; reasons: readonly Reason[] }>

/** What has pleased or bothered a guest, and by how much it does so by itself. */
type Cause = Readonly<{ reason: Reason; change: number }>

/** What costs its star on top of whatever else there is. */
const ON_TOP: readonly Reason[] = ["hungover", "expectedMore"]

/** How many times as much as others a guest minds what bothers them. Nothing pleases them more. */
const mindsOf = ({ booked }: Guest, { bookings }: Config): number =>
  (booked === undefined ? undefined : bookings.callers[booked].minds) ?? 1

/**
 * How many stars all that bothered a guest has cost them. Small things cost a star for
 * every few of them, the first included, and an inn that is shabby is one such thing,
 * whatever they saw of it.
 */
const lostBy = (
  guest: Guest,
  causes: readonly Cause[],
  config: Config,
): number => {
  const { perStar } = config.smallThings
  const bad = causes.filter(({ change }) => change < 0)
  const isSmall = ({ reason, change }: Cause) =>
    change === -1 && !ON_TOP.includes(reason)
  const sawWebs = bad.some(({ reason }) => reason === "sawCobwebs")
  const small = bad.filter(
    (cause) =>
      isSmall(cause) && !(sawWebs && cause.reason === "sawBrokenFloor"),
  ).length
  const rest = bad
    .filter((cause) => !isSmall(cause))
    .reduce((sum, { change }) => sum - change, 0)
  return (rest + Math.ceil(small / perStar)) * mindsOf(guest, config)
}

/**
 * All that has pleased or bothered a guest so far, in the order it is told, and
 * by how much each does by itself. This is the one list of what does.
 */
const causesOf = (guest: Guest, config: Config) => {
  const { room, asked, wrong, waited, disturbed, ignored, sawLitter } = guest
  const { woken = 0, wantedQuiet, lateWish, madeUp, notMadeUp } = guest
  const { heardSinging, heardChoir, heardWasher, heardKaraoke, washerBanged } =
    guest
  const {
    noCoffee,
    doorLeftOpen,
    luggageCame,
    leftOut,
    wontLeave,
    missedTaxi,
    noTaxi,
  } = guest
  const { quarreled, keptApart, heardQuarrel, wetSlippers, inFoam } = guest
  const { sawCobwebs, sawBrokenFloor, sawMouse, sawRaccoon, smokedOut } = guest
  const { gooseBit, stung, trevor } = guest
  const { heardHiccups, hiccupsCured, heardAlarm } = guest
  const { lostWay, strangerIn } = guest
  const { coldShower, wetBed, sawGhost, goodSeance, snowed, coopedUp } = guest
  const { foundInBed, foundAsleep = [], newBed, accused, keepsakes } = guest
  const { longWaitSteps, stars, innShop, bedtime } = config
  const { goodParty, partySpoiled } = guest
  const mouseCosts = MOUSE.costsOf(guest, config)
  const batCosts = BAT.costsOf(guest, config)
  const bellCosts = bellCostsOf(guest, config)
  // Every guest who may choose says this line, so it needn't be kept for each.
  const hasChosen = asked && room === DIALOGUE.choosesMaster.chooses
  const isElsewhere =
    guest.reserves !== undefined && room !== null && room !== guest.reserves
  const { stuckLong, letOutSoon } = guest
  const causes: readonly (readonly [
    Reason | false | null | undefined,
    number,
  ])[] = [
    [hasChosen && "couldChoose", stars.couldChoose],
    [wrong, stars.complained],
    [waited === longWaitSteps && "longWait", stars.longWait],
    // Whoever comes in and wakes them has bothered them once, not twice.
    [disturbed === true && woken === 0 && "disturbed", stars.disturbed],
    [woken > 0 && "woken", woken * stars.woken],
    [wantedQuiet === true && "hungover", stars.hungover],
    [heardSinging === true && "heardSinging", stars.heardSinging],
    [heardChoir === true && "heardChoir", stars.heardChoir],
    [heardWasher === true && "heardWasher", stars.heardWasher],
    [heardKaraoke === true && "heardKaraoke", stars.heardKaraoke],
    [heardHiccups === true && "heardHiccups", stars.heardHiccups],
    [hiccupsCured === true && "hiccupsCured", stars.hiccupsCured],
    [heardAlarm === true && "heardAlarm", stars.heardAlarm],
    [quarreled === true && "quarreled", stars.quarreled],
    [keptApart === true && "keptApart", stars.keptApart],
    [heardQuarrel === true && "heardQuarrel", stars.heardQuarrel],
    [washerBanged === true && "washerBanged", stars.washerBanged],
    [ignored === true && "ignored", stars.ignored],
    [sawLitter === true && "sawLitter", stars.sawLitter],
    [sawCobwebs === true && "sawCobwebs", stars.sawCobwebs],
    [sawBrokenFloor === true && "sawBrokenFloor", stars.sawBrokenFloor],
    [guest.thirsty === true && "thirsty", stars.thirsty],
    [doorLeftOpen === true && "doorLeftOpen", stars.doorLeftOpen],
    [guest.wrongRoom === true && "wrongRoom", stars.wrongRoom],
    [guest.strangerCameIn === true && "strangerCameIn", stars.strangerCameIn],
    [foundInBed === true && "foundInBed", stars.foundInBed],
    [
      foundAsleep.length > 0 && "foundAsleep",
      foundAsleep.length * bedtime.falls.stars,
    ],
    [mouseCosts > 0 && "mouse", mouseCosts * stars.mouse],
    [
      MOUSE.isOverAtOnce(guest, config) && "mouseGoneAtOnce",
      stars.mouseGoneAtOnce,
    ],
    [sawMouse === true && "sawMouse", stars.sawMouse],
    [sawRaccoon === true && "sawRaccoon", stars.sawRaccoon],
    [trevor === "home" && "trevorHome", stars.trevorHome],
    [trevor === "gone" && "trevorGone", stars.trevorGone],
    [batCosts > 0 && "bat", batCosts * stars.bat],
    [BAT.isOverAtOnce(guest, config) && "batOutAtOnce", stars.batOutAtOnce],
    [inFoam === true && "inFoam", stars.inFoam],
    [wetBed === true && "wetBed", stars.wetBed],
    [gooseBit === "first" && "gooseBit", stars.gooseBit],
    [guest.slipped !== undefined && "slipped", stars.slipped],
    [stung === true && "stung", stars.stung],
    [bellCosts > 0 && "heardBell", bellCosts * stars.heardBell],
    [guest.heardDog === true && "heardDog", stars.heardDog],
    [guest.dogWalked === true && "dogWalked", stars.dogWalked],
    [guest.smelledSkunk === true && "smelledSkunk", stars.smelledSkunk],
    [lostWay === true && "lostWay", stars.lostWay],
    [strangerIn === true && "strangerIn", stars.strangerIn],
    [stuckLong === true && "stuckLong", stars.stuckLong],
    [letOutSoon === true && "letOutSoon", stars.letOutSoon],
    [wetSlippers === true && "wetSlippers", stars.wetSlippers],
    [coldShower === true && "coldShower", stars.coldShower],
    [smokedOut !== undefined && "smokedOut", stars.smokedOut],
    [sawGhost === true && "sawGhost", stars.sawGhost],
    [goodSeance === true && "goodSeance", stars.goodSeance],
    [snowed === true && "snowed", stars.snowed],
    [guest.bob === "back" && "bobBack", config.bob.stars.back],
    [guest.bob === "lost" && "bobLost", config.bob.stars.lost],
    [guest.cheese?.does === "fed" && "fedAtNight", config.cheese.stars.fed],
    [
      guest.cheese?.does === "billed" && "billedForFood",
      config.cheese.stars.billed,
    ],
    [guest.toddler === "back" && "toddlerBack", stars.toddlerBack],
    [guest.toddler === "late" && "toddlerLate", stars.toddlerLate],
    [accused === true && "accused", stars.accused],
    [lateWish === true && "lateWish", stars.lateWish],
    [leftOut === true && "leftOut", stars.leftOut],
    [guest.wasCold === true && "wasCold", stars.wasCold],
    [noCoffee === true && "noCoffee", stars.noCoffee],
    [missedTaxi === true && "missedTaxi", stars.missedTaxi],
    [noTaxi === true && "noTaxi", stars.noTaxi],
    [isElsewhere && "notReserved", stars.notReserved],
    [mindsHour(guest) && "hourEarly", stars.hourEarly],
    [coopedUp === true && "coopedUp", stars.coopedUp],
    [madeUp === true && "madeUp", stars.madeUp],
    [guest.bathrobes === true && "bathrobes", innShop.bathrobes.stars],
    [notMadeUp === true && "notMadeUp", stars.notMadeUp],
    [luggageCame === "soon" && "luggageSoon", stars.luggageSoon],
    [luggageCame === "late" && "luggageLate", stars.luggageLate],
    [guest.luggageDown === "carried" && "carriedLuggage", stars.carriedLuggage],
    ...MEALS.map(
      ([meal, reason]) =>
        [guest.ate?.were.includes(meal) && reason, stars[reason]] as const,
    ),
    [wontLeave === "coaxed" && "coaxed", stars.coaxed],
    [wontLeave === "carriedOut" && "carriedOut", stars.carriedOut],
    [guest.likedLobby === true && "likedLobby", stars.likedLobby],
    [guest.satIn === true && "satIn", stars.satIn],
    [guest.madePeace === true && "madePeace", stars.madePeace],
    [
      guest.stillNotSpeaking === true && "stillNotSpeaking",
      stars.stillNotSpeaking,
    ],
    [goodParty === true && "goodParty", stars.goodParty],
    [partySpoiled === true && "partySpoiled", stars.partySpoiled],
    [guest.ring === "back" && "ringBack", stars.ringBack],
    [guest.ring === "lost" && "ringLost", stars.ringLost],
    [newBed?.came === "soon" && "newBedSoon", stars.newBedSoon],
    [newBed?.came === "never" && "noNewBed", stars.noNewBed],
    [keepsakes === "back" && "keepsakesBack", stars.keepsakesBack],
    [keepsakes === "lost" && "keepsakesLost", stars.keepsakesLost],
  ]
  const counted = causes.flatMap(([reason, change]) =>
    reason ? [{ reason, change }] : [],
  )
  // Who pays for a better bed minds more, whatever it is that bothers them.
  const mindsMore = guest.fineBed && counted.some(({ change }) => change < 0)
  const all = mindsMore
    ? [
        ...counted,
        { reason: "expectedMore" as const, change: stars.expectedMore },
      ]
    : counted
  // They make up for what was wrong, and nobody is happier only for them.
  const lost = lostBy(guest, all, config)
  const madeGood = guest.cookies ? Math.min(innShop.deskCookies.stars, lost) : 0
  return madeGood > 0
    ? [...all, { reason: "cookies" as const, change: madeGood }]
    : all
}

/**
 * How happy a guest is with the inn now, also before they have a room. It is
 * counted in stars, but can go below the least or above the most of them. It is
 * worked out from what the state keeps of what happened to them, and never kept
 * itself, so the two can't disagree.
 */
export const happinessOf = (guest: Guest, config: Config = CONFIG): number => {
  const causes = causesOf(guest, config)
  return causes.reduce(
    (sum, { change }) => sum + Math.max(0, change),
    config.stars.ready - lostBy(guest, causes, config),
  )
}

/** How a guest feels about the inn, for what they say. */
export const feelingOf = (
  guest: Guest,
  config: Config,
): "happy" | "plain" | "unhappy" => {
  const { happyFrom, unhappyTo } = config.feelings
  const happiness = happinessOf(guest, config)
  if (happiness >= happyFrom) return "happy"
  return happiness <= unhappyTo ? "unhappy" : "plain"
}

/**
 * Whether a guest has anything to say of the inn: they have had a room, or
 * something has pleased or bothered them on the way to their first. Who leaves
 * without one has already said what they think.
 */
export const hasOpinion = (guest: Guest, config: Config): boolean =>
  guest.room !== null &&
  (guest.plan !== "walk" || causesOf(guest, config).length > 0)

/** The stars a guest would give now. */
export const starsOf = (guest: Guest, config: Config): number => {
  const { least, most } = config.stars
  if (guest.named && config.named[guest.named].isPleased) return most
  return Math.min(Math.max(happinessOf(guest, config), least), most)
}

/** Whether a guest is on a trip out of the inn: on their way there or back, or gone. */
export const isOnOuting = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "goOut" || plan === "out" || plan === "comeBack"

/** Whether a guest fetches a coffee: on their way to the machine, or at it. */
export const isFetchingCoffee = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "getCoffee" || plan === "atMachine"

/** Whether a guest has come down to the lobby, the closet or the hallway, also for the phone, or is on the way. */
export const isDownstairs = (guest: Pick<Guest, "plan">): boolean => {
  const { plan } = guest
  return (
    isFetchingCoffee(guest) ||
    plan === "goSit" ||
    plan === "goSteal" ||
    plan === "sit" ||
    plan === "stand" ||
    plan === "toProtest" ||
    plan === "protest" ||
    plan === "potter" ||
    plan === "goUp" ||
    plan === "toPhone" ||
    plan === "onPhone"
  )
}

/** Whether smoke has a guest out in the street, or on the way there or back. */
export const isOutForSmoke = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "getOut" || plan === "outside" || plan === "goIn"

/** Whether that is for a day's work there, and not only to sit. */
export const isAtWork = (guest: Pick<Guest, "plan" | "shift">): boolean =>
  guest.shift !== undefined && isDownstairs(guest)

/** Whether a guest is out of their room to ask for a shower, or on from there: see hotWater.ts. */
export const isAboutShower = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "toAsk" ||
  plan === "asks" ||
  plan === "toShower" ||
  plan === "showers" ||
  plan === "toGripe" ||
  plan === "gripes"

/** Whether a guest has settled in and stays on, also while they are out of their room. */
export const isStayingOn = (guest: Pick<Guest, "plan">): boolean =>
  guest.plan === "stay" ||
  guest.plan === "goAsk" ||
  guest.plan === "ask" ||
  guest.plan === "stuck" ||
  guest.plan === "takesBed" ||
  isOnOuting(guest) ||
  isDownstairs(guest) ||
  isAboutShower(guest) ||
  isOutForSmoke(guest)

/** What a guest would say made their stay better or worse, in the order it is told. */
export const reasonsOf = (guest: Guest, config: Config): readonly Reason[] =>
  causesOf(guest, config).map(({ reason }) => reason)

/** How the stay of a guest went, or null before they have settled in. */
export const stayOf = (guest: Guest, config: Config = CONFIG): Stay | null => {
  if (!isStayingOn(guest)) return null
  return {
    stars: starsOf(guest, config),
    reasons: reasonsOf(guest, config),
  }
}
