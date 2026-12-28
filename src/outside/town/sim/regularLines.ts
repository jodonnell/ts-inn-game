/*
 * What those say who come back to the inn, by names, as in lines.ts: who says which of them when is in
 * src/game/sim/stories, and the words are in src/outside/town/ui/regularWords.ts. Each has the same:
 * at the desk on each of three visits, by how the one before went, or after there was no room, then
 * something in the evening of each, and as they leave for good.
 */

type Line = Readonly<{ pages: number }>

export const REGULAR_LINES = {
  silas1Hello: { pages: 3 },
  silas2Well: { pages: 3 },
  silas2Badly: { pages: 3 },
  silas3Well: { pages: 2 },
  silas3Badly: { pages: 2 },
  silasFull: { pages: 3 },
  silas1Chat: { pages: 3 },
  silas2Chat: { pages: 2 },
  silas3Chat: { pages: 2 },
  silasByeWell: { pages: 2 },
  silasByeBadly: { pages: 2 },
  kevin1Hello: { pages: 3 },
  kevin2Well: { pages: 3 },
  kevin2Badly: { pages: 3 },
  kevin3Well: { pages: 2 },
  kevin3Badly: { pages: 2 },
  kevinFull: { pages: 2 },
  kevin1Chat: { pages: 2 },
  kevin2Chat: { pages: 2 },
  kevin3Chat: { pages: 2 },
  kevinByeWell: { pages: 2 },
  kevinByeBadly: { pages: 2 },
  judith1Hello: { pages: 3 },
  judith2Well: { pages: 3 },
  judith2Badly: { pages: 3 },
  judith3Well: { pages: 2 },
  judith3Badly: { pages: 2 },
  judithFull: { pages: 2 },
  judith1Chat: { pages: 2 },
  judith2Chat: { pages: 2 },
  judith3Chat: { pages: 2 },
  judithByeWell: { pages: 2 },
  judithByeBadly: { pages: 2 },
  judithGets: { pages: 2 },
  hugo1Hello: { pages: 3 },
  hugo2Well: { pages: 3 },
  hugo2Badly: { pages: 3 },
  hugo3Well: { pages: 3 },
  hugo3Badly: { pages: 2 },
  hugoFull: { pages: 2 },
  hugo1Chat: { pages: 3 },
  hugo2Chat: { pages: 3 },
  hugo3Chat: { pages: 3 },
  hugoByeWell: { pages: 2 },
  hugoByeBadly: { pages: 2 },
  stanley1Hello: { pages: 3 },
  stanley2Well: { pages: 3 },
  stanley2Badly: { pages: 2 },
  stanley3Well: { pages: 2 },
  stanley3Badly: { pages: 2 },
  stanleyFull: { pages: 2 },
  stanley1Chat: { pages: 2 },
  stanley2Chat: { pages: 2 },
  stanley3Chat: { pages: 3 },
  stanleyByeWell: { pages: 2 },
  stanleyByeBadly: { pages: 2 },
} as const satisfies Readonly<Record<string, Line>>
export type RegularLineId = keyof typeof REGULAR_LINES

/** All but what they tell in the evening, or say of what they have just been given. */
export const TOLD_AT_DESK_BY_REGULARS = (
  Object.keys(REGULAR_LINES) as RegularLineId[]
).filter((id) => !id.endsWith("Chat") && id !== "judithGets")
