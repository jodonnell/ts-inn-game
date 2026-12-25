import { CONFIG, type Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { isGoneAtOnce, mouseCostsOf } from "./mice"
import type { Guest, Meal, Wrong } from "./state"

/** What each breakfast is told as, in the order that they are. */
const MEALS = [
  ...([["good", "goodBreakfast"]] as const),
  ...([["burnt", "burntBreakfast"]] as const),
  ...([["late", "lateBreakfast"]] as const),
  ...([["cold", "coldBreakfast"]] as const),
  ...([["none", "noBreakfast"]] as const),
] as const satisfies readonly (readonly [Meal, keyof Config["stars"]])[]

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
  | "ignored"
  | "sawLitter"
  | "sawCobwebs"
  | "sawBrokenFloor"
  | "doorLeftOpen"
  | "mouse"
  | "mouseGoneAtOnce"
  | "sawMouse"
  | "gooseBit"
  | "lateWish"
  | "noCoffee"
  | "madeUp"
  | "notMadeUp"
  | (typeof MEALS)[number][1]

/** How a guest's stay went. The reasons always come in the same order. */
export type Stay = Readonly<{ stars: number; reasons: readonly Reason[] }>

/**
 * All that has pleased or bothered a guest so far, in the order it is told, and
 * by how much it moved their happiness. This is the one list of what does.
 */
const causesOf = (guest: Guest, config: Config) => {
  const { room, asked, wrong, waited, disturbed, ignored, sawLitter } = guest
  const { woken = 0, wantedQuiet, lateWish, madeUp, notMadeUp } = guest
  const { heardSinging, noCoffee, doorLeftOpen } = guest
  const { sawCobwebs, sawBrokenFloor, sawMouse, gooseBit } = guest
  const { longWaitSteps, stars } = config
  const mouseCosts = mouseCostsOf(guest, config)
  // Every guest who may choose says this line, so it needn't be kept for each.
  const hasChosen = asked && room === DIALOGUE.choosesMaster.chooses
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
    [ignored === true && "ignored", stars.ignored],
    [sawLitter === true && "sawLitter", stars.sawLitter],
    [sawCobwebs === true && "sawCobwebs", stars.sawCobwebs],
    [sawBrokenFloor === true && "sawBrokenFloor", stars.sawBrokenFloor],
    [doorLeftOpen === true && "doorLeftOpen", stars.doorLeftOpen],
    [mouseCosts > 0 && "mouse", mouseCosts * stars.mouse],
    [isGoneAtOnce(guest, config) && "mouseGoneAtOnce", stars.mouseGoneAtOnce],
    [sawMouse === true && "sawMouse", stars.sawMouse],
    [gooseBit === "first" && "gooseBit", stars.gooseBit],
    [lateWish === true && "lateWish", stars.lateWish],
    [noCoffee === true && "noCoffee", stars.noCoffee],
    [madeUp === true && "madeUp", stars.madeUp],
    [notMadeUp === true && "notMadeUp", stars.notMadeUp],
    ...MEALS.map(
      ([meal, reason]) =>
        [guest.ate?.were.includes(meal) && reason, stars[reason]] as const,
    ),
  ]
  return causes.flatMap(([reason, change]) =>
    reason ? [{ reason, change }] : [],
  )
}

/**
 * How happy a guest is with the inn now, also before they have a room. It is
 * counted in stars, but can go below the least or above the most of them. It is
 * worked out from what the state keeps of what happened to them, and never kept
 * itself, so the two can't disagree.
 */
export const happinessOf = (guest: Guest, config: Config = CONFIG): number =>
  causesOf(guest, config).reduce(
    (sum, { change }) => sum + change,
    config.stars.ready,
  )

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
  return Math.min(Math.max(happinessOf(guest, config), least), most)
}

/** Whether a guest is on a trip out of the inn: on their way there or back, or gone. */
export const isOnOuting = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "goOut" || plan === "out" || plan === "comeBack"

/** Whether a guest fetches a coffee: on their way to the machine, or at it. */
export const isFetchingCoffee = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "getCoffee" || plan === "atMachine"

/** Whether a guest has come down to the lobby for a while, or is on the way. */
export const isDownstairs = (guest: Pick<Guest, "plan">): boolean => {
  const { plan } = guest
  return (
    isFetchingCoffee(guest) ||
    plan === "goSit" ||
    plan === "sit" ||
    plan === "goUp"
  )
}

/** Whether that is for a day's work there, and not only to sit. */
export const isAtWork = (guest: Pick<Guest, "plan" | "shift">): boolean =>
  guest.shift !== undefined && isDownstairs(guest)

/** Whether a guest has settled in and stays on, also while they are out of their room. */
export const isStayingOn = (guest: Pick<Guest, "plan">): boolean =>
  guest.plan === "stay" || isOnOuting(guest) || isDownstairs(guest)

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
