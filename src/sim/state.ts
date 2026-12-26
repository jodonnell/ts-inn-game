import type { RegularId } from "./config/bar"
import type {
  Nature,
  Condition,
  Booking,
  Doings,
  Schedule,
  AtDesk,
  Calls,
  Speech,
  Bothers,
  Memories,
  Thieving,
} from "./guestState"
import type {
  BedId,
  CallerId,
  CleanerId,
  Config,
  ExtraId,
  InnItemId,
  ItemId,
  NamedId,
} from "./config"
import type { TellId } from "./hiring"
import type { KindWordId, LineId, SaidId } from "./dialogue"
import type { Mark } from "./oldKeys"
import type { Reason } from "./stays"
import type { Stories } from "./stories/memory"
import type { Place, Rect } from "./world"
import type { Town as TownAround } from "./town/state"
import type { Yard } from "./yard/state"

export { type GameOptions, firstLaundry, createGame } from "./createGame"

export type Player = Readonly<{
  id: string
  place: Place
  /**
   * How many steps of running they have yet to rest from. It is missing when
   * they are well rested.
   */
  tired?: number
  /**
   * They are out of breath, and for how many steps they can't walk yet. It is
   * missing when they aren't.
   */
  puffs?: number
  /**
   * How many steps until holding interact works on jobs, or 0 if it already
   * does. While it is above 0, letting go taps. It is missing when interact is
   * up, and when its press has tapped: holding on then does nothing.
   */
  workIn?: number
  /**
   * The conversation they are in: the guest's id, the line being said, and
   * since when: the step of the first state with that line. Its sentences come
   * one after another from then, the same for everyone. It is missing when they
   * aren't talking. Nobody else can talk to that guest.
   */
  talk?: Readonly<{ guest: string; line: LineId; since: number }>
  /**
   * The answer they last gave a guest, or something else they said to one,
   * over their head for all to hear, and since when: the step of the first state
   * with it. It is missing once it has been there for `answerSteps`, and before
   * they have said anything. An answer that offers a room keeps which that was,
   * by its name: see `OFFERS` in talking.ts.
   */
  said?: Readonly<{ choice: SaidId; since: number; room?: string }>
  /**
   * The last kind thing they said, so that the next is another: see kindWords.ts.
   * It is missing until they have.
   */
  lastKindWord?: KindWordId
  /**
   * The goose has just bitten them: for how many steps they can do nothing yet, and
   * which way they are pushed: see bitten.ts. It is missing otherwise.
   */
  bitten?: Readonly<{
    left: number
    moveX: -1 | 0 | 1
    moveY: -1 | 0 | 1
    /** Or it was no goose, and they have slipped on an egg: see slipping.ts. */
    by?: "egg"
  }>
  /**
   * The skunk has sprayed them: for how many steps they still reek, and how many steps of
   * work it has had to wash that off: see reek.ts. It is missing otherwise.
   */
  reeks?: Readonly<{ left: number; work: number }>
  /**
   * They are in bed with the report on their day open, and how many steps they can't
   * close it for yet. It is missing once they have closed it: see report.ts.
   */
  reads?: number
  /**
   * What they have open there in place of the report, which came before it. `reads` is
   * for how long they can't close that. It is missing while they read the report, and
   * once all is closed.
   */
  page?: "mortgage" | "shop"
  /** How many eggs they have in a pocket: see eggs.ts. It is missing if there is none. */
  eggs?: number
  /** What they have bought, in that order: see shop.ts. It is missing until they have. */
  owns?: readonly ItemId[]
  /**
   * They have gone to bed, at the end of this day, counted as `dayOf` does, or sleep on the
   * floor where they are: see bedtime.ts. It is missing while they are up.
   */
  inBed?: number
  /** They have asked to skip the opening scene. It is missing once it is over. */
  skips?: true
  /** Their window is gone: see away.ts. It is missing while they are there. */
  away?: true
}>

/** What can change about a bed or a coffee machine. */
export type FixtureState = Readonly<{
  /** It needs no work now: the bed is made, or there is coffee in the machine. */
  done: boolean
  /** How many steps of work it has had towards being done, or 0 once it is. */
  work: number
  /**
   * That of a bed whose guest has left for good, until it has been stripped, and then
   * that there is none on it: see linen.ts. It is missing for any other bed.
   */
  linen?: "used" | "none"
  /** How many cups are left in a coffee machine: see pot.ts. It is missing if none is. */
  cups?: number
}>

/** Mud on the floor, to clean away. It never blocks walking. */
export type Mud = Rect &
  Readonly<{
    /** Unique among all the mud and fixtures. */
    id: string
    /** How many steps of work it has had. Once cleaned, it is gone. */
    work: number
  }>

/** The rack, where the key hangs on its hook, or the person carrying it. */
export type KeyHolder =
  "rack" | Readonly<{ kind: "player" | "guest"; id: string }>

/** A mouse that is about in the inn: see scurrying.ts. */
export type Mouse = Readonly<{
  place: Place
  /** Its own random number generator, so that its ways change nothing else that is drawn. */
  random: number
  /** The corners of the way it runs, the next one first. It is missing while it sits. */
  way?: readonly Place[]
  /** It runs from a player, or has, and gets its breath back. It is missing otherwise. */
  flees?: true
  /** It came for the rubbish in a guest's room. It is missing if it didn't. */
  nested?: true
  /** For how many steps it still sits. It is 0 while it runs. */
  sits: number
}>

/** A raccoon that is about in the inn, and gets about as a mouse does: see raccoon.ts. */
export type Raccoon = Omit<Mouse, "nested"> &
  Readonly<{
    /** How many pieces of rubbish it has with it, to drop as it goes. */
    loot: number
    /** What it is at while it sits: a bin, or a shut door. It is missing otherwise. */
    does?: "digs" | "opens"
    /** It has had enough, and is on its way out. It is missing until then. */
    leaves?: true
  }>

/** The bat that is about on an evening: see bat.ts. */
export type Bat = Readonly<{
  /** Where it is, and flies to. It gets about as a mouse does, but in the air. */
  flies: Mouse
  /** When it finds its own way out, in minutes since the game's first midnight. */
  until: number
  /** The rooms whose lamps players have put out for it. They are lit once it is gone. */
  dark: readonly string[]
  /** The ids of the guests who have shrieked at it, but for those whose room it was in. */
  seenBy: readonly string[]
}>

/** Somebody in the inn, by their id. */
export type Person = Readonly<{ kind: "player" | "guest"; id: string }>

/** The goose that is after everybody: see goose.ts. */
export type Goose = Readonly<{
  place: Place
  /**
   * It storms in, and honks. Then it goes after somebody, warns them, and charges, or
   * bangs at a shut door that is in its way. Who gets away has it stand there for a
   * moment, and from who doesn't it backs off, to honk again. At last it struts out by
   * itself, or it is shut out, and leaves.
   */
  does:
    | "storms"
    | "honks"
    | "stalks"
    | "hisses"
    | "charges"
    | "skids"
    | "gloats"
    | "bangs"
    | "struts"
    | "leaves"
  /** The step of the first state in which it does. */
  since: number
  /** Whom it is after, and whom it has bitten last. Each is missing if there is nobody. */
  after?: Person
  last?: Person
  /** Where it charges to, straight ahead. It is missing if it doesn't. */
  to?: Place
  /** The corners of its way, the next one first. It is missing while it has none. */
  way?: readonly Place[]
  /** The door that it bangs at. It is missing if it doesn't. */
  door?: string
}>

/**
 * The goose on a later day on which it is out there in the street: see gooseReturns.ts.
 * It waits, or has the step since which the front door has stood open then. Once it has
 * come in, there is the step in which it did instead.
 */
export type GooseReturns =
  "waits" | Readonly<{ openSince?: number; inSince?: number }>

/** The enormous dog of a guest: see dog.ts. */
export type Dog = Readonly<{
  place: Place
  /** Whose he is, by the guest's id. They may have left already. */
  owner: string
  /** His own random number generator, so that he changes nothing else that is drawn. */
  random: number
  /**
   * He keeps by his owner, goes to their room and rests there, or leaves the inn once
   * they have. Between two rests he has a look round, for a bed to nap on. Or a player
   * leads him.
   */
  does: "heels" | "homes" | "rests" | "roams" | "naps" | "led" | "leaves"
  /**
   * Until when he rests, naps or lets himself be led, in minutes since the game's first
   * midnight.
   */
  until?: number
  /** The guest room with the bed that he goes to, or is on. */
  room?: string
  /** Who leads him. */
  leader?: string
  /** For how many steps he has been outside with them. It is missing before that. */
  out?: number
  /** Until when he has had enough of a walk, once he has been for one. */
  content?: number
  /** The corners of his way, the next one first. It is missing while he has none. */
  way?: readonly Place[]
  /** The shut door that he barks at, and since which step. It is missing if he doesn't. */
  barks?: Readonly<{ door: string; since: number }>
  /** How many patches of mud his paws still leave. It is missing once they are clean. */
  paws?: number
  /** How far he has gone since he left the last. */
  sinceMud: number
}>

/** One of the neighbors who are in a snowball fight. */
export type Fighter = Readonly<{
  id: string
  /** What they look like, as with guests. */
  look: number
  place: Place
  /** The corners of their way, the next one first. It is missing while they stand. */
  way?: readonly Place[]
  /** The step in which they throw their next ball, if they have one. */
  next: number
  /** How many they have, */
  left: number
  /** and how many of the players have hit them. */
  hits: number
  /** They have had enough, or were told to go. It is missing until then. */
  goesHome?: true
  /** They have opened the front door to go, and shut it behind them. */
  opened?: true
}>

/** A snowball in the air. */
export type Snowball = Readonly<{
  /** The id of who has thrown it. */
  by: string
  /** The fighter at whom a player has thrown it. It is missing if a fighter has. */
  at?: string
  from: Place
  to: Place
  /** From which step until which it flies. */
  since: number
  lands: number
}>

/** A snowball fight that has come in from the street: see snowballs.ts. */
export type SnowFight = Readonly<{
  /** The step in which it began. */
  since: number
  /** Its own random number generator. */
  random: number
  fighters: readonly Fighter[]
  balls: readonly Snowball[]
}>

/** A toddler on the run from bedtime: see toddler.ts. */
export type Toddler = Readonly<{
  place: Place
  /** The guest room that they ran from. */
  home: string
  /** They run and giggle by turns, go by the hand of who caught them, or go to bed. */
  does: "runs" | "giggles" | "held" | "goesHome"
  /** Their own random number generator, so that their ways change nothing else drawn. */
  random: number
  /** The step in which they ran off. */
  since: number
  /** For how many steps they still giggle. */
  rests: number
  /** How many muddy prints they have yet to leave, and how far they ran since the last. */
  prints: number
  far: number
  /** The corners of their way, the next one first. It is missing while they have none. */
  way?: readonly Place[]
  /** The player who has them by the hand. It is missing unless one does. */
  by?: string
  /** Somebody has brought them to their door. It is missing if they go home by themselves. */
  brought?: true
}>

/** The goose, once it has come: before that, and once it is gone for good, only so much. */
export type GooseState = "notYet" | Goose | "gone"

/** The skunk that sits by the front door: see skunk.ts. */
export type Skunk = Readonly<{
  place: Place
  /**
   * It comes, and sits down. By an open front door it enters after a while. It follows something to eat, and goes back once there is
   * none. From who runs near it, or shuts a door, it gets a fright: it warns them, and
   * then it sprays. At last it leaves.
   */
  does: "comes" | "sits" | "enters" | "follows" | "warns" | "sprays" | "leaves"
  /** The step of the first state in which it does. */
  since: number
  /** The corners of its way, the next one first. It is missing while it has none. */
  way?: readonly Place[]
  /** The step of the first state in which it last sprayed. It is missing until it has. */
  sprayed?: number
}>

export type Fumes = Readonly<{ room: string; left: number }>

/** An egg on the floor, where its middle is. */
export type Egg = Readonly<{ id: string; place: Place }>

/** The hen that walks in on some later days, and her eggs: see hen.ts. */
export type Hen = Readonly<{
  /** She gets about as a mouse does. It is missing once she is gone, while eggs are left. */
  bird?: Omit<Mouse, "nested"> &
    Readonly<{
      /** From when on she lays the next, in minutes since the game's first midnight. */
      lays: number
      goesHome?: true
    }>
  /** How many eggs she has laid, for each to have an id of its own. */
  laid: number
  /** Those that lie on the floor, the oldest first. */
  eggs: readonly Egg[]
}>

/** A swarm of bees that is about in the inn: see bees.ts. */
export type Bees = Readonly<{
  place: Place
  /** Their own random number generator, so that their ways change nothing else drawn. */
  random: number
  /** For how many steps they stay where they are once they have got there. */
  rests: number
  /** The corners of their way, the next one first. It is missing while they have none. */
  way?: readonly Place[]
  /** They are after something sweet, or are at it. It is missing while they aren't. */
  smells?: true
  /** They are off for good, whichever doors are shut. It is missing until then. */
  leaves?: true
}>

/**
 * The mouse of a guest room: still to come, somewhere in the inn, or gone for good. One
 * that came at night for the rubbish there is nesting in it: see rubbishMouse.ts.
 */
export type MouseState = "notYet" | "nesting" | Mouse | "gone"

/**
 * A cobweb that is being swept, with how many steps of work it has had, or one that is
 * gone, with when it can be back, in minutes since the game's first midnight.
 */
export type WebState = Readonly<{ work: number }> | Readonly<{ backAt: number }>

/** A piece of junk: gone for good, or with work on it, which it keeps. */
export type JunkState = "gone" | Readonly<{ work: number }>

/** A broken floorboard that is being repaired, with how many steps of work it has had. */
export type BoardState = Readonly<{ work: number }> | "mended"

/**
 * Since which step whoever has reserved a room has been told that somebody sees to it, or
 * has had the key, and whether they helped themselves to that.
 */
export type Visit =
  Readonly<{ told: number }> | Readonly<{ served: number; alone?: true }>

/**
 * Whose key hangs on whose hook, both by the names of the rooms. The one who was `told` last
 * that they have the room of the key goes by its tag: it is missing if nobody was.
 */
export type WrongHook = Readonly<{ key: string; hook: string; told?: string }>

/** Who has the key of each guest room, by the room's name. */
export type Keys = Readonly<Record<string, KeyHolder>>

/**
 * Where something is that lay on a floor at first. It is on a floor, with its
 * top left corner here, and its size as the world has it. Or it is in the hands
 * of the player with this id. Or it is put away, where it belongs, or gone for
 * good: nobody can get at it then. Only luggage can be on the cart. Only the towels of a room can be `used`, on the rail
 * of its bathroom once its guest has left, and then `inWash`, until clean ones hang
 * there: see towels.ts.
 */
export type Whereabouts =
  | Readonly<{ kind: "floor"; x: number; y: number }>
  | Readonly<{ kind: "carried"; by: string }>
  | Readonly<{ kind: "putAway" }>
  | Readonly<{ kind: "used" }>
  | Readonly<{ kind: "inWash" }>
  | Readonly<{ kind: "onCart" }>

/**
 * Where something is that is only there for a while, a bag of rubbish taken out
 * of a bin, a towel from the closet or a cup of coffee: on a floor, with its top left corner here
 * and its size as the config has it, or in a player's hands.
 */
export type Loose = Exclude<
  Whereabouts,
  Readonly<{ kind: "putAway" | "used" | "inWash" | "onCart" }>
>

/** Where a piece of luggage is: see luggage.ts. */
export type Luggage = Loose | Readonly<{ kind: "onCart" }>

/**
 * The luggage cart, with its top left corner here, or pushed by the player with this id,
 * who last walked this way, where it is before them: see cart.ts.
 */
export type Cart =
  | Readonly<{ kind: "floor"; x: number; y: number }>
  | Readonly<{
      kind: "carried"
      by: string
      ahead: Readonly<{ x: number; y: number }>
    }>

/**
 * A bag of rubbish. A big one has the bags of a big can in it, and says how many, if it
 * is more than one.
 */
export type Bag = Loose & Readonly<{ count?: number }>

/** A bucket, and for how many steps it has been dripped into since it was empty: see leaks.ts. */
export type Bucket = Loose & Readonly<{ water: number }>

/** The sheets of one bed: see linen.ts and laundry.ts. */
export type Linen = Loose & Readonly<{ is: "used" | "wet" | "clean" }>
/** So many towels, carried as one: see towels.ts. */
export type Towels = Linen & Readonly<{ count: number }>

/**
 * What is in a machine, the sheets of so many beds and so many towels, and when it is done,
 * in minutes since the game's first midnight. It is what one player can bring at once.
 */
export type Load = Readonly<{ sheets: number; towels: number; until: number }>

/** What is in the supply closet for beds and guests: see laundry.ts. */
export type Laundry = Readonly<{
  /** How many clean sheets and towels are on the shelves. */
  sheets: number
  towels: number
  /** How many towels guests were brought, by their room, until its used ones are taken. */
  lent: Readonly<Record<string, number>>
  washer: Load | null
  dryer: Load | null
}>

/**
 * What is wrong with a room that isn't ready: its bed, its floor, or both, or else that it
 * has no pillow or no clean towels.
 */
export type Wrong = "bed" | "floor" | "both" | "pillow" | "towels"

/**
 * Where a guest who is up is on their way to in their room. At the door they
 * wait, to burst out for a mouse: see panic.ts.
 */
export type Errand = "toBed" | "toDesk" | "toDoor"

/**
 * Someone who gets up from their bed, the chair at their desk or a seat in the
 * lobby: for how many steps they have, and what they do once they stand beside it,
 * or for a seat, once they are back in their room.
 */
export type Rising = Readonly<{
  rises: number
  from: "bed" | "desk" | "seat"
  then: Errand
}>

/**
 * Someone who is upset, and drops what they do: for how many steps no player has
 * been in their room, after enough of which they are calm. `then` is what they
 * go back to if a player walked in on them: see intruding.ts. It is missing for
 * who was woken, and sits up in bed.
 */
export type Upset = Readonly<{
  upset: number
  then?: "reading" | "working" | "toBed" | "toDesk" | Rising
}>

/** One who runs home from the mouse: for how many steps they have, up to a dash. */
export type Fleeing = Readonly<{ flees: number }>

/**
 * One who walks in their sleep: see sleepwalking.ts. They are about in the hallway, or on
 * their way into the room they are off to, or lie in the bed there. Or they go back home,
 * still asleep, or because they were woken. `steps` is for how many they have been at a
 * shut door, in that bed, or awake.
 */
export type Sleepwalking = Readonly<{
  sleepwalks: "about" | "in" | "lies" | "home" | "wakes"
  steps: number
  /** The room, by its name. It is missing until they are off to one. */
  to?: string
}>

/**
 * What a guest does in their room. In bed they sleep, or read their phone. At the
 * desk they work. In the lobby they sit. Or a player has upset them, wherever they
 * are.
 * In between they get up and walk. While there is a mouse in their room they run about
 * the hallway in a panic, and later only tremble there. Then they run home from it, and
 * calm down behind their door: see panic.ts.
 */
export type Doing =
  | "sleeping"
  | "reading"
  | "working"
  | "sitting"
  | "panics"
  | "trembles"
  | "calmsDown"
  | Fleeing
  | Sleepwalking
  | Errand
  | Rising
  | Upset

/**
 * A trip that a guest has decided on: when they go, in minutes since the game's
 * first midnight, and for how many minutes they mean to be gone.
 */
export type Outing = Readonly<{ at: number; lasts: number }>

/**
 * When a guest works in the lobby on a day: from when they set off for it, and until
 * when they stay, in minutes since the game's first midnight.
 */
export type Shift = Readonly<{ from: number; until: number }>

/**
 * The fire in the lobby: when somebody last put wood on it, in minutes since the game's
 * first midnight, and how many steps of work it has had since it burned down.
 */
export type Fire = Readonly<{ fed: number; work: number }>

/**
 * The steps at which the wind blows the front door open, or did, once and `again`, after
 * somebody has shut it. It is `over` since that one, once it is shut for good.
 */
export type Wind = Readonly<{ blows: number; again?: number; over?: number }>

/**
 * The electricity: since which step's state it is out, and how many steps of work the fuse
 * box has had, or since which it is back. It is out `byHand` if somebody has pulled the
 * fuses, and no lightning did it.
 */
export type Power =
  | Readonly<{ out: number; work: number; byHand?: true }>
  | Readonly<{ back: number }>

/**
 * What guests call about: a towel or a coffee to be brought, a blocked toilet, a full
 * bin, a cobweb over their bed, or clean sheets for it.
 */
export type Want = "towel" | "toilet" | "coffee" | "bin" | "cobweb" | "sheets"

/**
 * What a guest wants, and since when: the step they said so. `work` is how many
 * steps of work a toilet has had. It is missing if there were none.
 */
export type Wish = Readonly<{ what: Want; since: number; work?: number }>

/** Something that is made in the kitchen: see recipes.ts. */
export type Course = keyof Config["recipes"]

/** Something that a sandwich is made of. */
export type Filling = Config["fillings"][number]

/** Something that is bought for the kitchen's menu: see menu.ts. */
export type MenuId = keyof Config["menu"]

/**
 * What a guest has ordered: one thing, or several on one tray. Toast and eggs were `both`
 * before there was more, and still are in saves from then.
 */
export type Dish = Course | "both" | readonly Course[]

/**
 * The breakfast that a guest has ordered, and by when, in minutes since the game's first
 * midnight: see breakfast.ts.
 */
export type Breakfast = Readonly<{
  what: Dish
  /** What is to be in their sandwich, if there is one. */
  fillings?: readonly Filling[]
  by: number
}>

/** What became of something as somebody took it off. */
export type Cooked = "good" | "burnt"

/**
 * A tray with its plate that is off its shelf, and what is on it: see cooking.ts. Each is
 * missing if it isn't on there.
 */
export type Tray = Loose &
  Readonly<Partial<Record<Course, Cooked>>> &
  Readonly<{
    /**
     * The step of the first state in which something was on it: from then on it gets cold.
     * It is missing while nothing is.
     */
    since?: number
    /**
     * The step of the first state in which it was under the lamp, where it stays as hot as it
     * was. It is missing while it isn't there.
     */
    warm?: number
    /** What is in the sandwich on it, if there is one. */
    fillings?: readonly Filling[]
    /** Somebody has eaten from it, and it is to be washed up: see washingUp.ts. */
    used?: true
    /** The guest whose breakfast it is, by their id, if the chef has made it: see chefsWork.ts. */
    for?: string
  }>

/** How a breakfast was: at its best hot and in time, or it never came. */
export type Meal = "good" | "burnt" | "late" | "cold" | "none"

/** What a guest who is a thief takes: see loot.ts. */
export type Loot = "towel" | "sheets" | "mug"

/** Somebody who is drunk, on their way home: see singing.ts. */
export type Tipsy = Readonly<{
  /**
   * They sing at the top of their voice, or softly if they have begun again. It
   * is missing once a player has asked them to keep it down.
   */
  voice?: "loudly" | "softly"
  /** The step of the first state in which one had, while they are quiet. */
  hushed?: number
  /** How many steps after that they begin again. It is missing if they don't. */
  again?: number
}>

/** Someone staying at the inn, or hoping to. Players walk through them. */
export type Guest = Readonly<{ id: string }> &
  Nature &
  Condition &
  Booking &
  Doings &
  Schedule &
  AtDesk &
  Calls &
  Speech &
  Bothers &
  Thieving &
  Memories

/**
 * What a guest paid for their nights in a room, by the room's name, as they
 * checked out: once each. With the stars they gave, and the step of the first
 * state with it.
 */
export type Payment = Readonly<{
  guest: string
  room: string
  /** What they paid, which goes by their stars: see `amountFor` in money.ts. A tip is in it. */
  amount: number
  /** What their nights cost, whatever their stars. */
  fullPrice: number
  stars: number
  /** What made it better or worse than a room that was simply ready. */
  reasons: readonly Reason[]
  paidAt: number
  /** They were a secret reviewer: see reviewer.ts. It is missing for all others. */
  review?: true
}>

/**
 * A call to the front desk that is to come, in minutes since the game's first
 * midnight. Who calls, and what about, is only known once it has rung, and so is
 * how often nobody heard them out. That is missing until then.
 */
export type Call = Readonly<{
  at: number
  by?: string
  what?: Want
  missed?: number
  /** The room whose coffee they envy, if that is why they call: see envy.ts. */
  envies?: string
  /** They only want it because somebody else has got it: see ostranders.ts. */
}>

/** The phone at the front desk: see phone.ts. */
export type Phone = Readonly<{
  /**
   * The state of its own random number generator, so that calls change nothing
   * else that is drawn.
   */
  random: number
  /**
   * The last day for which it was drawn when calls come, counted as a guest's
   * days are. It is -1 before the first.
   */
  day: number
  /** Those still to come on that day, and the one that rings. */
  calls: readonly Call[]
  /** What the last who got through wanted. It is missing until somebody has. */
  last?: Want
  /**
   * It rings: for a call by the guest with this id, and since when, the step of
   * the first state with it. It is missing while it doesn't.
   */
  rings?: Readonly<{ by: string; since: number }>
  /**
   * When the last things came that were new for players, two at most, in minutes since the
   * game's first midnight: see pace.ts. It is missing until something has.
   */
  news?: readonly number[]
}>

/** Who phones from outside for a room for the next day: see bookings.ts. */
export type Bookings = Readonly<{
  /** The state of its own random number generator, as for the phone. */
  random: number
  /** The last day for which it was drawn whether somebody phones, or -1 before the first. */
  day: number
  /**
   * Who phones on that day, and when, in minutes since the game's first midnight. `room`
   * is the one that they would get, from when it rings until they have hung up. It is
   * missing if nobody does, and once they have.
   */
  call?: Readonly<{ at: number; who: CallerId; room?: string }>
  /**
   * The room that is kept for somebody who was told yes, and when they come. `guest` is
   * their id from when they have. It is missing if there is none, and again once they
   * have a room or are gone, whichever it is. They come all the same if the room has
   * closed meanwhile: only `room` is missing then.
   */
  kept?: Readonly<{ who: CallerId; room?: string; at: number; guest?: string }>
}>

/** Sally, who cleans the inn: see maid.ts. */
export type Maid = Readonly<{
  /** The state of her own random number generator. */
  random: number
  /** The last day for which it was drawn when she comes and goes, or -1 before her first. */
  day: number
  /** When she does on that day. It is missing until her first day, and once she has gone. */
  shift?: Shift
  /**
   * What was agreed on or taken back, and she has yet to say to a player what she thinks of
   * it, one after another. It is missing once there is none.
   */
  tells?: readonly TellId[]
  /** Where she is, and what she does. It is missing while she isn't there. */
  here?: Readonly<{
    place: Place
    /** The door she is going through, as for a guest. */
    through?: Guest["through"]
    /** The guest room she is turning over. */
    room?: string
    /** What she is busy with, and for how many steps she has been: see housework.ts. */
    busy?: Readonly<{ id: string; steps: number }>
    /** That she goes out to smoke, and once she does, until when by the clock. */
    smokes?: "onWay" | number
    /**
     * The last time that she went for a coffee, if she has: whether she had one, and
     * until when by the clock it lasts, or she doesn't look for one again.
     */
    coffee?: Readonly<{ had: boolean; until: number }>
    /** What she last said to a player, since the step it begins: see grumbling.ts. */
    says?: Omit<NonNullable<Guest["says"]>, "room">
  }>
}>

/** One who sings in the choir. */
export type Singer = Readonly<{
  id: string
  place: Place
  /** What they look like, as for a guest. */
  look: number
  /** The corners of their way, the next one first. It is missing while they stand. */
  way?: readonly Place[]
  /** The player they come along with, by their id. It is missing if there is none. */
  after?: string
  /** They have been asked to keep it down, and are quiet until this step. */
  quiet?: number
  /** They are on their way out for good, or wait in the street for the others. */
  out?: true
}>

/** The choir that rehearses in the lobby: see choir.ts. */
export type Choir = Readonly<{
  /** Its own random number generator, so that it changes nothing else that is drawn. */
  random: number
  /** The step in which it came. */
  since: number
  singers: readonly Singer[]
  /** What it sings, since the step it began. It is missing before its first line. */
  says?: Readonly<{ line: LineId; since: number }>
  /** How many guests it has woken. */
  woke: number
  /** Since which step all of them are out. It is missing until then. */
  ends?: number
}>

/** The smoke that fills the lobby: see smoke.ts. */
export type Smoke = Readonly<{
  /** The step of the first state with it. */
  since: number
  /** How thick it is, from none to `most`. */
  thick: number
  /**
   * How many steps of work putting the fire out has had, or clearing the flue once it is.
   * It is missing as soon as that is clear.
   */
  work?: number
}>

/** What goes wrong on a later day: see troubles.ts. */
export type Troubles = Readonly<{
  /** The state of its own random number generator. */
  random: number
  /** The last day for which it was drawn, counted as a guest's days are, or -1. */
  day: number
  /**
   * What that day brings, each by its id in laterEvents.ts, and when it begins, in minutes
   * since the game's first midnight. It stays here after that, until the next day.
   */
  due: readonly Readonly<{ id: string; at: number }>[]
  /** The ids of all that came since each could last come again, the last one last. */
  seen: readonly string[]
  /**
   * Once guests envy each other their coffee, and until the next day: by the rooms that had
   * a part in it, the one whose coffee was envied there, or null where it began. It is
   * missing otherwise. See envy.ts.
   */
  envy?: Readonly<Record<string, string | null>>
  /**
   * Guests with a story of their own who are the next to come in on that day, in this order.
   * It is missing if there is none, and once they have.
   */
  named?: readonly NamedId[]
  /**
   * Since when somebody may get the hiccups. It is missing before that, once somebody has
   * them, and once it is too late for it: see hiccups.ts.
   */
  hiccupsAt?: number
  /**
   * The next guest who is to check out won't: see wontLeave.ts. It is missing otherwise,
   * and once one of them has begun to.
   */
  wontLeave?: true
  /**
   * When a taxi has come for a guest who is yet to vanish: see vanished.ts. It is missing
   * otherwise, and once one has, or nobody could for too long.
   */
  taxiAt?: number
  /** The day from which on toilets are blocked again, after a real plumber: see plumber.ts. */
  soundUntil?: number
  /**
   * The guest rooms whose toilets a fake has left blocked, with how many steps of work each
   * has had, until somebody in the room wants it to work. It is missing if there is none.
   */
  clogged?: Readonly<Record<string, number>>
  /**
   * The room that somebody has reserved for that day: see reservation.ts. It is `sold`
   * once a player has let somebody else have it who pays more. It is missing if there is
   * none, and once whoever has reserved it has got a room, or gone.
   */
  reservation?: Readonly<{ room: string; sold?: true }>
  /**
   * Since when two are to come who have booked the same room: see doubleBooked.ts. They
   * do as soon as one is free. It is missing if none do, and once they have.
   */
  bookedAt?: number
  /**
   * The next guest to check out on that day hangs their key on a wrong hook: see
   * wrongHook.ts. It is missing if nobody does, and once somebody has.
   */
  hurry?: true
  /**
   * Since when a guest is to get locked in: see lockedIn.ts. One is as soon as it can happen
   * to anybody. It is missing if none is to, and once one has been.
   */
  stuckAt?: number
}>

/** The valuer whom the bank sends, on the day on which he comes: see valuer.ts. */
export type Valuer = Readonly<{
  day: number
  /** He has been, and is gone for good. It is missing until then. */
  left?: true
  /** Where he is, and what he does. It is missing while he isn't there. */
  here?: Readonly<{
    place: Place
    /** The door he is going through, as for a guest. */
    through?: Guest["through"]
    /** The next of the good things' places that he goes to, counted from 0. */
    stop: number
    /** The step in which he has said what he is there for. It is missing until then. */
    began?: number
    /** For how many steps he has looked at the place he is at. */
    looks?: number
    /** Who shows him round, and for how many steps they still do. */
    shown?: Readonly<{ by: string; left: number }>
    /** He has been, and looks at the next place by himself first. */
    toured?: true
    /** He is on his way out. */
    leaves?: true
    /** What he last said, since the step it begins. */
    says?: Guest["says"]
  }>
}>

/** What the health inspector writes down: something of these. */
export type Finding = keyof Config["inspector"]["fines"]

/** How players hold the inspector up: see stalling.ts. */
export type Stall = keyof Config["inspector"]["stalls"]

/** The health inspector, while they are there: see inspector.ts. */
export type Inspector = Readonly<{
  place: Place
  /** The door they are going through, as for a guest. */
  through?: Guest["through"]
  /** The rooms they have looked at, in that order. */
  seen: readonly string[]
  /** It is the director of the bank, who costs no fine and is seen as himself: see stories/bank.ts. */
  isFromBank?: true
  /** For how many steps they have looked around where they have stopped. It is missing while they walk. */
  looks?: number
  /** What they have written down, each once: see `notedId` in inspector.ts. */
  noted: readonly string[]
  /** For how many steps they still write. It is missing while they don't. */
  writes?: number
  /** What holds them up, and for how many steps still. It is missing if nothing does. */
  stalled?: Readonly<{ by: Stall; left: number }>
  /** How often each has. It is missing until one has. */
  stalls?: Readonly<Partial<Record<Stall, number>>>
  /** What they last said, since the step it begins. */
  says?: Guest["says"]
}>

/** Lyle, whom the inn can hire by the day for cobwebs and floorboards: see handyman.ts. */
export type Handyman = Readonly<{
  /** The days as of which he is hired and let go by turns, as for `extras`. */
  hired: readonly number[]
  /** The state of his own random number generator. */
  random: number
  /** The last day for which it was drawn when he comes: at first that on which he was hired. */
  day: number
  /** The days for which he is hired and not paid: see stories/card.ts. It is missing if there are none. */
  unpaid?: readonly number[]
  /** The day as of which he gets more, if he does: see stories/offer.ts. */
  raised?: number
  /** That he is late on that day, or doesn't come. It is missing if he is in time. */
  turnsUp?: "late" | "never"
  /** When he comes and goes on that day. It is missing if he doesn't, and once he has gone. */
  shift?: Shift
  /** Where he is, and what he does. It is missing while he isn't there. */
  here?: Readonly<{
    place: Place
    /** The door he is going through, as for a guest. */
    through?: Guest["through"]
    /** The cobweb or board he goes to or is at, and for how many steps he has been at it. */
    busy?: Readonly<{ id: string; steps: number }>
    /** Until when he keeps Sally company, or last did, in minutes: see stories/bothEnds.ts. */
    pause?: number
    /** What he last said to Sally, or is about to answer her: see feud.ts. */
    says?: Guest["says"]
  }>
}>

/** Someone whom the inn can hire by the day to clean a wing: see cleaners.ts. */
export type Cleaner = Readonly<{
  /** The days as of which they are hired and let go by turns, as for `extras`. */
  hired: readonly number[]
  /** Where they are, and what they do. It is missing while they aren't there. */
  here?: Readonly<{
    place: Place
    /** The door they are going through, as for a guest. */
    through?: Guest["through"]
    /** The guest room they make up, until it is done. */
    room?: string
    /** What they are at there, and for how many steps they have been. */
    busy?: Readonly<{ id: string; steps: number }>
    /** What they last said, since the step it begins. */
    says?: Guest["says"]
  }>
}>

/** The chef, whom the inn can hire by the day once it has a kitchen: see hiring.ts. */
export type Chef = Readonly<{
  /** The days as of which he is hired and let go by turns, as for `extras`. */
  hired: readonly number[]
  /** The last day on which he has gone home. It is missing until he has. */
  wentOn?: number
  /** Where he is, and what he does. It is missing while he isn't there. */
  here?: Readonly<{
    place: Place
    /** The door he is going through, as for a guest. */
    through?: Guest["through"]
    /** What he is at there, and for how many steps he has been. */
    busy?: Readonly<{ id: string; steps: number }>
    /** He is on his stool, or on the last bit of the way onto it or off it. */
    sits?: true
    /** The step of the first state in which each was being made that he has begun last. */
    cooks?: Portions
    /** For how many steps he has sat there today. It is missing until he has. */
    coffee?: number
    /** What he last said, since the step it begins. */
    says?: Guest["says"]
  }>
}>

/** So many portions of what is made in the kitchen: missing for what it isn't about. */
export type Portions = Readonly<Partial<Record<Course, number>>>

/** The kitchen, once the inn has bought it: see kitchen.ts. */
export type Kitchen = Readonly<{
  /** The day as which it is open. */
  opensOn: number
  /**
   * The trays that somebody eats from, by their ids: in which room, and until when, in
   * minutes since the game's first midnight. It is missing while there are none.
   */
  eaten?: Readonly<Record<string, Readonly<{ room: string; until: number }>>>
  /** How many trays are in the sink, and how many steps of work the next has had. */
  sink?: number
  work?: number
  /** How many stand on the rack beside it, washed up. It is missing while there are none. */
  rack?: number
  /**
   * What was bought for the menu, and as of which day guests can have it: see menu.ts. It
   * is missing in kitchens that have only what is made from the first.
   */
  menu?: Readonly<Partial<Record<MenuId, number>>>
  /**
   * Which of its steps something is in that is made in several, counted from 0: see
   * recipes.ts. It is missing for what is in its first.
   */
  stage?: Readonly<Partial<Record<Course, number>>>
  /** How many trays something has been put on already that is enough for several. */
  served?: Readonly<Partial<Record<Course, number>>>
  /** How many steps of work a glass of juice has had. It is missing while there are none. */
  pressed?: number
  /**
   * What somebody has eaten in the night of what is for breakfast, and in the morning after
   * how much is left for that: see cheese.ts. They are missing if there is enough.
   */
  gone?: Portions
  left?: Portions
}> &
  /**
   * The step of the first state in which each was being made, or in the step of it that it
   * is in, until somebody has taken it off. They are missing while nothing is.
   */
  Readonly<Partial<Record<Course, number>>>

/** The bar, once the inn has bought it: see bar.ts. */
export type Bar = Readonly<{
  /** The day as which it is open. */
  opensOn: number
  /** When the next guest may come down, in minutes: see barVisits.ts. It is missing at first. */
  next?: number
  /** The glasses that aren't clean in the rack, by their ids: see barWork.ts. */
  glasses?: Readonly<Record<string, Glass>>
  /**
   * What somebody works on there, for how many steps by now. It is `over` if it is done, but
   * they still hold on.
   */
  pours?: Readonly<
    Partial<
      Record<
        Drink | "glasses",
        Readonly<{ by: string; steps: number; over?: true }>
      >
    >
  >
  /** Who comes there from the town. It is missing until the bar has been open: see townspeople.ts. */
  town?: Town
}>

/** The people of the town on one evening in the bar: see townspeople.ts. */
export type Town = Readonly<{
  /** Random numbers of their own, so that nothing else that is drawn changes with them. */
  random: number
  /** The day of that evening, and how many have come on it. */
  day: number
  came: number
  /** When the next may come, in minutes. */
  next: number
  /** How far word of the bar has got round, as an index of `come.byWord` in the config. */
  word: number
  /** How many of that evening went after a drink, or waited for one in vain. */
  pleased?: number
  vain?: number
  /** Which of those who come again and again have come that evening. */
  been?: readonly RegularId[]
  /** Those who are about, also in the street. */
  people: readonly Townsperson[]
}>

/** Somebody from the town, who is no guest, on their way to a drink, at it, or home. */
export type Townsperson = Readonly<{
  id: string
  look: number
  place: Place
  through?: Guest["through"]
  /** They come and look for a seat, sit there, get up, and go home. */
  does: "comes" | "sits" | "rises" | "leaves"
  /** The step since which they do that. */
  since: number
  /** The seat they sit in or go to. They find it as they come into the bar. */
  seat?: string
  bar: NonNullable<Guest["bar"]>
  /** What they say, and since which step. */
  says?: Readonly<{ line: LineId; since: number }>
  /** They have had too much, and sing on their way home. */
  tipsy?: Tipsy
  /** They only get their bag, and come back in as a guest who hopes for a room. */
  wantsRoom?: true
  /** They come again and again: see townRegulars.ts. */
  regular?: RegularId
  /** The id of who they came with, if they are the second of two. */
  with?: string
}>

/** What is served there. */
export type Drink = "whiskey" | "beer" | "cocktail"

/** A glass of the bar that is in use, and where. */
export type Glass = Readonly<{
  /** What is in it. It is missing if that is drunk up. */
  drink?: Drink
  /** Of that there is only half a glass. */
  half?: true
  at:
    | Readonly<{ kind: "carried"; by: string }>
    | Readonly<{ kind: "seat"; seat: string }>
    | Readonly<{ kind: "sink" }>
}>

/** The guest who is locked in their bathroom: see lockedIn.ts. */
export type LockedIn = Readonly<{
  /** Who it is, and the door that won't open, by their ids. */
  guest: string
  door: string
  /** The step of the first state in which they are. */
  since: number
  /** What is on the lock, and on the old key that fits: see oldKeys.ts. */
  mark: Mark
  /**
   * The step of the first state in which another was stuck in it, the last time. It is
   * missing until one has been.
   */
  jams?: number
}>

/** Two guests who aren't speaking to each other: see notSpeaking.ts. */
export type Feud = Readonly<{
  /** Their ids. The first has the first message. */
  pair: readonly [string, string]
  /** When they have had enough at the latest, in minutes since the game's first midnight. */
  until: number
  /** How many more messages were passed on word for word than not. */
  warmth: number
  /** How many have been passed on, either way: see MESSAGES in messages.ts. */
  message: number
  /** A player has heard the next one, and any can pass it on. It is missing until then. */
  carried?: true
}>

/** Somebody from the bus, who is no guest: see bus.ts. */
export type Rider = Readonly<{
  id: string
  /** What they look like, as for a guest. */
  look: number
  place: Place
  through?: Guest["through"]
  /**
   * They wait in line, go to a bathroom or are inside it, have strayed into a guest's
   * room, or go back to the bus.
   */
  does: "waits" | "goes" | "inside" | "strays" | "leaves"
  /** Since which step. Who still gets off begins with it later. */
  since: number
  /** The guest room whose bathroom it is, or that they stray into. */
  room?: string
  says?: Guest["says"]
}>

/** The bus that stops in front of the inn, and whoever of it is about. */
export type Bus = Readonly<{
  random: number
  /** When it came, in minutes since the game's first midnight. */
  came: number
  riders: readonly Rider[]
  /** The guest rooms whose toilet they have blocked, each with the work it has had. */
  blocked: Readonly<Record<string, number>>
}>

/** What wakes who naps in the lobby. */
export type Noise = "run" | "door" | "phone" | "bell" | "shout" | "tread"

/** The people who nap in the lobby: see naps.ts. */
export type Nap = Readonly<{
  /** The state of its own random number generator. */
  random: number
  /** The step in which they began to come in. */
  since: number
  /** Who of them is awake, by their number, since which step, and what woke them. */
  awake: readonly Readonly<{ who: number; since: number; by: Noise }>[]
  /** The step in which they began to leave. It is missing until then. */
  leaves?: number
}>

/** Somebody who has come in to surprise a guest: see surpriseParty.ts. */
export type Friend = Readonly<{
  id: string
  /** What they look like, as for a guest. */
  look: number
  place: Place
  through?: Guest["through"]
  /** The seat they are to hide beside, by its id. It is missing until they were told to. */
  spot?: string
  /** Since which step they are down there. It is missing while they aren't. */
  hid?: number
  /** They were, and have got up again. It is missing otherwise. */
  up?: true
  says?: Guest["says"]
}>

/** A surprise for a guest in the lobby: see surpriseParty.ts. All times are steps. */
export type Party = Readonly<{
  /** Whom it is for. */
  guest: string
  /** When the friends came, and when they began to tell of it, once they have. */
  since: number
  told?: number
  friends: readonly Friend[]
  /** The guest has set off. It is missing until then. */
  comes?: true
  /** When somebody last stalled the guest, and how often they have been until then. */
  held?: Readonly<{ since: number; times: number }>
  /** When it was over, and how it went, or that the guest never came. */
  ends?: Readonly<{ at: number; went: "well" | "badly" | "off" }>
}>

/** The wedding in the lobby, from when somebody comes in to ask for it: see wedding.ts. */
export type Wedding = Readonly<{
  /** The step of the first state in which they are there to ask. */
  booked: number
  /** When it is to begin, in minutes since the game's first midnight. */
  hour: number
  /** Who the two are, if they are known in the inn: see stories/ostranders.ts. */
  of?: "ostranders"
  /** For each of its guests, the seat they were shown to and since which step, or null. */
  seats: readonly (Readonly<{ seat: string; since: number }> | null)[]
  /** The player who has the ring that was lost. It is missing while nobody does. */
  ringBy?: string
  /**
   * How it ended, and since which step: they go then. It is missing until it has. They have
   * their money back if the lobby wasn't ready, or if nobody brought the ring.
   */
  over?: Readonly<{ how: "wed" | "notReady" | "ruined"; since: number }>
}>

/** What came of an inspection. */
export type Inspection = Readonly<{
  /** The day it was on, and the step of the first state with it. */
  day: number
  at: number
  /** How many of each thing were found, for those that were. */
  found: Readonly<Partial<Record<Finding, number>>>
  /** What it costs. The inn has passed if that is 0. */
  fine: number
}>

/**
 * One of the alarm clocks of Kevin Strand: when it goes off, in minutes since the game's
 * first midnight. `rings` is the step of the first state in which it did, while it does,
 * and it is `off` from then on.
 */
export type AlarmClock = Readonly<{ at: number; rings?: number; off?: true }>

/** All of them, once he has set them: see alarms.ts. */
export type Clocks = Readonly<{
  /** His id, and the room that he has. */
  by: string
  room: string
  /** The day on which he set them, counted as a guest's days are. */
  day: number
  /** Each has its place by its number: see `clockSpots` in alarmClocks.ts. */
  all: readonly AlarmClock[]
  /** He has gone, and only the last is still there. It is missing until then. */
  hasLeft?: true
}>

/**
 * The bell of the desk while it is stuck: since which step's state, and how many steps it
 * has been held still, which is missing at none. See stuckBell.ts.
 */
export type StuckBell = Readonly<{ since: number; work?: number }>

/** A toilet of a guest room that erupts: since which step, and how many it has been plunged. */
export type Eruption = Readonly<{ since: number; work: number }>

/** The toilets that erupt on a later day: see geyser.ts. */
export type Geyser = Readonly<{
  /** The step in which the first did. */
  since: number
  /** The step in which the last did, or was kept from it. */
  spreadsFrom: number
  /** Those that have, by their guest rooms. One that is clear doesn't again. */
  toilets: Readonly<Record<string, Eruption | "clear">>
  /**
   * The one that gurgles: the step in which it erupts, and how many steps of work it has
   * had against that. It is missing while none does.
   */
  next?: Readonly<{ room: string; at: number; work: number }>
}>

/** A guest's ring that is down the drain of their basin: see ring.ts. */
export type Ring = Readonly<{
  /** The guest whose it is, and the step of the first state in which it is there. */
  by: string
  since: number
  /** How many steps of work the drain has had. */
  work: number
  /** The step of the first state in which it is up, to be caught. It is missing if it isn't. */
  up?: number
}>

/** The foam out of the washer: see foam.ts and foamSpreads.ts. */
export type Foam = Readonly<{
  /** The step in which the washer began to foam. */
  since: number
  /** The step in which it was stopped. It is missing until then. */
  stopped?: number
  /** How many steps of work stopping it has had. It is missing at none. */
  work?: number
  /** The patches there are, and how many steps of work each has had. */
  spots: Readonly<Record<string, number>>
}>

/** The washer, while it isn't in its place: see walkingWasher.ts. */
export type Walker = Readonly<{
  /** The middle of it. */
  place: Place
  /** The state of its own random number generator. */
  random: number
  /** The step in which it began to shake. */
  began: number
  /**
   * It shakes in its place, walks along the hallway, and bangs at a door. It shies away
   * from a player beside it, until it is held, and slips away from that. With its plug
   * out it is off.
   */
  does: "shakes" | "walks" | "bangs" | "shies" | "held" | "slips" | "off"
  /** The step of the first state in which it does. */
  since: number
  /** The corners of its way, the next one first. It is missing while it has none. */
  way?: readonly Place[]
  /** The guest room whose door it goes to, bangs at, or was at last. */
  door?: string
  /** The step in which it slips away from the one player who holds it. */
  until?: number
  /** How many steps of work its plug or its cord has had. It is missing if there were none. */
  work?: number
  /** The id of the player who has it by the cord. It is missing if nobody has. */
  by?: string
}>

/** A séance that guests hold in the lobby: see seance.ts. */
export type Seance = Readonly<{
  /** The state of its own random number generator. */
  random: number
  /** The step of the first state with it. */
  since: number
  /** Until when it lasts, in minutes since the game's first midnight. */
  until: number
  /** Who sits in the circle, or is on the way there, and in which seat. */
  circle: readonly Readonly<{ guest: string; seat: string }>[]
  /** The step from which on the fuses may work loose. */
  next: number
  /** Since which step they are, and how much work they have had. It is missing if they aren't. */
  loose?: Readonly<{ since: number; work: number }>
  /** Where the teeth chatter that make the noises, and the player who has them in hand. */
  teeth: Readonly<{ at: Place; by?: string }>
  /** Within a step only: the guest to whom they have just been shown, which ends it. */
  shownTo?: string
}>

/** A storm that lasts all day, in which nobody goes out: see stormIn.ts. */
export type StormIn = Readonly<{
  /** The state of its own random number generator. */
  random: number
  /** From when until when it storms, in minutes since the game's first midnight. */
  from: number
  until: number
  /** When each of those does who are still to come in for shelter, in the same, in order. */
  due: readonly number[]
}>

/** A guest's bed that has broken, and what becomes of it: see brokenBed.ts. */
export type BrokenBed = Readonly<{
  /** Whose bed it is, by their id, and in which room. */
  guest: string
  room: string
  /** The step of the first state with it. */
  since: number
  /** Where the middle of the spare bed is, */
  spare: Place
  /** and the ids of the players who have hold of it: two at most. */
  heldBy: readonly string[]
  /** Its guest has had enough, and has the manager's bed. It is missing until then. */
  takes?: true
  /** It is morning, and they go home from there. */
  goesHome?: true
}>

/** The shoe that somebody who left has forgotten, and whose it is: see shoe.ts. */
export type Shoe = Readonly<{
  /** Its id, among what lay on a floor at first: see `litter`. */
  id: string
  /** What whose it is looks like, as a guest's `look`. */
  look: number
  /**
   * When they ring next, in minutes since the game's first midnight, and how often
   * nobody heard them out. Both are missing once somebody has, and the second before that.
   */
  ringsAt?: number
  missed?: number
  /** The step in which somebody was told. It is missing until then. */
  told?: number
  /** They have been asked to wait longer for it. It is missing if they haven't. */
  asked?: true
  /** Since when they are on their way home, with it or without. It is missing until then. */
  left?: number
  /** What they last said out front, or are about to, since the step it begins. */
  says?: Guest["says"]
}>

/** The box that somebody has left on the desk, and whose mother is in it: see mothersBox.ts. */
export type MothersBox = Readonly<{
  /**
   * Until when a guest who checks out may leave it, in minutes since the game's first
   * midnight. It is there only until then, and nothing else is.
   */
  waits?: number
  /** What who left it looks like, as a guest's `look`. */
  look?: number
  /**
   * When they ring next, in minutes since the game's first midnight, and how often nobody
   * heard them out. Both are missing once somebody has, or they have given up.
   */
  ringsAt?: number
  missed?: number
  /** The step in which that was. It is missing until then. */
  told?: number
  /** For how many steps she has lain on a floor since, or been out in the street. */
  cold?: number
  /** They have been asked to wait longer for her. It is missing if they haven't. */
  asked?: true
  /** Since when they are on their way home with her. It is missing until then. */
  left?: number
  /** What they last said in the lobby, or are about to, since the step it begins. */
  says?: Guest["says"]
}>

/** Somebody who looks for his wife at night: see bob.ts. */
export type Bob = Readonly<{
  look: number
  /** The guest who is his wife. */
  wife: string
  place: Place
  /** The door that he walks through, as guests do. */
  through?: Guest["through"]
  does: "waits" | "goes" | "knocks" | "follows" | "lies" | "goesIn" | "leaves"
  /** The step since which he does. */
  since: number
  /** The room that he is off to, knocks at or goes into. */
  to?: string
  /** Those at which he has knocked. */
  tried: readonly string[]
  /** The player who has him along. */
  by?: string
  /** When she rings the desk, as in `OtherLobby`. */
  ringsAt?: number
  missed?: number
  says?: Guest["says"]
}>

/** Another inn, whose lobby somebody is in who thinks that they are here: see otherLobby.ts. */
export type OtherInn = "mill" | "lighthouse" | "stag"

/** Somebody who waits in the lobby for somebody in that of another inn: see otherLobby.ts. */
export type OtherLobby = Readonly<{
  /** Where who rings is. */
  inn: OtherInn
  /** What the one who waits looks like, and the one who rings. */
  looks: readonly number[]
  /** From which step on the first comes in to wait. */
  since: number
  /**
   * When the other rings next, in minutes since the game's first midnight, and how often
   * nobody gave them an answer since. Both are missing once they have one, or have given up.
   */
  ringsAt?: number
  missed?: number
  /** How often they were told of a wrong inn. It is missing if they weren't. */
  lost?: number
  /** Who waits has been told that the other will be found, and waits longer. */
  asked?: true
  /** The step in which the other knew where they were. It is missing until then. */
  found?: number
  /** That in which both were in the lobby, */
  met?: number
  /** or in which the first had had enough. */
  left?: number
  /** What who waits last said, or is about to, since the step it begins. */
  says?: Guest["says"]
}>

/** What somebody paid for something other than their stay, and in which step. */
export type Tip = Readonly<{ amount: number; paidAt: number }>

/** The guest who gives her belongings away in an evening: see priscilla.ts. */
export type Priscilla = Readonly<{
  /** The id of whoever she is. */
  guest: string
  /** When she began, in minutes since the game's first midnight. */
  since: number
  /** How many she has laid out so far. It is missing once she is done with that. */
  lays?: number
  /** The ids of those who have gone to help themselves, in that order. */
  took: readonly string[]
  /** It is the morning after, and she wants all of it back. It is missing until then. */
  wants?: true
  /** She has said so. It is missing until she has. */
  asked?: true
}>

/** Who is still to come in from the street, to ask for a room: see arrivals.ts. */
export type Arrivals = Readonly<{
  /** The last day for which it was drawn who comes, counted as a guest's days are. */
  day: number
  /** How many have, on all days until now. */
  came: number
  /** When each of the others does, in minutes since the game's first midnight, in order. */
  due: readonly number[]
  /** The next of them is a secret reviewer: see reviewer.ts. It is missing otherwise. */
  reviewer?: true
  /** Who has come that comes only once in a game: see named.ts. It is missing until somebody has. */
  met?: readonly NamedId[]
}>

/**
 * Everything that changes during a game. It is plain JSON data, so it can be
 * sent, saved and compared, and read-only: `tick` makes the next one.
 */
export type GameState = Readonly<{
  /** How many steps have run. States are ordered by it, so it never stops. */
  step: number
  /**
   * The step at which play began, or null during the opening scene: see
   * scene.ts. The inn's clock and its storm go by the steps since then, which
   * `playStepAt` counts.
   */
  playFrom: number | null
  /** The random number generator: see random.ts. */
  random: number
  players: readonly Player[]
  /** Every fixture of every room, by its id. */
  fixtures: Readonly<Record<string, FixtureState>>
  /**
   * The mouse of every guest room that gets one, by the room's name, and of any other
   * to which one came for the rubbish.
   */
  mice: Readonly<Record<string, MouseState>>
  goose: GooseState
  /**
   * Whom the goose bit last, on any day. They may have left since. It is null until it
   * has bitten somebody.
   */
  grudge: Person | null
  /** The goose that is back on a later day, or null while it is out of the way. */
  gooseReturns: GooseReturns | null
  /** It is missing while there is neither a hen nor an egg of hers on a floor. */
  hen?: Hen
  /** The bees that are about. It is missing while there are none: see bees.ts. */
  bees?: Bees
  /** The raccoon that is about. It is missing if none is. */
  raccoon?: Raccoon
  /**
   * The mouse of Percy Vale while he is out: see trevor.ts. It is missing until he is,
   * once in a game, and then says whether he is with Percy again or gone for good.
   */
  trevor?: Mouse | "home" | "gone"
  /** It is missing while there is none: see choir.ts. */
  choir?: Choir
  /** It is null while there is none. */
  bat: Bat | null
  /** It is missing while no guest has one with them. */
  dog?: Dog
  /** It is missing while there is none about: see skunk.ts. */
  skunk?: Skunk
  /**
   * The room that it has sprayed in last, and for how many steps that still reeks. It is
   * missing while none does: see stench.ts.
   */
  fumes?: Fumes
  /** It is missing while there is none. */
  snowFight?: SnowFight
  /** It is missing while there is none: see toddler.ts. */
  toddler?: Toddler
  /**
   * Until when one is to run off as soon as a guest is up in their room, in minutes since
   * the game's first midnight. It is missing but on such an evening on which nobody was.
   */
  toddlerWaits?: number
  /** Where each thing is that lay on a floor at first, by its id. */
  litter: Readonly<Record<string, Whereabouts>>
  /**
   * How many things are in the bin of each room that has one, by the room's
   * name: from none to as many as `binHoldsOf` says.
   */
  bins: Readonly<Record<string, number>>
  /**
   * How many bags are in the big can of each room that has one, by the room's name:
   * from none, as at first, to `canHolds`.
   */
  cans: Readonly<Record<string, number>>
  /**
   * How many bags are in the big bin of each room that has one, by the room's name: from
   * none, as on the first days, to `binHolds` of the garbage. See garbage.ts.
   */
  dumpsters: Readonly<Record<string, number>>
  /**
   * Every bag taken out of a bin, and every big one out of a can, by its id: see
   * `bagIdOf` and `bigBagIdOf` in litter.ts. There are none at first. The good things of
   * the inn are among them, on the day on which they are set out: see goods.ts.
   */
  bags: Readonly<Record<string, Bag>>
  /**
   * Every towel that is out of the supply closet, by its id: see towels.ts. There
   * are none at first.
   */
  towels: Readonly<Record<string, Towels>>
  /**
   * Every cup of coffee that a player has poured for a guest, and every empty one that
   * a guest has left in the lobby, by its id: see cups.ts.
   * There are none at first.
   */
  cups: Readonly<Record<string, Loose>>
  /** Every tray that is off its shelf in the kitchen, by its id: see cooking.ts. */
  trays: Readonly<Record<string, Tray>>
  /**
   * What a guest has given away of her belongings, by its id: see keepsakes.ts. Another
   * guest can have it in hand too, by their id. There are none on most days.
   */
  keepsakes: Readonly<Record<string, Loose>>
  /**
   * All linen in hand or on a floor, by its id: see `linenIdsOf` in linen.ts. There
   * is none at first.
   */
  linen: Readonly<Record<string, Linen>>
  /**
   * The luggage of every guest who is there and has any, by its id, which says whose it
   * is: see luggage.ts. It is on a floor, on the cart, or in the hands of a player or of
   * its guest.
   */
  luggage: Readonly<Record<string, Luggage>>
  /** It is null in an inn that has none. */
  cart: Cart | null
  /**
   * The number of every guest room that is off its door, by its id, in hand or on a floor:
   * see numbers.ts. There are none at first.
   */
  numbers: Readonly<Record<string, Loose>>
  /**
   * The guest rooms whose doors have the number of another room on them, each with that
   * other room. There are none at first.
   */
  wrongNumbers: Readonly<Record<string, string>>
  laundry: Laundry
  fire: Fire
  /** It is null until it goes out for the first time: see power.ts. */
  power: Power | null
  /** It is null while the chimney draws, and there is none left: see smoke.ts. */
  smoke: Smoke | null
  /** The wind of the first day. It is null until it rises: see wind.ts. */
  wind: Wind | null
  /**
   * How far whoever has reserved a room has been served in the ending of the first day:
   * see visit.ts. It is null until somebody has answered them.
   */
  visit: Visit | null
  /**
   * The step in which all goes wrong at once on the first day. It is missing until then:
   * see pileUp.ts.
   */
  pileUp?: number
  /** It is missing while no toilet erupts. */
  geyser?: Geyser
  /**
   * The cobwebs that don't simply hang there, by their ids: see cobwebs.ts. There are none
   * at first.
   */
  webs: Readonly<Record<string, WebState>>
  /** The broken floorboards that aren't simply broken any more, by their ids. */
  boards: Readonly<Record<string, BoardState>>
  /** The junk in the cellar that isn't as it was any more, by its ids: see junk.ts. */
  junk: Readonly<Record<string, JunkState>>
  /** The only record of who holds a key: it isn't on the player too. */
  keys: Keys
  /**
   * The key of a room that hangs on the hook of another, or that a player has taken from
   * there: see wrongHook.ts. It is null while each is where it belongs.
   */
  wrongHook: WrongHook | null
  /** Whether each door is open, by its id. One door is listed in both rooms. */
  doors: Readonly<Record<string, boolean>>
  /** In every room, oldest first. */
  mud: readonly Mud[]
  guests: readonly Guest[]
  /** The health inspector, while they are about. */
  inspector: Inspector | null
  /** Oldest first. */
  inspections: readonly Inspection[]
  arrivals: Arrivals
  troubles: Troubles
  /** It is null unless Kevin Strand is there, or was until lately. */
  clocks: Clocks | null
  /** It is null at most times. */
  bell: StuckBell | null
  /** It is missing on all days but his. */
  valuer?: Valuer
  /**
   * The ids of the good things on his list, by the day he came, counted as `dayOf` does.
   * It stays, as the mortgage goes by it, and is missing until there is any.
   */
  valued?: Readonly<Record<string, readonly string[]>>
  /** It is null while nobody is. */
  lockedIn: LockedIn | null
  /** The old keys that lie about meanwhile, by their ids. There are none at other times. */
  oldKeys: Readonly<Record<string, Loose>>
  /**
   * Until when two of the guests may still go out together, in minutes since the game's
   * first midnight. It is missing but for a while on some evenings: see twoSingers.ts.
   */
  singersGo?: number
  /**
   * Until when a bat may still come, in minutes since the game's first midnight, as soon as
   * somebody is in their room. It is missing but for a while on some evenings: see bat.ts.
   */
  batComesBy?: number
  /**
   * The day on which the next new guest is to bring a dog, counted as a guest's days are.
   * It is missing on others, and once he is there: see dog.ts.
   */
  dogComesOn?: number
  /** It is null unless two guests aren't speaking to each other. */
  feud: Feud | null
  /**
   * Until when two guests may still fall out, in minutes since the game's first midnight, as
   * soon as two can. It is null unless they are to, and once they have.
   */
  feudWaits: number | null
  /** The bus that has stopped, or null while there is none. */
  bus: Bus | null
  /** It is null while nobody naps in the lobby. */
  nap: Nap | null
  /** It is null but while there is one. */
  party: Party | null
  /**
   * Until when friends may still come in to surprise a guest, as soon as one can be, in
   * minutes since the game's first midnight. It is null unless they are to.
   */
  partyWaits: number | null
  /** It is null until somebody asks for one, and once all of them are gone again. */
  wedding: Wedding | null
  /** It is null while none is down a drain, and none is to go down one as soon as it can. */
  ring: Ring | "toLose" | null
  /** There is none at most times. */
  foam: Foam | null
  /** The washer while it is about. It is missing while it stands in its place. */
  walker?: Walker
  /**
   * Where the roof leaks, by the ids of `leakSpots`, and for how many steps each has dripped
   * past any bucket since that last came to something: see leaks.ts. Below 0 it is still
   * so many steps until it begins. There are none on most days.
   */
  leaks: Readonly<Record<string, number>>
  /** Every bucket, by its id. There are only any on a day on which the roof leaks. */
  buckets: Readonly<Record<string, Bucket>>
  /** It is null on all days on which it doesn't storm so, and once it is over. */
  stormIn: StormIn | null
  /** It is missing while there is none. */
  seance?: Seance
  /** Until when guests try to begin one, as there were too few of them. Missing if none do. */
  seanceBy?: number
  /** When the power that failed in one is back by itself. It is missing if it didn't. */
  lightsBackAt?: number
  /** It is null while no bed is broken. */
  brokenBed: BrokenBed | null
  /**
   * Until when one is to break as soon as somebody is in it, in minutes since the game's
   * first midnight. It is missing but on such a night on which nobody was in bed in time.
   */
  bedWaits?: number
  /**
   * When somebody last had to be seen to in the night, in minutes since the game's first
   * midnight. It is missing unless that was not long ago: see bedtime.ts.
   */
  roused?: number
  /**
   * Until when one of the guests is to be a thief as soon as one can be, in minutes since
   * the game's first midnight. It is missing but on such a day: see thief.ts.
   */
  thiefWaits?: number
  /** It is null while nobody misses any. */
  shoe: Shoe | null
  /** It is missing but on a day on which somebody leaves it: see mothersBox.ts. */
  mother?: MothersBox
  /** It is missing but on a day on which two wait for each other: see otherLobby.ts. */
  otherLobby?: OtherLobby
  /** It is missing but on an evening on which somebody looks for his wife: see bob.ts. */
  strayBob?: Bob
  /** When one can read what he wrote about the inn, in minutes since the game's first midnight. */
  bobWrites?: number
  /** It is missing but for an evening and the morning after it, now and then. */
  priscilla?: Priscilla
  /**
   * Until when a guest is to give theirs away as soon as one is up for it, in minutes since
   * the game's first midnight. It is missing but on such an evening: see priscilla.ts.
   */
  priscillaWaits?: number
  /**
   * The wings that the inn has bought, by their names, with the day as which each opens, and
   * whether it has. It is missing until there is one: see wings.ts.
   */
  wings?: Readonly<Record<string, Readonly<{ opensOn: number; isOpen?: true }>>>
  /**
   * Players have switched off the sign out front that says there are rooms. It is missing
   * while it is on, as at first: see vacancy.ts.
   */
  noVacancy?: true
  /** The guest rooms that are boarded up, by their names: see openRooms.ts. */
  closedRooms: readonly string[]
  /**
   * The step of the first state in which the storm had got into each guest room, by the
   * room's name. It gets into each once, and there are none at first: see stormDamage.ts.
   */
  stormHit: Readonly<Record<string, number>>
  /**
   * The day as which each guest room is open again whose repair has been paid, by the
   * room's name. It stays here, as each is repaired once: see repairs.ts.
   */
  reopensOn: Readonly<Record<string, number>>
  /** What the inn has bought for all players, in that order: see shop.ts. */
  innOwns: readonly (InnItemId | BedId)[]
  /**
   * The parrot in the lobby: the last complaint that it has heard, until it has repeated that,
   * and what it says since when. It is missing until it has heard any: see parrot.ts.
   */
  parrot?: Readonly<{
    heard?: LineId
    says?: Omit<NonNullable<Guest["says"]>, "room">
  }>
  /**
   * The cat: the bed that it sleeps on, by its id, if it does, and until when by the clock,
   * or until when it does something else. It is missing until the inn has one: see cat.ts.
   */
  cat?: Readonly<{
    /** The state of its own random number generator. */
    random: number
    on?: string
    until: number
  }>
  /**
   * Since which step nobody has been by each door that is open, by its id. It is missing
   * until doors shut themselves: see doorClosers.ts.
   */
  ajar?: Readonly<Record<string, number>>
  /** It is null until the inn has bought it. */
  kitchen: Kitchen | null
  /** It is missing until the inn has bought it. */
  bar?: Bar
  /** A fight in place of everything else, or nothing: see yard/. It is never saved. */
  yard?: Yard
  /** The town around the inn, where that is tried out: see town/. It is never saved either. */
  town?: TownAround
  /**
   * The days as of which Sally has each thing that she is paid more for: from the first of
   * them on she does, from the second not any more, and so on by turns. That of gum is
   * missing until it has been agreed on. See extras.ts.
   */
  extras: Readonly<Record<Exclude<ExtraId, "gum">, readonly number[]>> &
    Readonly<{ gum?: readonly number[] }>
  phone: Phone
  bookings: Bookings
  maid: Maid
  /** It is missing until he is hired for the first time: see hiring.ts. */
  handyman?: Handyman
  /** Those who clean a wing, by their ids. Whoever was never hired is missing. */
  cleaners?: Readonly<Partial<Record<CleanerId, Cleaner>>>
  /** It is missing until he is hired for the first time. */
  chef?: Chef
  /** Those of today, and until all are up also those of the day before. Oldest first. */
  payments: readonly Payment[]
  /** What guests paid before those, in all, and what was cheated: see `sumUpTakings` in money.ts. */
  takenBefore: number
  /** Oldest first. It is missing until there is one. */
  rewards?: readonly Tip[]
  /**
   * What machines have earned besides, such as one for snacks, and tips, such as from a choir,
   * in all and on the last day on which there was any. It is missing until there was: see
   * snacks.ts and choir.ts.
   */
  earned?: Readonly<{ inAll: number; day: number; onDay: number }>
  /** What eggs have brought in, besides. It is missing until any have: see eggs.ts. */
  eggMoney?: number
  /**
   * How much of the wood and metal from the cellar has been spent, and what the shop has paid
   * for some of it, in all. It is missing until any has been: see junk.ts.
   */
  junkSpent?: Readonly<{ wood: number; metal: number; paid: number }>
  /** What was given for something else than a room, on all days. */
  tips: number
  /** What of all all money has been spent since the game began, and on what: see money.ts. */
  spent: Readonly<{
    mortgage: number
    shop: number
    wages: number
    fines?: number

    /** To buy anew what a thief has left with. It is missing until one has. */
    stolen?: number
  }>
  /** The last day on whose evening the bank was paid all that it was owed, or -1. */
  paidUp: number
  /** What has come of the stories of many days. It is missing until one begins. */
  stories?: Stories
}>
