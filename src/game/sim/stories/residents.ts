import type { RescuedId } from "@/src/outside/town/sim/place"
import type {
  CarriedThing,
  FetchedThing,
} from "@/src/outside/town/sim/storyThings"
import type { StoryLineId } from "@/src/outside/town/sim/storyLines"
import type { StoryPlace } from "./places"
import type { KeepsakeId, StoryId } from "./state"

/*
 * What those want who live at the inn: three things each, one after another. All of it is here, as
 * data, and the rules in step.ts are the same for whoever it is. Doing nothing is fine as well: they
 * see to it themselves in the end, and say so.
 */

export const STORY = {
  /** They have had a room, or got over the last, for so many days as they want something. */
  apart: 2,
  /** For so many days they wait for somebody to do it, or to hear of it. */
  waits: 4,
  /** From when on a day something begins, in minutes after midnight. */
  from: 8 * 60,
} as const

type Step = Readonly<{
  /** What they say as they want it, while they wait for it, as they have it, */
  asks: StoryLineId
  waits: StoryLineId
  gets: StoryLineId
  /** and if nobody has done it. */
  late: StoryLineId
  /** What stays at the inn if somebody did. */
  leaves: KeepsakeId
  /** Where it lies, or is to be left. */
  place: StoryPlace
}> &
  (
    | Readonly<{ does: "fetch"; what: FetchedThing }>
    | Readonly<{
        does: "carry"
        what: CarriedThing
        /** So many days later there is something to tell of it, */
        answers: number
        /** and until then they say this. */
        between?: StoryLineId
      }>
  )

export const STORIES: Readonly<
  Record<StoryId, Readonly<{ who: RescuedId; steps: readonly Step[] }>>
> = {
  ambrose: {
    who: "armorer",
    steps: [
      {
        ...{ does: "fetch", what: "panSign", leaves: "sign" },
        place: { in: ["workshop", "hardware"], kinds: ["shelf"] },
        ...{ asks: "ambroseSignAsks", waits: "ambroseSignWaits" },
        ...{ gets: "ambroseSignGets", late: "ambroseSignLate" },
      },
      {
        ...{ does: "fetch", what: "kettle", leaves: "lid" },
        place: { in: ["camp", "park"], kinds: ["suitcases", "picnic"] },
        ...{ asks: "ambroseKettleAsks", waits: "ambroseKettleWaits" },
        ...{ gets: "ambroseKettleGets", late: "ambroseKettleLate" },
      },
      {
        ...{ does: "carry", what: "jamPan", leaves: "ticket", answers: 0 },
        place: { in: ["diner"], kinds: ["lunchCounter", "table"] },
        ...{ asks: "ambrosePanAsks", waits: "ambrosePanWaits" },
        ...{ gets: "ambrosePanGets", late: "ambrosePanLate" },
      },
    ],
  },
  basil: {
    who: "baker",
    steps: [
      {
        ...{ does: "fetch", what: "starter", leaves: "starter" },
        place: { in: ["dinerKitchen", "bakery"], kinds: ["shelf"] },
        ...{ asks: "basilStarterAsks", waits: "basilStarterWaits" },
        ...{ gets: "basilStarterGets", late: "basilStarterLate" },
      },
      {
        ...{ does: "fetch", what: "butter", leaves: "butter" },
        place: { in: ["pumps", "petrol"], kinds: ["iceBox", "machine"] },
        ...{ asks: "basilButterAsks", waits: "basilButterWaits" },
        ...{ gets: "basilButterGets", late: "basilButterLate" },
      },
      {
        ...{ does: "carry", what: "breadTin", leaves: "note", answers: 1 },
        place: { in: ["millRoad", "innStreet"], kinds: ["bus"] },
        ...{ asks: "basilTinAsks", waits: "basilTinWaits" },
        ...{ between: "basilTinBetween" },
        ...{ gets: "basilTinGets", late: "basilTinLate" },
      },
    ],
  },
}

export const STORY_IDS = Object.keys(STORIES) as readonly StoryId[]

/** The step that one of them is at, or none once all are over. */
export const stepOf = (id: StoryId, step: number): Step | undefined =>
  STORIES[id].steps[step]

/** Whose story it is who lives here, if they have one. */
export const storyOf = (who: string): StoryId | undefined =>
  STORY_IDS.find((id) => STORIES[id].who === who)
