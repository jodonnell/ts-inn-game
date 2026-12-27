import type {
  CallerId,
  NamedId,
  PersonalityId,
  PurposeId,
  TraitId,
} from "./config"
import type { LineId } from "./dialogue"
import type { Plumber } from "./plumberTalk"
import type { Outburst } from "./intruding"
import type { Craving, Meter } from "./meters"
import type { Place } from "./world"
import type {
  Breakfast,
  Doing,
  Drink,
  Loot,
  Meal,
  Outing,
  Shift,
  Tipsy,
  Want,
  Wish,
  Wrong,
} from "./state"

/*
 * What the state holds of a guest, by what it is about. In the state, and in a save, it is
 * all side by side: see `Guest` in state.ts.
 */

/** What somebody has to show for a room that they say they booked: see claims.ts. */
export type ProofId =
  "napkin" | "letter" | "postcard" | "otherInn" | "lastYear" | "wetInk"

/** The room that somebody says they booked, by its name, and what they have to show for it. */
export type Claims = Readonly<{
  room: string
  proof: ProofId
  /**
   * They sit in at the desk until they get a room: see sitIn.ts. It is missing if they
   * don't.
   */
  sitsIn?: true
}>

/** What somebody is like, which stays as it is. */
export type Nature = Readonly<{
  /** Who they are, if they have a name: see named.ts. It is missing for all others. */
  named?: NamedId
  /**
   * Who they are, for the few whom players are to know by name: see named.ts. It is missing
   * for all others.
   */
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
  /**
   * They are a secret reviewer: see reviewer.ts. It is as secret, and missing for
   * all others.
   */
  reviews?: true
  /** They want no room, but say that they are a plumber. It is missing for all others. */
  plumber?: Plumber
}>

/** How they are: tired, or in want of something, or wet. */
export type Condition = Readonly<{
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
}>

/** Which room they have for how long, and how they came to it. */
export type Booking = Readonly<{
  /**
   * The day they came, counted from the day the game starts on, which is 0. So
   * -1 is the day before. Who gets their room on a later day than they came
   * counts as having come then.
   */
  cameOn: number
  /** The day they check out, counted the same. They pay for the nights between. */
  checksOut: number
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
  /**
   * They had phoned the day before, and somebody said yes: who of those it is who do, see
   * bookings.ts. It is missing for all others.
   */
  booked?: CallerId
  /**
   * The room that they have reserved, whichever they get, and for others the one that
   * they offer more for: see reservation.ts. Both are missing for everybody else.
   */
  reserves?: string
  bids?: string
  /**
   * The room that they and somebody else have both booked: see doubleBooked.ts. It is
   * missing for all others, and once they have a room or leave.
   */
  claims?: Claims
  /**
   * They only came in for shelter from a storm that lasts all day: see stormIn.ts. They
   * never have a room. It is missing for all others.
   */
  shelters?: true
  /** The room they were given last, by its name, also once they leave it. */
  room: string | null
  /** It had a better bed as they were given it: see betterBeds.ts. It is missing if not. */
  fineBed?: true
  /**
   * The room they take for theirs, as their key hung on its hook: see wrongHook.ts. It is
   * missing for all others, and once they are back at the desk.
   */
  sentTo?: string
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
}>

/** Where they are, and what they do there. */
export type Doings = Readonly<{
  /** Where their feet are. */
  place: Place
  /**
   * What they are doing. They wait at the desk to be given a room, walk to it
   * and inspect it. They stay if it is ready for them, which they do until they
   * check out, awake or asleep: they go to bed at once. Otherwise they return to
   * the desk and complain there, until they are given another room or told that
   * theirs is ready, and walk again. They may go out for a while: down to the
   * street, away, and back to their room to stay on: see outings.ts. Or down to a
   * seat in the lobby, to sit there, and up again: see sitting.ts. On a day of storms
   * they stand about there if none is free: see stormIn.ts. Or they go to the desk to
   * complain of it all together: see fedUp.ts. Or one of them to the
   * phone at the desk, and up again: see porter.ts. On the way to a seat
   * they may fetch a coffee from the machine: see coffee.ts. A thief goes for something
   * of the inn, and up again with it: see thief.ts. While the hot water is
   * short they go to their door to ask whether they may shower, do so, and may come out
   * again to complain that it is cold: see hotWater.ts. On their last
   * morning they bring their key down to the desk and check out there. They leave
   * once they have, or if nobody answers them at all for too long, before they have
   * a room. The smoke in the lobby has them get out to the street, stand outside, and go
   * back in to their room: see smokedOut.ts. Or they potter about the hallway for a moment,
   * to a place of their own: see priscilla.ts. Who comes in from the street to ask for one walks to the desk first: see
   * arrivals.ts. While the bell of the desk is stuck they may go down to ask for
   * something, and up again: see stuckBellAsks.ts. A plumber goes round the toilets to
   * plumb: see plumber.ts. Who is locked in their bathroom is stuck there: see lockedIn.ts.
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
    | "goSteal"
    | "sit"
    | "stand"
    | "toProtest"
    | "protest"
    | "potter"
    | "goUp"
    | "toPhone"
    | "onPhone"
    | "toAsk"
    | "asks"
    | "toShower"
    | "showers"
    | "toGripe"
    | "gripes"
    | "getOut"
    | "outside"
    | "goIn"
    | "return"
    | "complain"
    | "goAsk"
    | "ask"
    | "bringKey"
    | "checkOut"
    | "plumb"
    | "leave"
    | "stuck"
    /** Their bed is broken, and they have the manager's: see brokenBed.ts. */
    | "takesBed"
  /**
   * Where they are to walk in the hallway, from when they are about to: see priscilla.ts.
   * It is missing otherwise.
   */
  pottersTo?: Place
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
   * They sleep in a hiding place, by its id, until their taxi leaves, in minutes since
   * the game's first midnight, and players have `searched` those places in vain: see
   * vanished.ts. Their plan is `out` then. It is missing otherwise.
   */
  hides?: Readonly<{
    at: string
    until: number
    searched?: readonly string[]
  }>
  /**
   * The door they are going through, from one room to the next: from in front
   * of it on one side to in front of it on the other. `shut` is whether they
   * opened it, and so shut it behind them. It is missing at other times.
   */
  through?: Readonly<{ from: string; to: string; shut: boolean }>
  /**
   * The guest room that they have taken for theirs on their way there, as the number of
   * their own is off its door, and for how many steps they have looked round in it: see
   * astray.ts. It stays until they are in their own, as they are only mistaken once on the
   * way. It is missing otherwise.
   */
  astray?: Readonly<{ room: string; looked: number }>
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
}>

/** What becomes of a guest who is an hour early: see clocksBack.ts. */
export type HourOff =
  | "unseen"
  | "about"
  /** They have noticed by themselves, which they mind for the rest of their stay. */
  | "foundOut"
  /** A player has told them, in this step, and they are still to say something to it. */
  | Readonly<{ told: number }>

/** What they are still to do on a day, or have done. */
export type Schedule = Readonly<{
  /**
   * They are up by this minute since the game's first midnight, however tired. It
   * is missing if nothing gets them up, and once it has.
   */
  alarm?: number
  /**
   * They don't know that the clocks went back, and so are an hour early: "unseen" as long
   * as they have kept to their room, and "about" once they are out of it. Missing on
   * other days, and for who was told.
   */
  hourOff?: HourOff
  /**
   * When they go down to check out, in minutes since the game's first midnight.
   * It is missing until they wake on their last day.
   */
  checkOutAt?: number
  /**
   * They are to check out and won't, from when they get to their desk (`digsIn`), on and
   * at it (`holdsOut`), or what has made them go after all: see wontLeave.ts. It is
   * missing for all others.
   */
  wontLeave?:
    ("digsIn" | "holdsOut") | ("coaxed" | "paid" | "carriedOut" | "gaveIn")
  /**
   * When the train leaves that they want to be on then, in the same minutes: see
   * train.ts. It is missing if they take none, and once they have missed it on their way.
   */
  trainAt?: number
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
  /**
   * They go, or went, to a party with this other guest, by their id, and are back at
   * this time, in minutes since the game's first midnight: see duet.ts. It stays for the
   * rest of their stay.
   */
  duet?: Readonly<{ with: string; back: number }>
  /** They have been for a walk on the day they decided for. It is missing otherwise. */
  walked?: true
  /**
   * Their work in the lobby on that day, also during their breaks. It is missing
   * until they have decided on it, and once they are back in their room after it.
   */
  shift?: Shift
  /**
   * The last day on which they have asked whether they may shower: see hotWater.ts. And
   * since which step they wait for that, shower or complain, as they are doing now. It is
   * missing until they have. It turned cold on who is `inTowel`, until they are back in
   * their room.
   */
  shower?: Readonly<{ on: number; since: number; inTowel?: true }>
  /**
   * They have gone out while a player was in their room, which is left to be made
   * up only once nobody is there to see it. Or they are to go down to work, and
   * leave it so then. It is missing otherwise.
   */
  leavesMess?: true
  /** They came in hours before there is a room for them, and wait for it in the lobby. */
  early?: Early
}>

/**
 * How somebody waits in the lobby who came in far too early: see earlyGuest.ts. It is
 * missing for all others, and once they get up with a key, or have had enough.
 */
export type Early = Readonly<{
  /** Until when they do, in minutes since the game's first midnight. */
  until: number
  /** When they spoke of each thing that is wrong there, counted the same. */
  told?: Readonly<Partial<Record<LobbyFault, number>>>
}>

/** What can be wrong with a lobby. */
export type LobbyFault = "litter" | "coffee" | "webs" | "boards"

/** How long they wait at the desk, and what came of it. */
export type AtDesk = Readonly<{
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
   * off for a room. It is `letDown` for one who was promised a room, and waits
   * for its key, for as long as others have all rooms: see `keepPromises` in
   * talking.ts.
   */
  answer?: "none" | "given" | "told" | "letDown"
  /**
   * The step in which a player promised them the key of a room: the first who was told gets one
   * first, see whoseKey.ts. It is missing before that, for who only waits for their own room to
   * be seen to, once they set off for a room, and in saves from before it was kept.
   */
  promisedKey?: number
  /**
   * How many steps they have been kept waiting at the desk, while nobody talked to
   * them: for a room, once they were answered, or with a complaint. They leave
   * after `keptWaitingMinutes`. It is missing before that, and again once they set
   * off for a room, and always for the first guest, who never leaves.
   */
  kept?: number
}>

/** What they ask for on the phone, or have ordered. */
export type Calls = Readonly<{
  /**
   * What they have asked for on the phone, until it is done or they go down
   * to check out: see phone.ts and wishes.ts. It is missing if there is nothing.
   */
  wants?: Wish
  /**
   * What the night porter has promised them besides, which they wait for once they have
   * the rest: see porter.ts. It is missing if there is nothing.
   */
  promised?: Want
  /**
   * The night porter is on the phone: who with, what they want, and since which step. It
   * is missing for all others, and otherwise.
   */
  onCall?: Readonly<{ by: string; what: Want; since: number }>
  /**
   * The night porter is still to tell a player who has called, and what he has promised
   * them besides, if anything. It is missing otherwise.
   */
  tells?: Readonly<{ by: string; also?: Want }>
  /**
   * What they go down to the desk to ask for, from when they are about to until they have
   * an answer or give up: see stuckBellAsks.ts. It is missing otherwise.
   */
  asks?: Want
  /**
   * When they last got through on the phone, or gave up on it, in minutes since the
   * game's first midnight. They don't call again for a while. It is missing until then.
   */
  calledAt?: number
  /**
   * The step since which they wait for their luggage in their room: see awaiting.ts. It
   * is missing before they have settled in, once all of it is there, and if they have none.
   */
  awaitsLuggage?: number
  /**
   * The step since which they ask for their luggage to be brought down to the lobby, on
   * their last day. It is missing until then, and if there is none up there. It stays.
   */
  asksDown?: number
  /** What they have ordered for breakfast, until they get it or give up on it. */
  breakfast?: Breakfast
  /**
   * They mind nobody who comes in: `now` while somebody of their room waits for anything
   * they asked for, and then the step since which nobody does, for a while: see awaited.ts.
   * It is missing otherwise.
   */
  expects?: "now" | number
}>

/** What they say with nobody talking to them. */
export type Speech = Readonly<{
  /**
   * What they say with nobody talking to them, and since when: the step of the
   * first state with it. One who is impatient calls out, and one who gives up
   * says so. One who is upset shouts, until they are calm again, and so does
   * one with a mouse in their room, until it is out. One who passes by a player says
   * how they feel. It is missing before that, and once somebody talks to them. If it is
   * about another room than theirs, `room` is that one, by its name.
   */
  says?: Readonly<{ line: LineId; since: number; room?: string }>
  /**
   * What they say next to whoever talks to them, once they have a room: what a story of many
   * days has them ask, see stories/. It is missing otherwise.
   */
  toTell?: LineId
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
   * The last day on which they came by the vending machine. If they bought anything, it has
   * the step at which they drop its wrapper, and then which that was: see snacks.ts. It is
   * missing until they have.
   */
  snack?: Readonly<{ day: number; dropsAt?: number; left?: string }>
  /**
   * They are still to tell a player they pass that the door of their room was open. It is
   * missing otherwise.
   */
  tellsOfDoor?: true
}>

/** What bothers them right now, and may come to cost them happiness. */
export type Bothers = Readonly<{
  /**
   * For how many steps in a row something has lain on the floor near them: see
   * minding.ts. It is missing while nothing does, and once they have minded it.
   */
  seesLitter?: number
  /**
   * How fed up they are with a storm that keeps them indoors, in steps of sitting there:
   * see fedUp.ts. It is missing while they aren't at all.
   */
  fedUp?: number
  /**
   * How many times they have looked around with a cobweb near them, and with a broken
   * floorboard: see shabbiness.ts. Each is missing until they have, and once they mind.
   */
  nearWebs?: number
  nearBoards?: number
  /**
   * A player has left the door of their room open: see leftOpen.ts. It is the step of
   * the last state in which somebody was by it, and `noticed` once they have found it
   * so. It is missing otherwise, and again once the door has been shut.
   */
  doorLeft?: number | "noticed"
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
  /** They have the hiccups. It is missing otherwise. */
  hiccups?: Hiccups
  /**
   * For how many steps they have heard the bell of the desk while it was stuck, or until
   * it costs them no more: see stuckBellHeard.ts. It is missing if they haven't.
   */
  bellSteps?: number
  /**
   * For how many steps a bat has kept them out of their room, until it costs them no
   * more, and the step of the first state in which it was out again: see bat.ts. All is
   * missing if there was none, and the last until then.
   */
  bat?: Readonly<{ steps: number; outAt?: number }>
  /**
   * The step of the first state in which they were out of the bathroom that they were
   * locked in. For a while after it they mind nobody either. It is missing until then.
   */
  freedAt?: number
}>

/** The hiccups that keep a guest down in the lobby in the evening: see hiccups.ts. */
export type Hiccups = Readonly<{
  /** Until when they have them, if nobody helps, in minutes since the first midnight. */
  until: number
  /** Until when water keeps them quiet. It is missing until they have had some. */
  water?: number
  /** Until when they look all around them. It is missing until they saw through somebody. */
  wary?: number
  /** The players they have seen or heard come, and when they last did. */
  seen: readonly Readonly<{ player: string; at: number }>[]
}>

/** What they take of the inn. */
export type Thieving = Readonly<{
  /**
   * They are a thief: what they have in their room, and from when on they go for more,
   * in minutes since the game's first midnight. It is missing for all others.
   */
  thief?: Readonly<{
    took: Readonly<Record<Loot, number>>
    nextAt: number
    /** What they are on their way to take, and then what they have in hand. */
    goes?: Loot
    carries?: Loot
    /** A player has caught them, and they take nothing any more. */
    caught?: true
  }>
}>

/** What has moved their happiness for good: see stays.ts. */
export type Memories = Readonly<{
  /** There were cookies at the desk as they came. It is missing if there were none. */
  cookies?: true
  /**
   * They came for a coffee, and there was none. It is missing until then, and stays.
   */
  noCoffee?: true
  /** The hot water ran out on them in the shower. It is missing until then, and stays. */
  coldShower?: true
  /**
   * They have complained of a day indoors, and nobody listened. It is missing until then,
   * and stays.
   */
  coopedUp?: true
  /**
   * What they asked for took too long, or never came. It is missing until then,
   * and stays, also once they have got it.
   */
  lateWish?: true
  /** Nobody found them before their taxi left. It is missing until then, and stays. */
  missedTaxi?: true
  /** It had broken down as they checked out: see stories/dot.ts. It is missing until then. */
  noTaxi?: true
  /**
   * They envied somebody a coffee, and nobody ever took their call: see envy.ts. It is
   * missing until they have given up, and stays.
   */
  leftOut?: true
  /**
   * They have come back to their room once and found it made up. It is missing
   * until then, and stays.
   */
  madeUp?: true
  /** There were bathrobes in it then. It is missing if there never were. */
  bathrobes?: true
  /** The same for finding their bed not made. */
  notMadeUp?: true
  /**
   * How all of their luggage came. It is `late` as soon as it is, also if it isn't there
   * yet, or never comes. It is missing until then, and stays.
   */
  luggageCame?: "soon" | "inTime" | "late"
  /**
   * Whether all of it was brought down for them, or they carried some of it themselves. It
   * is missing until either is so, and stays.
   */
  luggageDown?: "brought" | "carried"
  /** They have sat in at the desk for a room that they booked. It is missing until then. */
  satIn?: true
  /**
   * They have made up with a guest whom they weren't speaking to, or haven't, see
   * notSpeaking.ts. Each is missing until then, and stays.
   */
  madePeace?: true
  stillNotSpeaking?: true
  /** They were in the lobby as a surprise party there worked: see surpriseParty.ts. */
  goodParty?: true
  /** They have seen that of their own too early. */
  partySpoiled?: true
  /** How often noise of players has woken them. It is missing until it has. */
  woken?: number
  /**
   * Somebody came into their room after they had settled in. It is missing until
   * then, and stays.
   */
  disturbed?: true
  /**
   * Somebody who came in, or the noise that woke them, was while they were hungover. It is missing
   * until then, and stays.
   */
  wantedQuiet?: true
  /**
   * Somebody who came home singing has woken them: see singing.ts. It is missing
   * until then, and stays.
   */
  heardSinging?: true
  /** The same for a choir in the lobby: see choir.ts. */
  heardChoir?: true
  /** The same for the loud washer: see racket.ts. */
  heardWasher?: true
  /** And for the karaoke machine. */
  heardKaraoke?: true
  /** The hiccups of another guest have woken them. It is missing until then, and stays. */
  heardHiccups?: true
  /** A player has scared their own hiccups away. It is missing until then, and stays. */
  hiccupsCured?: true
  /** The same for an alarm clock that nobody silenced: see alarms.ts. */
  heardAlarm?: true
  /**
   * Who they were married to had the room next door, and they quarreled through the wall:
   * see ostranders.ts. It is missing until then, and stays.
   */
  quarreled?: true
  /** The same for who slept far enough from them for a whole night. */
  keptApart?: true
  /** That quarrel has woken them. It is missing until then, and stays. */
  heardQuarrel?: true
  /** The washer that walks has woken them: see washerNoise.ts. It is missing until then, and stays. */
  washerBanged?: true
  /**
   * Somebody walked out of earshot while they were talking to them, with no
   * answer. It is missing until then, and stays.
   */
  ignored?: true
  /**
   * What their breakfasts cost so far, which is on their bill, and how those were, each
   * once however often. It is missing until they have had one, or it never came.
   */
  ate?: Readonly<{ costs: number; were: readonly Meal[] }>
  /** They have minded something that lay there. It is missing until they have. */
  sawLitter?: true
  /** They have been in another room for theirs. It is missing until they have, and stays. */
  lostWay?: true
  /** The same for somebody else in theirs. */
  strangerIn?: true
  /** They have seen a mouse about, other than that in their room. */
  sawMouse?: true
  /** A bee has stung them: see beeScare.ts. It is missing until one has, and stays. */
  stung?: true
  /** They have seen a raccoon about. */
  sawRaccoon?: true
  /** What has become of Percy's mouse: see trevor.ts. It is missing until something has. */
  trevor?: "home" | "gone"
  /** They have minded that the fire was low on a freezing evening: see cold.ts. */
  wasCold?: true
  /** They have smelled the skunk: see stench.ts. */
  smelledSkunk?: true
  /** They have walked into foam. It is missing until they have, and stays. */
  inFoam?: true
  /** The roof has leaked onto their bed while they were in their room: see leaks.ts. */
  wetBed?: true
  /** A séance of theirs ended in the dark, or well. Each is missing until one has. */
  sawGhost?: true
  goodSeance?: true
  /** A snowball has hit them: see snowballs.ts. It is missing until one has, and stays. */
  snowed?: true
  /** The toddler they look after ran off, and was brought back, or came back late. */
  toddler?: "back" | "late"
  /**
   * They have come down to the bar on this day, for at most so many drinks, and had some:
   * see barVisits.ts. There they wait for one since a step, or drink one until a time, in
   * minutes. It is missing for all others.
   */
  bar?: Readonly<{
    day: number
    most: number
    had?: number
    wants?: Drink
    since?: number
    until?: number
    /** Somebody from the town has fallen asleep over it: see townspeople.ts. */
    asleep?: true
  }>
  /** They had so much in the bar on an evening that it gave them a hangover. */
  drank?: true
  /** Their Bob was brought to them, or lay in the hallway all night: see bob.ts. */
  bob?: "back" | "lost"
  /**
   * They are up at night to eat what was meant for breakfast, or have been: see cheese.ts.
   * `since` is the step from which on they do that. Nobody minds if they `may`, as they pay.
   */
  cheese?: Readonly<{
    does: "goes" | "eats" | "stopped" | "fed" | "ate" | "billed" | "settled"
    since: number
    may?: true
  }>
  /**
   * The goose has bitten them, as the first guest or later. Only the first minds it, as
   * nobody knows by then how to be rid of it. It is missing until it has, and stays.
   */
  gooseBit?: "first" | "later"
  /** The step in which they last slipped on an egg. It is missing until they have, and stays. */
  slipped?: number
  /** Somebody else's dog has barked at a door for long. It is missing until then, and stays. */
  heardDog?: true
  /** A player has taken their dog for a walk. It is missing until then, and stays. */
  dogWalked?: true
  /**
   * What became of their ring that went down the drain: see ring.ts. It is missing until
   * that is over, and stays.
   */
  ring?: "back" | "lost"
  /**
   * Smoke has driven them out of the inn, and what they had on as it last did. It is
   * missing until it has.
   */
  smokedOut?: "inPajamas" | "dressed"
  /**
   * They have had enough of cobwebs, or of broken floorboards. Each is missing until they
   * have, and stays.
   */
  sawCobwebs?: true
  sawBrokenFloor?: true
  /** There was a day without water to drink. It is missing until then, and stays. */
  thirsty?: true
  /** They were sent to a room that somebody else has. It is missing until then, and stays. */
  wrongRoom?: true
  /**
   * Somebody who was came into theirs: see wrongHook.ts. It is missing until then, and
   * again once a player has said sorry.
   */
  strangerCameIn?: true
  /**
   * They were locked in their bathroom for long, or somebody let them out soon. Each is
   * missing until then, and stays.
   */
  stuckLong?: true
  letOutSoon?: true
  /**
   * They have found somebody who walks in their sleep in their bed. It is missing until
   * they have, and stays.
   */
  foundInBed?: true
  /**
   * The nights in which they found a player asleep on the floor, by the days that they were
   * the ends of: see onTheFloor.ts. It is missing until then, and stays.
   */
  foundAsleep?: readonly number[]
  /** A player has asked whether they are a thief, and they aren't. It is missing otherwise. */
  accused?: true
  /** They have found the door of their room open. It is missing until they have, and stays. */
  doorLeftOpen?: true
  /** They came in to ask for a room though the sign out front was off: see vacancy.ts. */
  desperate?: true
  /** They have found nothing wrong with the lobby. It is missing until then, and stays. */
  likedLobby?: true
  /** The water of a geyser stood at their door, or at their feet: see geyser.ts. */
  wetSlippers?: true
  /**
   * Their bed broke, and how soon another came: see brokenBed.ts. `at` is the step of the
   * first state in which it was there, or in which they gave up on it. It is missing
   * until then, and stays.
   */
  newBed?: Readonly<{ at: number; came: "soon" | "late" | "never" }>
  /**
   * They gave their belongings away, and had all of them back in time, or not: see
   * priscilla.ts. It is missing until then, and stays.
   */
  keepsakes?: "back" | "lost"
}>
