import type { Tip } from "./barter"
import type { GameState } from "@/src/sim/state"
import type { MealId, WareId } from "@/src/outside/town/sim/gives"
import type { HeardId, LineId } from "@/src/outside/town/sim/lines"
import type { Pack } from "@/src/outside/town/sim/packing"
import type { LootId, RescuedId } from "@/src/outside/town/sim/place"
import type { FoundId } from "@/src/outside/combat/sim/raid/kit"
import type { Bag, Night } from "@/src/outside/town/sim/state"
import type { Left } from "@/src/outside/town/sim/trips"
import type { Breakfast } from "./breakfast"
import type { Tonight } from "./tonight"
import type { Favor } from "./favors"
import type { EventsNow } from "./events/state"
import type { Before, Meanwhile } from "./meanwhile"
import type { People } from "./people"
import type { Stories } from "./stories/state"
import type { Place } from "@/src/sim/world"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { Yard } from "@/src/outside/combat/sim/yard/state"

/*
 * The whole game: the inn, and what there may be outside. Here is also what has come of the
 * nights out there at the inn. Plain data, as all of the game's state.
 */

/** Somebody brought home, who lives in the inn from then on: see residents.ts. They are drawn like a guest. */
export type Resident = Readonly<{
  /** The day they came, as the inn counts them. */
  since: number
  place: Place
  /** The door they go through: see `Guest`. */
  through?: Readonly<{ from: string; to: string; shut: boolean }>
  /** The seat they have, from when they are on the way to it. */
  seat?: string
  /** Which players they have thanked for it. */
  thanked: readonly string[]
  /** They went without food or water on a day, and have had none since. */
  hungry?: true
  thirsty?: true
}>

/** What became of a trip, for who came home from it. */
export type NightNews = Readonly<{
  /** The last is of who wasn't out at all, but at the inn as it had no air left: see noAir.ts. */
  kind: "home" | "dawn" | "down" | "noAir"
  at: number
  /** What went missing of the stores then. */
  lost?: readonly LootId[]
  brought: readonly LootId[]
  /** Who was brought home on it. */
  rescued?: RescuedId
  /** What went on at the inn. It is missing while nobody is up who could be told. */
  meanwhile?: Meanwhile
}>

export type Talk = Readonly<{
  /** The id of a guest, or of who lives here. */
  who: string
  line: LineId
  /** Which part of it, counted from 0. */
  page: number
}>

/** Since when somebody looks into the chest or at what is made, and whether they have stood still since. */
export type Look = Readonly<{
  since: number
  stands?: true
  /** The guest who buys things. The chest may be anywhere then. */
  buyer?: string
  /** Who makes things for them. Then it is what those can make, and no chest: see bench.ts. */
  maker?: RescuedId
  /** They pick what there is for dinner, and it is no chest either: see stove.ts. */
  stove?: true
}>

/** Where the players are in what the game opens with: see opening.ts. */
/**
 * They wake up in the dark, look for what they need and go out with it, pour in the fuel that
 * they bring, walk through the rooms as the lights come on, and see the sign with the name.
 */
export type OpeningPart = "wakes" | "seeks" | "pours" | "lights" | "title"
export type OpeningThing = "siphon" | "pistol" | "can"

export type Opening = Readonly<{
  at: OpeningPart
  /** Since which step. */
  since: number
  /** What they have picked up by now, for all of them. */
  took: readonly OpeningThing[]
  /** How many doors there were between them and where they are to go, at best, and since when. */
  nearest?: Readonly<{ doors: number; since: number }>
  /** The rooms whose lights are on, and since when, once there is power. */
  lit?: Readonly<Record<string, number>>
  /** Since when somebody waits in the street for the other to come along. */
  waits?: number
  /** Who wants to skip it. */
  skips: readonly string[]
}>

export type Town = Readonly<{
  seed: number
  /** Which map one goes out into, if it isn't the usual one. */
  map?: MapId
  /** On how many days somebody has been out, which how it looks out there goes by. */
  nights: number
  /** The last of them, how often they went out on it, and what they left as it was. */
  today?: Readonly<{ day: number; trips: number; left?: Left }>
  /** What was brought home, has a place of its own and isn't used yet. Money is with that of the inn. */
  stock: Readonly<Record<LootId, number>>
  /** The last day on which anybody had any of these, and who, by their ids: see portions.ts. */
  supplied?: Readonly<{
    day: number
    food?: readonly string[]
    water?: readonly string[]
  }>
  /** How many portions are left in a box of food that is open, and in one of water. */
  opened?: number
  openedWater?: number
  /** The breakfast of the last day that had one: see breakfast.ts. */
  breakfast?: Breakfast
  /** What was last picked for dinner, and for which day: see tonight.ts. */
  tonight?: Tonight
  /** Dishes of one stand on the table in the lobby. */
  dishes?: true
  /** What a guest would like to have, or was the last to, and who has asked: see favors.ts. */
  favor?: Favor
  asked?: readonly string[]
  /** Where something lies, by who had nothing else for a room: see barter.ts. */
  tips?: readonly Tip[]
  /** Guests phone for coffee, towels and the like again: see luxuries.ts. */
  luxuries?: true
  /** There was a hot dinner that a player was there for: see dinner.ts. It is missing until then. */
  hasDined?: true
  /** The chest in the supply closet, for all that has no place of its own: see storeroom.ts. */
  chest: Pack
  /** How many shelves were built for it. It is missing before the first. */
  shelves?: number
  /** The rain barrel, once it is built: what was left in it at a step, in minutes of the hardest rain. See barrel.ts. */
  barrel?: Readonly<{ since: number; left: number }>
  /** What each player has in their backpack by day, and takes along. */
  packs: Readonly<Record<string, Pack>>
  /** Who has the chest open, or sells what is in it. It is missing while nobody does. */
  looks?: Readonly<Record<string, Look>>
  /**
   * Who has been told that what they bring stays in their backpack until they put it away: now, as
   * they have come home with something for the first time, or on a day before.
   */
  unpacks?: Readonly<Record<string, "now" | "known">>
  /** What is left in the generator: see generator.ts. */
  tank: number
  /** How good the air is, while it isn't as good as it can be: see air.ts. */
  air?: number
  /** What is left in the battery of the scrubber, while it isn't full: see scrubber.ts. */
  battery?: number
  /** Until which step it clears by itself, after there was none left: see noAir.ts. */
  airing?: number
  /** What is true of each player, wherever they are: see people.ts. */
  people: People
  /** What of all that has ever been brought. */
  had: readonly LootId[]
  /** What lies out there on the next night that anybody goes out, and only on that. */
  bags: readonly Bag[]
  /** What was heard, in order. It says where to go. */
  heard: readonly HeardId[]
  owns: readonly WareId[]
  /** How often each step was made of a kind of gun, but not for one that was gone for good. */
  made?: Readonly<Partial<Record<FoundId, readonly number[]>>>
  /** All that is out there or with who is out, just for a step of the inn meanwhile: see barter.ts. */
  outThere?: readonly LootId[]
  /** What each player has eaten for the night to come. */
  meals: Readonly<Record<string, readonly MealId[]>>
  /** The guest in the lobby who still has something to tell. */
  teller?: string
  /** The guest of the first morning, who tells something to whoever checks them out. */
  leaver?: string
  /** Nobody has had a look into the supply closet yet, on the first morning. */
  unseen?: true
  /** Who has been brought home. Whoever isn't in it is still out there. */
  residents: Readonly<Partial<Record<RescuedId, Resident>>>
  /** What was baked on a day: how much of it is left, and who would like some, since when. */
  bread?: Readonly<{
    day: number
    loaves: number
    /** There is coffee with it. */
    coffee?: true
    wanted: readonly Readonly<{ guest: string; since: number }>[]
    /** Who has had some that day, or has given up on it. */
    had: readonly string[]
  }>
  /** The players with a loaf in hand. */
  carries: readonly string[]
  talks: Readonly<Record<string, Talk>>
  /** How the inn was as each went out who hasn't been told yet what went on since. */
  before?: Readonly<Record<string, Before>>
  /** Who is out with a bag for the big bin, or was, and hasn't come in again. */
  errands?: readonly string[]
  /** Who has lain down by day, for the time to go by. */
  rests: readonly string[]
  /** The trip that somebody is out on. All who are out are on the same one. */
  night?: Night
  /** What goes on of what a day brings here: see events/. It is missing while nothing does. */
  events?: EventsNow
  /** What those want who live here, and how far that is: see stories/. It is missing until then. */
  stories?: Stories
  /** The last day on which a guest fell ill. It is missing until one has: see events/fever.ts. */
  fevered?: number
  /** It is missing once that is over, and in all games that begin without it. */
  opening?: Opening
  /** What each was told as they last came home. */
  news?: Readonly<Record<string, NightNews>>
}>

export type WholeState = GameState &
  Readonly<{
    /** A fight in place of everything else, or nothing: see yard/. */
    yard?: Yard
    /** The town around the inn. Only the classic game has none, and what is tried out without it. */
    town?: Town
  }>
