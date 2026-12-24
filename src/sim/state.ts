import {
  CONFIG,
  type Config,
  type ItemId,
  type PersonalityId,
  type PurposeId,
  type TraitId,
} from "./config"
import type { KindWordId, LineId, SaidId } from "./dialogue"
import type { Outburst } from "./intruding"
import type { Craving, Meter } from "./meters"
import { arrivalsFor } from "./arrivals"
import { openingOf } from "./opening"
import { seedRandom } from "./random"
import type { Reason } from "./stays"
import { strewSome } from "./strewing"
import type { Place, Rect, World } from "./world"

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
  bitten?: Readonly<{ left: number; moveX: -1 | 0 | 1; moveY: -1 | 0 | 1 }>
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
  /** What they have bought, in that order: see shop.ts. It is missing until they have. */
  owns?: readonly ItemId[]
  /**
   * They have gone to bed, at the end of this day, counted as `dayOf` does: see
   * bedtime.ts. It is missing while they are up.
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
  /** For how many steps it still sits. It is 0 while it runs. */
  sits: number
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

/** The goose, once it has come: before that, and once it is gone for good, only so much. */
export type GooseState = "notYet" | Goose | "gone"

/** The mouse of a guest room: still to come, somewhere in the inn, or gone for good. */
export type MouseState = "notYet" | Mouse | "gone"

/**
 * A cobweb that is being swept, with how many steps of work it has had, or one that is
 * gone, with when it can be back, in minutes since the game's first midnight.
 */
export type WebState = Readonly<{ work: number }> | Readonly<{ backAt: number }>

/** A broken floorboard that is being repaired, with how many steps of work it has had. */
export type BoardState = Readonly<{ work: number }> | "mended"

/**
 * Since which step whoever has reserved a room has been told that somebody sees to it, or
 * has had the key, and whether they helped themselves to that.
 */
export type Visit =
  Readonly<{ told: number }> | Readonly<{ served: number; alone?: true }>

/** Who has the key of each guest room, by the room's name. */
export type Keys = Readonly<Record<string, KeyHolder>>

/**
 * Where something is that lay on a floor at first. It is on a floor, with its
 * top left corner here, and its size as the world has it. Or it is in the hands
 * of the player with this id. Or it is put away, where it belongs, or gone for
 * good: nobody can get at it then. Only the towels of a room can be `used`, on the rail
 * of its bathroom once its guest has left, and then `inWash`, until clean ones hang
 * there: see towels.ts.
 */
export type Whereabouts =
  | Readonly<{ kind: "floor"; x: number; y: number }>
  | Readonly<{ kind: "carried"; by: string }>
  | Readonly<{ kind: "putAway" }>
  | Readonly<{ kind: "used" }>
  | Readonly<{ kind: "inWash" }>

/**
 * Where something is that is only there for a while, a bag of rubbish taken out
 * of a bin, a towel from the closet or a cup of coffee: on a floor, with its top left corner here
 * and its size as the config has it, or in a player's hands.
 */
export type Loose = Exclude<
  Whereabouts,
  Readonly<{ kind: "putAway" | "used" | "inWash" }>
>

/** The sheets of one bed: see linen.ts and laundry.ts. */
export type Linen = Loose & Readonly<{ is: "used" | "wet" | "clean" }>
/** So many towels, carried as one: see towels.ts. */
export type Towels = Linen & Readonly<{ count: number }>

/**
 * What is in a machine, the sheets of one bed at most, and when it is done, in minutes
 * since the game's first midnight.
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

/** What is wrong with a room that isn't ready: its bed, its floor, or both. */
export type Wrong = "bed" | "floor" | "both"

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
 * box has had, or since which it is back.
 */
export type Power =
  Readonly<{ out: number; work: number }> | Readonly<{ back: number }>

/** What guests call about: a towel or a coffee to be brought, or a blocked toilet. */
export type Want = "towel" | "toilet" | "coffee"

/**
 * What a guest wants, and since when: the step they said so. `work` is how many
 * steps of work a toilet has had. It is missing if there were none.
 */
export type Wish = Readonly<{ what: Want; since: number; work?: number }>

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
export type Guest = Readonly<{
  id: string
  /**
   * What they look like, by the number of their look: see people.ts in src/render. 0 is
   * that of the walk-in of the opening.
   */
  look: number
  /** What they are like, such as how patient: see personalities.ts. */
  personality: PersonalityId
  /**
   * What they are secretly like about sleep: see meters.ts. Nothing that players
   * see or read may name it.
   */
  trait: TraitId
  /** What they are here for, which is as secret: see purposes.ts. */
  purpose: PurposeId
  /**
   * They are here for work, and do it from the lobby rather than go out. It is
   * missing for all others.
   */
  worksHere?: true
  /** How tired they are. It rises while they are awake, and falls while they sleep. */
  tired: Meter
  /**
   * How much they want a coffee: see coffee.ts. It rises until they have one. It is
   * missing for who drinks none.
   */
  craving?: Craving
  /**
   * How much they want to get out of their room: see restless.ts. It rises while they
   * are up in it, and falls while they aren't.
   */
  restless: Craving
  /**
   * Until when there is any in the cup in their hand, in minutes since the game's
   * first midnight. It is missing if they have none.
   */
  cup?: number
  /**
   * They came for a coffee, and there was none. It is missing until then, and stays.
   */
  noCoffee?: true
  /**
   * They have been to a party, and come back from it, sleep it off or have a
   * headache. It is missing otherwise, and again from the afternoon on.
   */
  hungover?: true
  /**
   * They are on their way home from it, drunk. It is missing otherwise, and again
   * once they are in their room.
   */
  tipsy?: Tipsy
  /**
   * They have gone to sleep, and aren't up for the day yet. Who is woken or called
   * up meanwhile lies down again, unless they are nearly rested. It is missing
   * while they are up.
   */
  abed?: true
  /**
   * They are up by this minute since the game's first midnight, however tired. It
   * is missing if nothing gets them up, and once it has.
   */
  alarm?: number
  /**
   * The day they came, counted from the day the game starts on, which is 0. So
   * -1 is the day before. Who gets their room on a later day than they came
   * counts as having come then.
   */
  cameOn: number
  /** The day they check out, counted the same. They pay for the nights between. */
  checksOut: number
  /** Where their feet are. */
  place: Place
  /**
   * What they are doing. They wait at the desk to be given a room, walk to it
   * and inspect it. They stay if it is ready for them, which they do until they
   * check out, awake or asleep: they go to bed at once. Otherwise they return to
   * the desk and complain there, until they are given another room or told that
   * theirs is ready, and walk again. They may go out for a while: down to the
   * street, away, and back to their room to stay on: see outings.ts. Or down to a
   * seat in the lobby, to sit there, and up again: see sitting.ts. On the way there
   * they may fetch a coffee from the machine: see coffee.ts. On their last
   * morning they bring their key down to the desk and check out there. They leave
   * once they have, or if nobody answers them at all for too long, before they have
   * a room. Who comes in from the street to ask for one walks to the desk first: see
   * arrivals.ts.
   */
  plan:
    | "comeIn"
    | "wait"
    | "walk"
    | "inspect"
    | "stay"
    | "goOut"
    | "out"
    | "comeBack"
    | "getCoffee"
    | "atMachine"
    | "goSit"
    | "sit"
    | "goUp"
    | "return"
    | "complain"
    | "bringKey"
    | "checkOut"
    | "leave"
  /**
   * What they do in the room they stay in, or in their seat in the lobby. It is
   * missing until they get into bed there for the first time, which they do as
   * soon as they have settled in, and on most ways through the inn.
   */
  doing?: Doing
  /**
   * The seat in the lobby that they have, by its id: from when they are about to
   * set off for it until they have got up from it. It is missing otherwise.
   */
  seat?: string
  /**
   * Until when a guest who is awake goes on with what they do, in minutes since
   * the game's first midnight: see days.ts. At the coffee machine, it is until when they
   * stand there. While they are out, it is until when. It is
   * missing while they sleep, and until they have been awake in bed.
   */
  busyUntil?: number
  /**
   * When they go down to check out, in minutes since the game's first midnight.
   * It is missing until they wake on their last day.
   */
  checkOutAt?: number
  /**
   * The last day for which they have decided whether they go out, or slept through
   * their alarm, counted as `cameOn` is. They do so once a day. It is missing until
   * the first time.
   */
  decided?: number
  /**
   * The trip they are still to go on that day. It is missing if they don't, and
   * once they are out.
   */
  outing?: Outing
  /** They have been for a walk on the day they decided for. It is missing otherwise. */
  walked?: true
  /**
   * Their work in the lobby on that day, also during their breaks. It is missing
   * until they have decided on it, and once they are back in their room after it.
   */
  shift?: Shift
  /**
   * What they have asked for on the phone, until it is done or they go down
   * to check out: see phone.ts and wishes.ts. It is missing if there is nothing.
   */
  wants?: Wish
  /**
   * What they asked for took too long, or never came. It is missing until then,
   * and stays, also once they have got it.
   */
  lateWish?: true
  /**
   * They have come back to their room once and found it made up. It is missing
   * until then, and stays.
   */
  madeUp?: true
  /** The same for finding their bed not made. */
  notMadeUp?: true
  /**
   * They have gone out while a player was in their room, which is left to be made
   * up only once nobody is there to see it. Or they are to go down to work, and
   * leave it so then. It is missing otherwise.
   */
  leavesMess?: true
  /**
   * When they last got through on the phone, or gave up on it, in minutes since the
   * game's first midnight. They don't call again for a while. It is missing until then.
   */
  calledAt?: number
  /** How often noise of players has woken them. It is missing until it has. */
  woken?: number
  /**
   * They already stayed here when the game started, so nobody gave them their
   * room. It is missing for all others.
   */
  wasHere?: true
  /**
   * They came in from the street during play: see arrivals.ts. It is missing for who
   * `wasHere`, and for the walk-in of the opening.
   */
  cameLater?: true
  /** The room they were given last, by its name, also once they leave it. */
  room: string | null
  /** They could choose their room themselves, and have said which. */
  asked: boolean
  /** They were given another room after their first. */
  moved: boolean
  /**
   * What was wrong with their room when they last gave up on it, whatever has
   * been done there since. It stays, so it is null only for a guest who never had
   * to complain.
   */
  wrong: Wrong | null
  /** How many steps they have looked at what is wrong with their room. */
  looked: number
  /**
   * They have come in from the rain. It ends as they get up from having been to
   * bed.
   */
  wet: boolean
  /**
   * How many patches of mud they still leave in the lobby on their way in: see
   * mud.ts. It is missing once they have none left, or if they came in dry.
   */
  mudLeft?: number
  /**
   * Where they are still to leave a patch in the hallway, in percent of their way
   * along it. It is missing for all but the few who do, and once they have.
   */
  hallMud?: number
  /** How far they have walked through the lobby since they last left mud there. */
  sinceMud: number
  /**
   * How many steps they have stood at the desk in need of something, while nobody
   * was talking to them: see guests.ts. It only counts from when somebody first
   * has, and is null until then. It ends at `longWaitSteps`.
   */
  waited: number | null
  /**
   * How much of their patience is gone, in steps: those in which they wanted a
   * room, with no answer and nobody talking to them, and more for each time
   * somebody walked off. They leave at `patienceOf`, and it goes no further.
   */
  unanswered: number
  /**
   * Whether what they want at the desk has been answered this time: `given`
   * once someone has, `told` once someone said they'll be right with them, and
   * `none` once someone walked off from their question without either. It is
   * missing until somebody has talked to them about it, and again once they set
   * off for a room. It is `letDown` for one who was offered a room, and waits
   * for its key, for as long as others have all rooms: see `keepPromises` in
   * talking.ts.
   */
  answer?: "none" | "given" | "told" | "letDown"
  /**
   * How many steps they have been kept waiting at the desk, while nobody talked to
   * them: for a room, once they were answered, or with a complaint. They leave
   * after `keptWaitingMinutes`. It is missing before that, and again once they set
   * off for a room, and always for the first guest, who never leaves.
   */
  kept?: number
  /**
   * What they say with nobody talking to them, and since when: the step of the
   * first state with it. One who is impatient calls out, and one who gives up
   * says so. One who is upset shouts, until they are calm again, and so does
   * one with a mouse in their room, until it is out. One who passes by a player says
   * how they feel. It is missing before that, and once somebody talks to them.
   */
  says?: Readonly<{ line: LineId; since: number }>
  /**
   * They have said something to a player whom they passed by on the walk they are
   * on: see passingBy.ts. It is missing until then, and again after that walk.
   */
  passed?: true
  /**
   * What they last shouted as somebody walked in on them, so that the next is
   * another: see intruding.ts. It is missing until then.
   */
  lastOutburst?: Outburst
  /**
   * Somebody came into their room after they had settled in. It is missing until
   * then, and stays.
   */
  disturbed?: true
  /**
   * That, or the noise that woke them, was while they were hungover. It is missing
   * until then, and stays.
   */
  wantedQuiet?: true
  /**
   * Somebody who came home singing has woken them: see singing.ts. It is missing
   * until then, and stays.
   */
  heardSinging?: true
  /**
   * Somebody walked out of earshot while they were talking to them, with no
   * answer. It is missing until then, and stays.
   */
  ignored?: true
  /**
   * For how many steps in a row something has lain on the floor near them: see
   * minding.ts. It is missing while nothing does, and once they have minded it.
   */
  seesLitter?: number
  /** They have minded something that lay there. It is missing until they have. */
  sawLitter?: true
  /** They have seen a mouse about, other than that in their room. */
  sawMouse?: true
  /**
   * The goose has bitten them, as the first guest or later. Only the first minds it, as
   * nobody knows by then how to be rid of it. It is missing until it has, and stays.
   */
  gooseBit?: "first" | "later"
  /**
   * They hop, and then run from it: for how many steps they have since then. Who was
   * waiting at the desk is to be back there, and has the way they run now, away from
   * it or back: see bitten.ts. It is missing otherwise.
   */
  bitten?: Readonly<{
    steps: number
    back?: Place
    way?: readonly Place[]
    returns?: true
  }>
  /**
   * How many times they have looked around with a cobweb near them, and with a broken
   * floorboard: see shabbiness.ts. Each is missing until they have, and once they mind.
   */
  nearWebs?: number
  nearBoards?: number
  /** They have had enough of either. It is missing until they have, and stays. */
  sawCobwebs?: true
  sawBrokenFloor?: true
  /**
   * A player has left the door of their room open: see leftOpen.ts. It is the step of
   * the last state in which somebody was by it, and `noticed` once they have found it
   * so. It is missing otherwise, and again once the door has been shut.
   */
  doorLeft?: number | "noticed"
  /** They have found it so. It is missing until they have, and stays. */
  doorLeftOpen?: true
  /** They are still to say so to a player they pass. It is missing otherwise. */
  tellsOfDoor?: true
  /**
   * How many steps the mouse has been in their room, from their first scream on, or
   * until it costs them no more: see mice.ts. It is missing if there was none.
   */
  mouseSteps?: number
  /**
   * The step of the first state in which it was out of there. For a while after it they
   * mind nobody who comes in. It is missing until then.
   */
  helpedAt?: number
  /**
   * The door they are going through, from one room to the next: from in front
   * of it on one side to in front of it on the other. `shut` is whether they
   * opened it, and so shut it behind them. It is missing at other times.
   */
  through?: Readonly<{ from: string; to: string; shut: boolean }>
}>

/**
 * What a guest paid for their nights in a room, by the room's name, as they
 * checked out: once each. With the stars they gave, and the step of the first
 * state with it.
 */
export type Payment = Readonly<{
  guest: string
  room: string
  amount: number
  stars: number
  /** What made it better or worse than a room that was simply ready. */
  reasons: readonly Reason[]
  paidAt: number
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
}>

/** Sally, who cleans the inn: see maid.ts. */
export type Maid = Readonly<{
  /** The state of her own random number generator. */
  random: number
  /** The last day for which it was drawn when she comes and goes, or -1 before her first. */
  day: number
  /** When she does on that day. It is missing until her first day, and once she has gone. */
  shift?: Shift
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
    /** What she last said to a player, since the step it begins: see grumbling.ts. */
    says?: Guest["says"]
  }>
}>

/** Who is still to come in from the street, to ask for a room: see arrivals.ts. */
export type Arrivals = Readonly<{
  /** How many have. */
  came: number
  /** When each of the others does, in minutes since the game's first midnight, in order. */
  due: readonly number[]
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
  /** The mouse of every guest room that gets one, by the room's name. */
  mice: Readonly<Record<string, MouseState>>
  goose: GooseState
  /** Where each thing is that lay on a floor at first, by its id. */
  litter: Readonly<Record<string, Whereabouts>>
  /**
   * How many things are in the bin of each room that has one, by the room's
   * name: from none to `binHolds`.
   */
  bins: Readonly<Record<string, number>>
  /**
   * How many bags are in the big can of each room that has one, by the room's name:
   * from none, as at first, to `canHolds`.
   */
  cans: Readonly<Record<string, number>>
  /**
   * Every bag taken out of a bin, and every big one out of a can, by its id: see
   * `bagIdOf` and `bigBagIdOf` in litter.ts. There are none at first.
   */
  bags: Readonly<Record<string, Loose>>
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
  /**
   * All linen in hand or on a floor, by its id: see `linenIdsOf` in linen.ts. There
   * is none at first.
   */
  linen: Readonly<Record<string, Linen>>
  laundry: Laundry
  fire: Fire
  /** It is null until it goes out for the first time: see power.ts. */
  power: Power | null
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
  /**
   * The cobwebs that don't simply hang there, by their ids: see cobwebs.ts. There are none
   * at first.
   */
  webs: Readonly<Record<string, WebState>>
  /** The broken floorboards that aren't simply broken any more, by their ids. */
  boards: Readonly<Record<string, BoardState>>
  /** The only record of who holds a key: it isn't on the player too. */
  keys: Keys
  /** Whether each door is open, by its id. One door is listed in both rooms. */
  doors: Readonly<Record<string, boolean>>
  /** In every room, oldest first. */
  mud: readonly Mud[]
  guests: readonly Guest[]
  arrivals: Arrivals
  phone: Phone
  maid: Maid
  /** Oldest first. */
  payments: readonly Payment[]
  /** What of that has been spent since the game began, and on what: see money.ts. */
  spent: Readonly<{ mortgage: number; shop: number; wages: number }>
}>

export type GameOptions = Readonly<{
  seed: number
  /** The id of each player. */
  players: readonly string[]
  /** It starts with the opening scene, and not at once with play. */
  scene?: boolean
}>

/** The laundry as a game starts: some spare linen, and nothing in the machines. */
export const firstLaundry = ({ linen: { spares } }: Config): Laundry => ({
  ...{ sheets: spares, towels: spares, lent: {} },
  ...{ washer: null, dryer: null },
})

/**
 * A new game, with a guest waiting, and their mud on the floor. Each player has
 * a place of their own to start at, unless there are more players than places.
 */
export const createGame = (
  world: World,
  { seed, players, scene = false }: GameOptions,
): GameState => {
  const { playerStarts } = world
  if (new Set(players).size < players.length) {
    throw new Error(`Two players have the same id: ${players.join(", ")}`)
  }
  const { guests, mud, random } = openingOf(world, seedRandom(seed))
  /** The first of those who have a room has its key. */
  const holderOf = (room: string): KeyHolder => {
    const guest = guests.find((each) => each.room === room)
    return guest ? { kind: "guest", id: guest.id } : "rack"
  }
  const game: GameState = {
    step: 0,
    playFrom: scene ? null : 0,
    random,
    players: players.map((id, index) => ({
      id,
      place: playerStarts[index % playerStarts.length],
    })),
    fixtures: Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.fixtures.map(({ id, startsDone }) => [
          id,
          { done: startsDone, work: 0 },
        ]),
      ),
    ),
    mice: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { mouse }]) =>
        mouse ? [[room, "notYet"]] : [],
      ),
    ),
    goose: "notYet",
    litter: Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.litter.map(({ id, x, y, startsAway }) => [
          id,
          startsAway ? { kind: "putAway" } : { kind: "floor", x, y },
        ]),
      ),
    ),
    bins: Object.fromEntries(
      Object.entries(world.rooms).flatMap(([name, { bin }]) =>
        bin ? [[name, bin.startsWith]] : [],
      ),
    ),
    cans: Object.fromEntries(
      Object.entries(world.rooms).flatMap(([name, { can }]) =>
        can ? [[name, 0]] : [],
      ),
    ),
    bags: {},
    towels: {},
    cups: {},
    linen: {},
    laundry: firstLaundry(CONFIG),
    fire: { fed: CONFIG.startMinute, work: 0 },
    power: null,
    wind: null,
    visit: null,
    webs: {},
    boards: {},
    keys: Object.fromEntries(
      Object.keys(world.guestRooms).map((room) => [room, holderOf(room)]),
    ),
    doors: Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.doors.map(({ id }) => [id, false]),
      ),
    ),
    mud,
    guests,
    arrivals: arrivalsFor(world, seed),
    // Any other seed will do, so that it doesn't draw what the game does.
    phone: { random: seedRandom(~seed), day: -1, calls: [] },
    // And another for her
    maid: { random: seedRandom(~seed - 1), day: -1 },
    payments: [],
    spent: { mortgage: 0, shop: 0, wages: 0 },
  }
  // Drawn by themselves too, for the rest of the game to be the same without them
  const strewn = Object.entries(world.rooms).reduce(
    (state, [room, { strewn = 0 }]) =>
      strewSome(world, state, room, strewn, CONFIG),
    { ...game, random: seedRandom(seed + 1) },
  )
  return { ...game, litter: strewn.litter }
}
