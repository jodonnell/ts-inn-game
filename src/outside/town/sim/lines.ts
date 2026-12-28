import { REGULAR_LINES, TOLD_AT_DESK_BY_REGULARS } from "./regularLines"
import { STORY_LINES } from "./storyLines"

/*
 * What is said about the town at the inn, by names: the words are in src/outside/town/ui. They are
 * kept apart from what guests say about the inn.
 */

/** What players can have heard, and what is to be done about it. */
export type HeardId =
  | "armorer"
  | "baker"
  | "sally"
  | "lyle"
  | "auguste"
  | "ramona"
  | "villa"
  | "fridge"

type Line = Readonly<{
  /** Of how many parts it is, one after another. */
  pages: number
  /** What one knows once one has heard it out, or has begun to. */
  hears?: HeardId
}>

export const LINES = {
  /** Who couldn't sleep, and sits in the lobby or has just paid */
  tellerTells: { pages: 3, hears: "armorer" },
  /** Who checks out on the first morning, once they have paid */
  leaverTells: { pages: 3, hears: "fridge" },
  /** The armorer, once to each who was out there, then with news, and then as he does */
  armorerThanks: { pages: 3 },
  armorerTells: { pages: 3, hears: "baker" },
  armorerWorks: { pages: 1 },
  armorerRests: { pages: 1 },
  /** and while he has none, or nothing to live on */
  armorerHasNoRoom: { pages: 1 },
  /** and as he gets one */
  armorerGetsRoom: { pages: 2 },
  /** What he gives for it, and as he has mended that. */
  armorerPlate: { pages: 3 },
  armorerMends: { pages: 1 },
  /** and as he lacks something to work */
  armorerIsHungry: { pages: 1 },
  armorerIsThirsty: { pages: 1 },
  armorerInDark: { pages: 1 },
  armorerInBadAir: { pages: 1 },
  /** The baker, once to each who was out there, then with news, and then as they do */
  bakerThanks: { pages: 3 },
  bakerTells: { pages: 3, hears: "sally" },
  bakerBakes: { pages: 1 },
  bakerHasNoFlour: { pages: 1 },
  bakerRests: { pages: 1 },
  /** and while the inn has no kitchen */
  bakerHasNoOven: { pages: 1 },
  /** or they no room, and as they get one */
  bakerHasNoRoom: { pages: 1 },
  bakerGetsRoom: { pages: 2 },
  /** and as he lacks something to work */
  bakerIsHungry: { pages: 1 },
  bakerIsThirsty: { pages: 1 },
  bakerInDark: { pages: 1 },
  bakerInBadAir: { pages: 1 },
  /** Sally in the same way: what else she says goes by the rules of the inn. */
  sallyThanks: { pages: 3 },
  sallyTells: { pages: 3, hears: "lyle" },
  sallyWorks: { pages: 1 },
  sallyRests: { pages: 1 },
  sallyHasNoRoom: { pages: 1 },
  sallyGetsRoom: { pages: 2 },
  sallyIsHungry: { pages: 1 },
  sallyIsThirsty: { pages: 1 },
  sallyInDark: { pages: 1 },
  sallyInBadAir: { pages: 1 },
  /** Lyle in the same way. */
  lyleThanks: { pages: 3 },
  lyleTells: { pages: 3, hears: "auguste" },
  lyleWorks: { pages: 1 },
  lyleRests: { pages: 1 },
  lyleHasNoRoom: { pages: 1 },
  lyleGetsRoom: { pages: 2 },
  lyleIsHungry: { pages: 1 },
  lyleIsThirsty: { pages: 1 },
  lyleInDark: { pages: 1 },
  lyleInBadAir: { pages: 1 },
  /** Auguste in the same way. */
  augusteThanks: { pages: 3 },
  augusteTells: { pages: 3, hears: "ramona" },
  augusteWorks: { pages: 1 },
  augusteRests: { pages: 1 },
  /** and while the inn lacks what is to be worked in */
  augusteCannot: { pages: 1 },
  augusteHasNoRoom: { pages: 1 },
  augusteGetsRoom: { pages: 2 },
  augusteIsHungry: { pages: 1 },
  augusteIsThirsty: { pages: 1 },
  augusteInDark: { pages: 1 },
  augusteInBadAir: { pages: 1 },
  /** Ramona in the same way. */
  ramonaThanks: { pages: 3 },
  ramonaTells: { pages: 3, hears: "villa" },
  ramonaWorks: { pages: 1 },
  ramonaRests: { pages: 1 },
  /** and while the inn lacks what is to be worked in */
  ramonaCannot: { pages: 1 },
  ramonaHasNoRoom: { pages: 1 },
  ramonaGetsRoom: { pages: 2 },
  ramonaIsHungry: { pages: 1 },
  ramonaIsThirsty: { pages: 1 },
  ramonaInDark: { pages: 1 },
  ramonaInBadAir: { pages: 1 },
  ...STORY_LINES,
  ...REGULAR_LINES,
} as const satisfies Readonly<Record<string, Line>>
export type LineId = keyof typeof LINES
/** What is told at the desk by who is about to leave, or has just come, and stays for it. */
export const TOLD_AT_DESK: readonly LineId[] = [
  ...(["leaverTells", "tellerTells"] as const),
  ...TOLD_AT_DESK_BY_REGULARS,
]

export const lineOf = (id: LineId): Line => LINES[id]
