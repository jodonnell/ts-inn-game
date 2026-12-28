/*
 * What is said and told of the events that only a game with a town has, by names: the words are
 * in src/game/ui/eventWords.ts.
 */

type Line = Readonly<{
  /** Of how many parts it is, one after another. */
  pages: number
  /** Who hears it out agrees to something by that, and who walks off doesn't. */
  offers?: true
}>

export const EVENT_LINES = {
  /** Who has no mask: at the door, while they are odd, and in the evening */
  noMaskAsks: { pages: 3, offers: true },
  noMaskIsOdd: { pages: 1 },
  noMaskThanks: { pages: 2 },
  /** Who has been at the generator: with the hose in hand, and the day after */
  hoseCaught: { pages: 3, offers: true },
  hoseFound: { pages: 2, offers: true },
  /** Who went for a walk, as they are fetched, and as they have come back by themselves */
  wentOutThanks: { pages: 2 },
  wentOutIsOdd: { pages: 1 },
  /** Who wants a room that others want as well, by what they give for it */
  bedForFuel: { pages: 3, offers: true },
  bedForFood: { pages: 3, offers: true },
  bedForMedicine: { pages: 3, offers: true },
  bedForMetal: { pages: 3, offers: true },
  bedNotReady: { pages: 1 },
  /** Who is ill: what they need, before and after that is heard, and with water at hand, */
  feverAsks: { pages: 3 },
  feverWaits: { pages: 1 },
  feverThirsts: { pages: 1, offers: true },
  /** with their medicine, each day from then on, and well again, */
  feverGets: { pages: 2 },
  feverBetter: { pages: 1 },
  feverUp: { pages: 3 },
  /** or on their way to the car */
  feverGoes: { pages: 1 },
  /** Whose friend nobody else can see, with water at hand and without */
  hallowayAsks: { pages: 3, offers: true },
  hallowayWaits: { pages: 1 },
  /** Who wants to be the only one, and while no room is ready */
  onlyOneAsks: { pages: 3, offers: true },
  onlyOneWaits: { pages: 1 },
  /** Who wants their money back, and while there is too little of it */
  receiptAsks: { pages: 3, offers: true },
  receiptWaits: { pages: 1 },
  /** Who take the inn for a diner, and while there is too little for them */
  noDinerAsks: { pages: 3, offers: true },
  noDinerWaits: { pages: 1 },
  /** Who has built a machine for air of their own */
  ownAirAsks: { pages: 3, offers: true },
  /** Who speaks for all, who would rather not be left alone */
  voteAsks: { pages: 3, offers: true },
  /** Who wants to be walked to the pumps, and waits for somebody to go */
  walkAsks: { pages: 3, offers: true },
  walkWaits: { pages: 1 },
  /** Who counts all others, door by door */
  countAsks: { pages: 3, offers: true },
} as const satisfies Readonly<Record<string, Line>>
export type EventLineId = keyof typeof EVENT_LINES

export const eventLineOf = (id: EventLineId): Line => EVENT_LINES[id]

/** What is told to everybody for a moment. */
export const NOTES = {
  noMaskKnocks: 0,
  noMaskLeft: 0,
  hoseHeard: 0,
  hoseLess: 0,
  wentOutGoes: 0,
  wentOutMissing: 0,
  wentOutBack: 0,
  bedsTwo: 0,
  bedsGiven: 0,
  bedsBothGo: 0,
  pantryHeard: 0,
  pantryLess: 0,
  pantryCaught: 0,
  filterCoughs: 0,
  filterStands: 0,
  filterClean: 0,
  feverComes: 0,
  feverTaken: 0,
  hallowayCame: 0,
  hallowayPaid: 0,
  hallowayHurt: 0,
  hallowayTired: 0,
  onlyOneCame: 0,
  onlyOneBroken: 0,
  onlyOneKept: 0,
  receiptCame: 0,
  receiptHeard: 0,
  receiptPaid: 0,
  noDinerCame: 0,
  noDinerFed: 0,
  noDinerAte: 0,
  noDinerLeft: 0,
  ownAirRuns: 0,
  ownAirPulled: 0,
  ownAirOver: 0,
  voteHeld: 0,
  voteLost: 0,
  voteBroken: 0,
  voteKept: 0,
  walkCoat: 0,
  walkAlone: 0,
  walkPaid: 0,
  walkLost: 0,
  walkThirsty: 0,
  countBegins: 0,
  countRight: 0,
  countWrong: 0,
  countSent: 0,
} as const
export type NoteId = keyof typeof NOTES
