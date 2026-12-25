import type { PersonalityId, PurposeId, TraitId } from "./guests"

/* The guests who have a name and a face of their own: see named.ts in src/sim. */

export type NamedId = "percy"

/** What is as good as drawn for one who has a name, as it is always the same. */
type Named = Readonly<{
  personality: PersonalityId
  trait: TraitId
  purpose: PurposeId
  /** After those of all others: see `looks` in guests.ts, and lodgers.ts in src/render. */
  look: number
}>

const PEOPLE: Readonly<Record<NamedId, Named>> = {
  /** Percy Vale, a magician between engagements. His mouse is in trevor.ts. */
  percy: {
    ...{ personality: "easygoing", trait: "nightOwl", purpose: "work" },
    look: 9,
  },
}

export const NAMED = { named: PEOPLE }
