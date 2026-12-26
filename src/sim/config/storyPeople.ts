import type { Named } from "./named"

/*
 * The guests of the stories that go on over many days: see src/sim/stories/. Who comes under
 * another name each time, or for another reason, is another one here with the same look.
 */

export type StoryPersonId =
  | "smith"
  | "jones"
  | "helen"
  | "helenKnowing"
  | "helenTold"
  | "helenCross"
  | "brown"
  | "brownSulks"
  | "pell"
  | "pellAlone"
  | "helenAlone"
  | "helenRested"
  | "helenBusiness"
  | "gordonRegular"
  | "helenRegular"
  | "bianca"
  | "buyerOne"
  | "buyerTwo"
  | "neilBack"
  | "carlaBack"
  | "neilAgain"
  | "carlaAgain"
  | "neilNear"
  | "carlaNear"
  | "neilFriend"
  | "carlaFriend"
  | "carlaNew"
  | "neilNew"
  | "idaFirst"
  | "idaAgain"
  | "idaKnowing"
  | "idaRegular"
  | "idaPacked"
  | "idaPoor"
  | "idaLight"
  | "prudence"
  | "prudenceWrites"
  | "dotsFare"
  | "dotsOther"
  | "dotGuest"
  | "dotFree"

/** Their looks, which nobody else has: see storyLodgers.ts in src/render. */
export const STORY_LOOKS = {
  gordon: 14,
  bianca: 15,
  helen: 16,
  ida: 17,
  prudence: 18,
  crewe: 19,
  dot: 20,
} as const

const { gordon, helen, bianca, ida, prudence, dot } = STORY_LOOKS

export const STORY_PEOPLE: Readonly<Record<StoryPersonId, Named>> = {
  /** Gordon Pell, who sells conservatories, on his first visit. */
  smith: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: gordon },
  },
  /** Him on the second, on which his wife comes too. */
  jones: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: gordon },
  },
  /** Neil Ostrander, and Carla, on the first visit that each makes alone: as in named.ts. */
  neilBack: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 11 },
  },
  carlaBack: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 12 },
  },
  /** Both on the same day once more, and the same once they have talked all night. */
  neilAgain: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 11 },
  },
  carlaAgain: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 12 },
  },
  neilNear: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 11 },
  },
  carlaNear: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 12 },
  },
  /** The two as friends, */
  neilFriend: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 11 },
  },
  carlaFriend: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 12 },
  },
  /** or her with another Neil. */
  carlaNew: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: 12 },
  },
  neilNew: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1 },
  },
  /** Ida Thripp, by how much she remembers, and once she knows whom one means, */
  idaFirst: {
    ...{ personality: "easygoing", trait: "earlyBird", purpose: "rest" },
    ...{ nights: 1, look: ida },
  },
  idaAgain: {
    ...{ personality: "easygoing", trait: "earlyBird", purpose: "rest" },
    ...{ nights: 1, look: ida },
  },
  idaKnowing: {
    ...{ personality: "easygoing", trait: "earlyBird", purpose: "rest" },
    ...{ nights: 1, look: ida },
  },
  idaRegular: {
    ...{ personality: "easygoing", trait: "earlyBird", purpose: "rest" },
    ...{ nights: 1, look: ida },
  },
  /** and once she has her case: with all that was in it, without the money, or the letter. */
  idaPacked: {
    ...{ personality: "easygoing", trait: "earlyBird", purpose: "rest" },
    ...{ nights: 1, look: ida },
  },
  idaPoor: {
    ...{ personality: "easygoing", trait: "earlyBird", purpose: "rest" },
    ...{ nights: 1, look: ida },
  },
  idaLight: {
    ...{ personality: "easygoing", trait: "earlyBird", purpose: "rest" },
    ...{ nights: 1, look: ida },
  },
  /** Prudence Tull, who writes for the bank, and once she writes a novel. */
  prudence: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "work" },
    ...{ nights: 1, look: prudence },
  },
  prudenceWrites: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "work" },
    ...{ nights: 7, look: prudence },
  },
  /** Whom Dot Marsh brings: one who was on the way to another inn, */
  dotsFare: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    nights: 1,
  },
  /** and one whom no other would have. */
  dotsOther: {
    ...{ personality: "hurried", trait: "partyAnimal", purpose: "party" },
    nights: 1,
  },
  /** She herself, on her last ride, and once she is told that it costs her nothing. */
  dotGuest: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: dot },
  },
  dotFree: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, nightsFree: 1, look: dot },
  },
  /** Helen Pell, who has been told that he isn't there, */
  helen: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  /** or who has understood that he is. */
  helenKnowing: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  /** The same once she has been told, or has seen for herself. */
  helenTold: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  helenCross: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  /** Him once more, as nobody has said a word: by whether a room is kept for him. */
  brown: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: gordon },
  },
  brownSulks: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: gordon },
  },
  /** Him as himself, with nowhere to go, and once his wife has fetched the car. */
  pell: {
    ...{ personality: "hurried", trait: "ordinary", purpose: "rest" },
    ...{ nights: 3, nightsFree: 1, look: gordon },
  },
  pellAlone: {
    ...{ personality: "hurried", trait: "ordinary", purpose: "rest" },
    ...{ nights: 3, nightsFree: 1, look: gordon },
  },
  /** Her by herself, before and after she has seen the room that he had, */
  helenAlone: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  helenRested: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  /** and on business, with those who buy from her. */
  helenBusiness: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  buyerOne: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1 },
  },
  buyerTwo: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1 },
  },
  /** Whichever of the two still comes. */
  gordonRegular: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: gordon },
  },
  helenRegular: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: helen },
  },
  /** With nobody to consult. */
  bianca: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: bianca },
    ...{ once: true, isPleased: true },
  },
}
