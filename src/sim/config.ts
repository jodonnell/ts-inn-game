import { BAR } from "./config/bar"
import { BOOKINGS } from "./config/bookings"
import { CELLAR } from "./config/cellar"
import { CHOIR } from "./config/choir"
import { CHORES } from "./config/chores"
import { CLOCK } from "./config/clock"
import { CREATURES } from "./config/creatures"
import { GARBAGE } from "./config/garbage"
import { GUESTS } from "./config/guests"
import { CHEF } from "./config/chef"
import { CLEANERS } from "./config/cleaners"
import { HANDYMAN } from "./config/handyman"
import { HAPPINESS } from "./config/happiness"
import { INSPECTOR } from "./config/inspector"
import { LUGGAGE } from "./config/luggage"
import { HEN } from "./config/hen"
import { KEEPSAKES } from "./config/keepsakes"
import { MONEY } from "./config/money"
import { NAMED } from "./config/named"
import { OSTRANDERS } from "./config/ostranders"
import { NAPS } from "./config/naps"
import { PLAYERS } from "./config/players"
import { BELL_STICKS } from "./config/stuckBell"
import { MENU_ITEMS } from "./config/menu"
import { RECIPES } from "./config/recipes"
import { RING } from "./config/ring"
import { SNOW } from "./config/snow"
import { STORY } from "./config/story"
import { TALK } from "./config/talk"
import { STORIES } from "./config/stories"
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
/** Those who clean a wing each. */
export type CleanerId = keyof typeof CLEANERS.cleaners
export type { BedId, InnItemId, ItemId } from "./config/money"
export type { Named, NamedId } from "./config/named"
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
  ...NAMED,
  ...TALK,
  ...CHORES,
  ...HANDYMAN,
  ...CLEANERS,
  ...CHEF,
  ...WISHES,
  ...RECIPES,
  ...MENU_ITEMS,
  ...HAPPINESS,
  ...LUGGAGE,
  ...MONEY,
  ...CREATURES,
  ...HEN,
  ...STORY,
  ...STORIES,
  ...TROUBLES,
  ...BOOKINGS,
  ...BELL_STICKS,
  ...CHOIR,
  ...INSPECTOR,
  ...OSTRANDERS,
  ...GARBAGE,
  ...CELLAR,
  ...BAR,
  ...NAPS,
  ...RING,
  ...FOAM,
  ...WASHER,
  ...SNOW,
  ...KEEPSAKES,
}

/** Every number of the game. Passed to the rules, so tests can change it. */
export type Config = Fixed<typeof NUMBERS>

export const CONFIG: Config = NUMBERS
