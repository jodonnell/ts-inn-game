/*
 * What is said in the stories of those who live at the inn, by names, as in lines.ts: which of
 * them is when is in src/game/sim/stories, and the words are in src/outside/town/ui/storyWords.ts.
 */

type Line = Readonly<{ pages: number }>

export const STORY_LINES = {
  /** What Ambrose wants, while he waits for it, as he has it, and if nobody does it: his sign, */
  ambroseSignAsks: { pages: 3 },
  ambroseSignWaits: { pages: 1 },
  ambroseSignGets: { pages: 2 },
  ambroseSignLate: { pages: 2 },
  /** a kettle, of which he makes a pan, */
  ambroseKettleAsks: { pages: 3 },
  ambroseKettleWaits: { pages: 1 },
  ambroseKettleGets: { pages: 3 },
  ambroseKettleLate: { pages: 2 },
  /** and that pan taken to whom he owes it. */
  ambrosePanAsks: { pages: 3 },
  ambrosePanWaits: { pages: 1 },
  ambrosePanGets: { pages: 4 },
  ambrosePanLate: { pages: 2 },
  /** Basil in the same way: his sourdough, */
  basilStarterAsks: { pages: 3 },
  basilStarterWaits: { pages: 1 },
  basilStarterGets: { pages: 3 },
  basilStarterLate: { pages: 2 },
  /** butter, */
  basilButterAsks: { pages: 3 },
  basilButterWaits: { pages: 1 },
  basilButterGets: { pages: 2 },
  basilButterLate: { pages: 2 },
  /** and a loaf taken to his sister, who answers the next day. */
  basilTinAsks: { pages: 3 },
  basilTinWaits: { pages: 1 },
  basilTinBetween: { pages: 1 },
  basilTinGets: { pages: 3 },
  basilTinLate: { pages: 2 },
} as const satisfies Readonly<Record<string, Line>>
export type StoryLineId = keyof typeof STORY_LINES
