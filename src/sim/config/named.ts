import type { PersonalityId, PurposeId, TraitId } from "./guests"

/*
 * The guests who have a name and a story of their own: see named.ts in src/sim, trevor.ts
 * for that of Percy Vale, porter.ts for Edgar Lumley's, and alarms.ts for Kevin Strand's.
 */

export type NamedId = "percy" | "edgar" | "kevin"

/** What is known of one of them, where all is drawn for others. */
export type Named = Readonly<{
  personality: PersonalityId
  trait: TraitId
  purpose: PurposeId
  /** How many nights they stay. Without it that is drawn too. */
  nights?: number
  /**
   * Their own look, which nobody else has. Those come after all others: see `looks` in
   * guests.ts, and lodgers.ts in src/render. Without one it is any.
   */
  look?: number
}>

const PEOPLE: Readonly<Record<NamedId, Named>> = {
  /** A magician between engagements. */
  percy: {
    ...{ personality: "easygoing", trait: "nightOwl", purpose: "work" },
    look: 9,
  },
  edgar: {
    ...{ personality: "easygoing", trait: "nightOwl", purpose: "rest" },
    // For him to be there for a whole day of calls
    nights: 2,
    look: 10,
  },
  kevin: {
    ...{ personality: "hurried", trait: "earlyBird", purpose: "work" },
    nights: 1,
  },
}

export const NAMED = { named: PEOPLE }
