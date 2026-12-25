import { CHORES } from "./config/chores"
import { CLOCK } from "./config/clock"
import { CREATURES } from "./config/creatures"
import { GARBAGE } from "./config/garbage"
import { GUESTS } from "./config/guests"
import { HAPPINESS } from "./config/happiness"
import { LUGGAGE } from "./config/luggage"
import { MONEY } from "./config/money"
import { OSTRANDERS } from "./config/ostranders"
import { NAPS } from "./config/naps"
import { PLAYERS } from "./config/players"
import { STORY } from "./config/story"
import { TALK } from "./config/talk"
import { TROUBLES } from "./config/troubles"
import { WISHES } from "./config/wishes"

export type {
  Personality,
  PersonalityId,
  Purpose,
  PurposeId,
  Trait,
  TraitId,
} from "./config/guests"
export type { NameId } from "./config/ostranders"
export type { ExtraId } from "./config/chores"
export type { BedId, InnItemId, ItemId } from "./config/money"
export type { HeardFar, TimeRange } from "./config/ranges"

/** The same, but nothing in it can be changed, however deep. */
type Fixed<T> = T extends object
  ? { readonly [Key in keyof T]: Fixed<T[Key]> }
  : T

/** All in one, whatever they are about: each is explained where it is. */
const NUMBERS = {
  ...CLOCK,
  ...PLAYERS,
  ...GUESTS,
  ...TALK,
  ...CHORES,
  ...WISHES,
  ...HAPPINESS,
  ...LUGGAGE,
  ...MONEY,
  ...CREATURES,
  ...STORY,
  ...TROUBLES,
  ...OSTRANDERS,
  ...GARBAGE,
  ...NAPS,
}

/** Every number of the game. Passed to the rules, so tests can change it. */
export type Config = Fixed<typeof NUMBERS>

export const CONFIG: Config = NUMBERS
