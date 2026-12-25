import { BOOKINGS } from "./config/bookings"
import { CHORES } from "./config/chores"
import { CLOCK } from "./config/clock"
import { CREATURES } from "./config/creatures"
import { GUESTS } from "./config/guests"
import { HANDYMAN } from "./config/handyman"
import { HAPPINESS } from "./config/happiness"
import { LUGGAGE } from "./config/luggage"
import { KEEPSAKES } from "./config/keepsakes"
import { MONEY } from "./config/money"
import { PLAYERS } from "./config/players"
import { RING } from "./config/ring"
import { SNOW } from "./config/snow"
import { STORY } from "./config/story"
import { TALK } from "./config/talk"
import { TROUBLES } from "./config/troubles"
import { FOAM } from "./config/foam"
import { WASHER } from "./config/washer"
import { WISHES } from "./config/wishes"

export type {
  Personality,
  PersonalityId,
  Purpose,
  PurposeId,
  Trait,
  TraitId,
} from "./config/guests"
export type { Caller, CallerId } from "./config/bookings"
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
  ...HANDYMAN,
  ...WISHES,
  ...HAPPINESS,
  ...LUGGAGE,
  ...MONEY,
  ...CREATURES,
  ...STORY,
  ...TROUBLES,
  ...RING,
  ...FOAM,
  ...WASHER,
  ...SNOW,
  ...KEEPSAKES,
  ...BOOKINGS,
}

/** Every number of the game. Passed to the rules, so tests can change it. */
export type Config = Fixed<typeof NUMBERS>

export const CONFIG: Config = NUMBERS
