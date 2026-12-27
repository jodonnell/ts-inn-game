import type { Night } from "./state"
import type { TownMap } from "./place"

/*
 * One can go out more than once a day. What somebody has done out there stays so until the next
 * morning: what is searched and taken, what fell and still lies there, and the pump.
 */

/** What a trip leaves for the next one of that day. */
export type Left = Pick<Night, "lies" | "uncovered" | "drops" | "pump"> &
  Readonly<{
    /** They have been scared off, and don't come out before the next day. */
    isBakerHiding?: true
  }>

/** That of a trip that is over. */
export const leftOf = ({
  lies,
  uncovered,
  drops,
  pump,
  baker,
}: Night): Left => ({
  ...{ lies, uncovered },
  ...(drops && { drops }),
  ...(pump && { pump }),
  ...((baker?.does === "hides" || baker?.does === "flees") && {
    isBakerHiding: true as const,
  }),
})

/** What of it there is as another trip begins. */
export const foundAgain = ({
  lies,
  uncovered,
  drops,
  pump,
}: Left): Pick<Night, "lies" | "uncovered" | "drops" | "pump"> => ({
  ...{ lies, uncovered },
  // By other names than those who fall on this trip have.
  ...(drops && {
    drops: Object.fromEntries(
      Object.values(drops).map((each, i) => [`before-${i}`, each]),
    ),
  }),
  ...(pump && { pump }),
})

/** The baker at the start of a trip, who waits to be freed, or hides. */
export const bakerAtFirst = (
  { people }: TownMap,
  left: Left | undefined,
  step: number,
): NonNullable<Night["baker"]> => ({
  ...{ ...people.baker, way: 0, since: step, helped: 0 },
  does: left?.isBakerHiding ? "hides" : "waits",
})
