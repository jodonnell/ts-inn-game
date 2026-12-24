import type { EndingPart } from "./ending"
import type { Ringing } from "./ringing"
import type { ScenePart } from "./scene"
import type { Tipsy } from "./state"
import type { Strike } from "./storm"
import type { Rect } from "./world"

/** What sets one guest apart from another. All times are in minutes of the inn's clock. */
export type Personality = Readonly<{
  /** How long they ask for a room with no answer before they leave. */
  patience: number
  /** How long until they are impatient, and then angry. */
  impatientAt: number
  angryAt: number
  /** How much of that is gone each time somebody walks off without an answer. */
  snub: number
}>

export type PersonalityId = "easygoing" | "ordinary" | "hurried"

/**
 * What guests are like about sleep, in secret: nothing in the game may name it. See
 * meters.ts.
 */
export type TraitId = "earlyBird" | "ordinary" | "nightOwl" | "partyAnimal"

/**
 * What guests are here for, which is as secret, and decides when they go out: see
 * purposes.ts.
 */
export type PurposeId = "work" | "vacation" | "party" | "rest"

/** What a trait makes of somebody. */
export type Trait = Readonly<{
  /**
   * From when on in the evening they tire faster, in minutes after midnight. It
   * can be after the next one.
   */
  evening: number
  /**
   * By how much they get more tired in a minute awake, and less in one asleep. Each
   * guest has rates of their own for good, drawn from these.
   */
  rises: TimeRange
  falls: TimeRange
  /** How tired they are, asleep, as the game starts. */
  atStart: TimeRange
}>

/**
 * When somebody goes out by what they are here for. All times are in minutes after
 * midnight, and those of the night after are more than a day.
 */
export type Purpose = Readonly<{
  /** When they are out of the front door. Who gets up too late for that goes at once, */
  leaves: TimeRange
  /** but nobody from this time on, as it isn't worth it any more. */
  atLatest: number
  /**
   * They only go from Monday to Friday, and an alarm gets them up for it. On other
   * days they do as who only rests.
   */
  onWeekdays?: true
}> &
  // Until when they are gone, or for how long: then they go when they feel like it
  (
    | Readonly<{ until: TimeRange; lasts?: undefined }>
    | Readonly<{ lasts: TimeRange; until?: undefined }>
  )

/** From one time to just before another, or from so many minutes to so many. */
export type TimeRange = Readonly<{ from: number; to: number }>

/**
 * How far something is heard, in tiles, as for `earshot`, and which share of it
 * comes through each shut door on the way.
 */
export type HeardFar = Readonly<{
  allTiles: number
  noneTiles: number
  throughDoor: number
}>

/** What the shop sells: see shop.ts. */
export type ItemId = "runningShoes"

/** Every number of the game. Passed to the rules, so tests can change it. */
export type Config = Readonly<{
  /** Places and sizes are in whole units. */
  unitsPerTile: number
  /** The rules run in fixed steps, and all time is counted in them. */
  stepsPerSecond: number
  /** How far a player walks in a step, in any direction. */
  playerSpeed: number
  /** Running, and what comes of too much of it: see running.ts. */
  running: Readonly<{
    /** How far a player runs in a step, in any direction. */
    speed: number
    /** How many steps in all someone well rested can run. */
    steps: number
    /** How many steps they stand and catch their breath after that. */
    puffSteps: number
  }>
  /**
   * A player's body is a square that reaches this far each way. It must be a
   * whole number, or places next to a wall wouldn't be.
   */
  playerHalfSize: number
  /**
   * How far a player can be from the nearest edge of something to use it,
   * measured from their centre. Exactly this far is near enough.
   */
  reach: number
  /**
   * The same for closing an open door. It is further, as nobody may stand in the
   * doorway then. All else that is in ordinary reach goes ahead of it.
   */
  closeReach: number
  /** How many steps one person takes to clean a patch of mud. */
  mudWorkSteps: number
  /** How many things a trash can holds. */
  binHolds: number
  /** How wide and deep a bag of rubbish is, taken out of a can. */
  bagSize: Readonly<{ width: number; height: number }>
  /** How many bags the big can in the supply closet holds. */
  canHolds: number
  /** How wide and deep the big bag is that they come out of it as. */
  bigBagSize: Readonly<{ width: number; height: number }>
  /**
   * Where interact could both tap and clean, holding it for this many steps
   * cleans, and letting go sooner taps.
   */
  tapSteps: number
  /** How wide and how tall a guest is to reach, up from their feet. */
  guestSize: number
  /** How far a guest walks in a step, in any direction. */
  guestSpeed: number
  /** How many steps a guest puts up with a room that isn't ready for them. */
  inspectSteps: number
  personalities: Readonly<Record<PersonalityId, Personality>>
  /**
   * How many steps it is from when an impatient guest calls out to when they do
   * again. It must be longer than it takes to say.
   */
  callEvery: number
  /**
   * How the first guest rings the bell while nobody comes, once they are impatient:
   * twice, `apart` steps from each other, and again after `every` steps.
   */
  impatientBell: Ringing
  /** How near somebody must be for a guest to call out to them, in tiles. */
  callTiles: number
  /** How near a player a guest passes by to say something to them, in tiles. */
  passTiles: number
  /** When what they say in passing may be a clue to what they are like: see clues.ts. */
  clues: Readonly<{
    /** Up to when it is early, and from when on it is late, in minutes after midnight, */
    earlyUntil: number
    lateFrom: number
    /** how tired they are to say so, and how much they want to get out of their room. */
    tiredFrom: number
    coopedFrom: number
  }>
  /**
   * How likely noise in the room of someone asleep is to wake them, in percent: a
   * player who opens or shuts a door of it, or runs there, for each step of that.
   */
  noise: Readonly<{ door: number; runStep: number }>
  /** What each secret trait makes of a guest: see meters.ts. */
  traits: Readonly<Record<TraitId, Trait>>
  /** What each thing that guests are here for makes of their days: see purposes.ts. */
  purposes: Readonly<Record<PurposeId, Purpose>>
  /** Those here for work who do it from the lobby: see sitting.ts. */
  worksHere: Readonly<{
    /** How likely that is for each, in percent. */
    percent: number
    /** When they are down there on a workday, in place of when others are out. */
    hours: Purpose
    /** How many of them are down there at once, to leave seats for others. */
    atOnce: number
    /** For how many minutes they sit there until a break, */
    works: TimeRange
    /** and how long that is, up in their room. */
    breaks: TimeRange
  }>
  /** How tired guests get, from 0 to `full`: see meters.ts. */
  tiredness: Readonly<{
    full: number
    /** They go to bed once they are this tired, */
    bedFrom: number
    /** which they don't get to before their evening, but only up to this, */
    byDay: number
    /** and get up once they are only this tired. */
    restedAt: number
    /** Who was woken doesn't lie down again if they are no more tired than this. */
    nearlyRestedAt: number
    /**
     * Who is still at least this tired as their alarm goes off for work, as they have
     * only just gone to bed, sleeps through it and stays in that day.
     */
    sleepsThrough: number
    /** By how much more it rises each minute in the evening of their trait. */
    evening: number
    /** How much of it is left as they get up, as one night is better than another. */
    sleptBadly: TimeRange
  }>
  /**
   * When the day begins for guests, in minutes after midnight: after the last of
   * them go to bed, and before the first get up. Until then it is still the day
   * before to them.
   */
  newDay: number
  /** When players sleep: see bedtime.ts. */
  bedtime: Readonly<{
    /** From when they can go to bed, until `newDay`, in minutes after midnight, */
    from: number
    /** and when they get up. */
    wakeAt: number
    /** How many steps of the night go by in one, once everybody is in bed. */
    nightSteps: number
  }>
  /**
   * Between which times the alarm of whoever checks out that day goes off, each at
   * one of their own, in minutes after midnight.
   */
  wakeToCheckOut: TimeRange
  /**
   * On their last day, between which times of it guests go down to the desk, each
   * at one of their own, and by when they are to have checked out, in minutes
   * after midnight: see checkingOut.ts. They go at least so many minutes `apart`
   * from each other.
   */
  checkOut: TimeRange & Readonly<{ until: number; apart: number }>
  /**
   * For how many minutes of the inn's clock a guest who is awake in their room
   * goes on with one thing: reading in bed once they wake, working at the desk,
   * and then reading in bed again. Each time is drawn anew.
   */
  byDay: Readonly<Record<"readFirst" | "work" | "read", TimeRange>>
  /** When guests who stay on go out for a part of the day: see outings.ts. */
  outings: Readonly<{
    /** At least so many minutes before their bedtime they set off home, */
    homeBefore: number
    /** and nobody goes for whom that leaves less than so many. */
    atLeast: number
    /** Who can't go yet for a mouse sees again after so many minutes. */
    again: number
  }>
  /** How much guests want to get out of their room, from 0 to `full`: see restless.ts. */
  restless: Readonly<{
    /** They drop what they do for it once they want it this much, */
    full: number
    /** and go as soon as they are done with it from this on. */
    goFrom: number
    /** By how much it rises each minute, for each guest at a rate of their own, */
    rises: TimeRange
    /** how much more at some times of the day, in minutes after midnight, */
    byDay: TimeRange & Readonly<{ adds: number }>
    /** on top of which that of the evening comes, */
    evening: TimeRange & Readonly<{ adds: number }>
    /** and by how much it falls while they aren't in it. */
    falls: number
  }>
  /** New guests who come in from the street, to ask for a room: see arrivals.ts. */
  arrivals: Readonly<{
    /** How many do on each day, from the first on. Nobody does after those. */
    onDays: readonly number[]
    /** Between which times of it, in minutes after midnight, */
    comes: TimeRange
    /** and at least so many minutes from one to the next. */
    apart: number
    /** For how many nights they stay: any of these. */
    nights: TimeRange
    /** How tired they are then, as counted in `tiredness`: they have slept well. */
    tired: TimeRange
    /**
     * How many looks there are for guests: see people.ts in src/render. The last few
     * are `fresh`: nobody has them as the game starts.
     */
    looks: number
    fresh: number
  }>
  /** When guests come down to sit in the lobby for a while: see sitting.ts. */
  lobby: Readonly<{
    /** For how many minutes they sit there. */
    lasts: TimeRange
    /** They are back so many minutes before their evening, or before they go out. */
    backBefore: number
  }>
  /** The coffee that guests fetch in the lobby: see coffee.ts. */
  coffee: Readonly<{
    /** How many poured by players can be about at once, and how wide each is. */
    mostOut: number
    cupSize: Readonly<{ width: number; height: number }>
    /** How likely it is for each guest that they drink none, in percent. */
    none: number
    /** How much they want one, from 0 to this. They go for it from `fetchFrom` on. */
    full: number
    fetchFrom: number
    /** By how much it rises each minute, for each guest at a rate of their own. */
    rises: TimeRange
    /** How high it is as the game starts, */
    atStart: TimeRange
    /** and what is left of it once they have found the machine empty. */
    afterNone: number
    /**
     * Nobody goes for one before `firstFrom` on the first day, or `from` on others, for
     * players to have had the time to make it, nor on any day from `until` on. In
     * minutes after midnight.
     */
    firstFrom: number
    from: number
    until: number
    /** For how many minutes one fills their cup, */
    pours: number
    /** and drinks from it once they sit. */
    lasts: TimeRange
    /** How much less tired a cup makes them, as counted in `tiredness`. */
    wakes: number
    /** One in so many says something nice of it. */
    oneInPraises: number
  }>
  /** The linen of beds: see linen.ts and laundry.ts. */
  linen: Readonly<{
    /** How wide and deep it is as it lies on a floor. */
    size: Readonly<{ width: number; height: number }>
    /** How many sheets and towels there are at first besides those in the rooms. */
    spares: number
    /** For how many minutes the washer runs, */
    washes: number
    /** and the dryer. */
    dries: number
  }>
  /** What a party leaves of somebody: see hangovers.ts. */
  hangover: Readonly<{
    /** How far they walk in a step, in place of `guestSpeed`. */
    speed: number
    /** Until when it lasts, in minutes after midnight. */
    until: number
    /** How tired they still are as they get up, in place of `restedAt`. */
    restedAt: number
    /** How tired they are, asleep, as the game starts. */
    atStart: TimeRange
  }>
  /** Newcomers who shout at each other over a room: see quarrel.ts. */
  quarrel: Readonly<{
    /** How many steps each catches their breath for between two shouts. */
    breathSteps: number
  }>
  /** Whoever comes home from a party, drunk: see singing.ts. */
  singing: Readonly<{
    /** How far they walk in a step, in place of `guestSpeed`. */
    speed: number
    /** How many steps there are between two lines of their song. */
    breathSteps: number
    /** How likely it is to wake each whose door they pass, in percent. */
    wakes: Readonly<Record<NonNullable<Tipsy["voice"]>, number>>
    /** Who has been asked to keep it down begins again later, */
    again: Readonly<{
      /** one in so many, */
      oneIn: number
      /** so many steps after that. */
      after: TimeRange
    }>
    /** How far a song is heard, and how much less one is that is sung softly. */
    heard: HeardFar & Readonly<{ softly: number }>
  }>
  /** What is to be done in the room of who has gone out: see makingUp.ts. */
  makingUp: Readonly<{
    /**
     * How many things lie on its floor besides the towels, on the first day and on
     * those after it: any of these.
     */
    othersLeft: Readonly<Record<"firstDay" | "later", TimeRange>>
  }>
  /** The phone at the front desk, on which guests call: see phone.ts. */
  phone: Readonly<{
    /** Nobody calls before this day, counted from the first, which is 0. */
    fromDay: number
    /** How many guests call on a day: any of these, as likely as another. */
    callsPerDay: TimeRange
    /** Between which times they first do, spread over it, in minutes after midnight. */
    comes: TimeRange
    /** From this time on it rings no more that day. */
    until: number
    /** For how many minutes of the clock it rings. */
    ringMinutes: number
    /** How often a guest tries on a day, */
    tries: number
    /** and how many minutes later they do again. */
    again: TimeRange
    /** Nobody calls who goes out or checks out within so many minutes. */
    freeFor: number
    /** Nor who has called within so many minutes. */
    apart: number
    /** For how many minutes who calls waits for an answer before they hang up. */
    answerWithin: number
    /** From how many minutes after they asked for something it is late. */
    lateAfter: number
    /** How far from the phone someone can go who is on it, in tiles. */
    cordTiles: number
    /**
     * How far its ringing is heard, in tiles, as for `earshot`, and which share of
     * it comes through each shut door on the way.
     */
    heard: HeardFar
  }>
  /** The towels that guests ask for on it: see towels.ts. */
  towel: Readonly<{
    /** How many can be out of the closet at once, lying about or in hand. */
    mostOut: number
    /** How wide and deep one is that lies on a floor, folded. */
    size: Readonly<{ width: number; height: number }>
  }>
  /** A toilet that they say is blocked: how many steps one person works on it. */
  toilet: Readonly<{
    workSteps: number
    /** And on the one that runs over, until all of its water is gone. */
    floodSteps: number
  }>
  /**
   * How many minutes the fire in the lobby burns well once there is wood on it, and
   * how many steps one person takes to put some on: see fire.ts.
   */
  fire: Readonly<{ lasts: number; workSteps: number }>
  /** How many steps one person takes at the fuse box to put the power back: see power.ts. */
  power: Readonly<{
    workSteps: number
    /** How many steps after it went out a guest first shouts about it, */
    firstShout: number
    /** and how many steps are between one shout and the next. */
    shoutEvery: number
  }>
  /**
   * How many steps one person takes to sweep away a cobweb, and after how many minutes it
   * can hang there again: see cobwebs.ts.
   */
  cobweb: Readonly<{ workSteps: number; comesBack: TimeRange }>
  /** How many steps one person takes to repair a floorboard. */
  board: Readonly<{ workSteps: number }>
  /**
   * From how many tiles a guest minds something lying on the floor, and once it has
   * been so near for how many steps: see minding.ts.
   */
  minds: Readonly<{ tiles: number; steps: number }>
  /**
   * After how many steps each time guests look around for cobwebs and broken floorboards,
   * from how many tiles they mind them, and once they have seen some how many times: see
   * shabbiness.ts.
   */
  shabby: Readonly<{ every: number; tiles: number; looks: number }>
  /**
   * How many steps the door of a guest's room can stand open after the last player has
   * gone from it, before it counts as left open: see leftOpen.ts.
   */
  leftOpenSteps: number
  /** How many steps a guest takes to get up from their bed or chair. */
  riseSteps: number
  /**
   * How many minutes of the inn's clock someone whom a player has upset, such as by
   * waking them, takes to calm down once nobody is in their room.
   */
  backToSleepMinutes: number
  /**
   * How many steps it is from when they shout at whoever is in there to when they
   * do again. It must be longer than it takes to say.
   */
  shoutEvery: number
  /** What a guest does about a mouse in their room: see panic.ts. */
  panic: Readonly<{
    /** How near to their door along the hallway a player sets it off, in tiles. */
    passTiles: number
    /** How far they run in a step. */
    speed: number
    /** How many steps they run one way, and how far from their door, in tiles. */
    legSteps: number
    reachTiles: number
    /** How many steps they catch their breath for between two screams. */
    breathSteps: number
    /** For how many minutes of the clock they run about, before they only tremble. */
    lasts: number
    /** How near the mouse may be to their door for them to go in, in tiles, */
    shyTiles: number
    /** and for how many steps they wait for it to go before they dash past it. */
    dashSteps: number
    /**
     * From how many minutes of the clock with the mouse in their room it costs the
     * guest some happiness, and from how many as much again.
     */
    costsAfter: number
    costsMoreAfter: number
    /** Within how many minutes it is to be out for them to be pleased. */
    atOnceMinutes: number
    /** For how many minutes after that nobody who comes in upsets them. */
    thankfulMinutes: number
  }>
  /** How a mouse gets about: see scurrying.ts. Distances are in tiles. */
  mouse: Readonly<{
    /** How far it runs in a step, about on its own, and from a player */
    speed: number
    fleeSpeed: number
    /** How near a player frightens it, if there is no wall between */
    frightTiles: number
    /** How near a guest has to be to see it */
    seenTiles: number
    /** How near one is that it would rather not run past, but does if it has to */
    dodgeTiles: number
    /** How far it runs in one go, about on its own, and from a player at most */
    runs: TimeRange
    fleesTiles: number
    /**
     * How much better it likes a place that is a door nearer to the street, counted as
     * if it were so much further from the players: from a guest's room, which it would
     * rather stay in, and from anywhere else.
     */
    outTiles: Readonly<{ fromRoom: number; fromElsewhere: number }>
    /** How many steps it sits between two runs, and to catch its breath from a player */
    sits: TimeRange
    breath: TimeRange
  }>
  /**
   * How the goose gets about, and what its bite does: see goose.ts and bitten.ts. It
   * goes so far in a step in each mood, and distances are in tiles.
   */
  goose: Readonly<{
    stormSpeed: number
    /** A little more than who walks, and less than who runs */
    speed: number
    chargeSpeed: number
    backSpeed: number
    strutSpeed: number
    leaveSpeed: number
    /** How many steps it honks as it has come in, and once it has bitten somebody */
    honkSteps: number
    boastSteps: number
    /** After how many steps it looks again for who is nearest */
    looksSteps: number
    /** How much nearer players seem to it, and whom it is after already */
    likesPlayers: number
    sticksTo: number
    /** How much further whom it has bitten last does */
    spares: number
    /** How much nearer a guest in the lobby seems before its first bite */
    startsWith: number
    /** How near it gets before it hisses, for how long, and then how far it charges */
    hissTiles: number
    hissSteps: number
    chargeTiles: number
    /** For how many steps it hisses on once it has made up its mind where to charge */
    locksSteps: number
    /** How near its way has to be to a player, and to the guest whom it is after */
    biteTiles: number
    guestTiles: number
    /** For how many steps it stands there after a miss */
    skidSteps: number
    /** How far it backs off after a bite */
    backsOff: number
    /** For how many steps it bangs at a door until that is open */
    bangSteps: number
    /** How far from the front door it doesn't come back */
    goneTiles: number
    /** At which minute of the day it has had enough */
    leavesAt: number
    /** For how many steps a player can do nothing, and is pushed on */
    yelpSteps: number
    pushSteps: number
    /** For how many steps a guest hops, and runs, and is back at the desk after how many */
    hopSteps: number
    runsSteps: number
    hidesSteps: number
  }>
  /**
   * How long a guest stands at the desk for a room they were promised, or to have
   * a complaint settled, before they leave, in minutes of the clock. It must be
   * longer than `longWaitSteps`.
   */
  keptWaitingMinutes: number
  /** How many steps at the desk, in all, are a long wait for a guest. */
  longWaitSteps: number
  /**
   * How far who comes in from the rain walks between one patch of mud in the
   * lobby and the next. It must be at least `guestSpeed`, as they leave no more
   * than one in a step.
   */
  mudEvery: number
  /** How many patches of mud each of them leaves in the lobby. */
  mudPatches: number
  /** The one patch that few of them leave in the hallway as well: see mud.ts. */
  hallMud: Readonly<{
    /** One in so many does. */
    oneIn: number
    /** Where, in percent of their way along it: as likely in one spot as in another. */
    along: TimeRange
  }>
  /** The size of a patch of mud, and where it lies from the guest's feet. */
  mudPatch: Rect
  /**
   * What a guest pays for a night in each room, by the name of its map. The words in
   * src/ui/words.ts name them too.
   */
  roomPrices: Readonly<Record<string, number>>
  /** What moves a guest's happiness, counted in stars: see stays.ts. */
  stars: Readonly<{
    /** What they start from, and a room that was ready keeps. The rest is added. */
    ready: number
    couldChoose: number
    /** Below zero, as are the next. It counts once, however often they did. */
    complained: number
    longWait: number
    /** Somebody came into their room once they had settled in. */
    disturbed: number
    /** Noise of a player woke them. For each time, and instead of the above. */
    woken: number
    /** On top of either, for who had a hangover. It counts once. */
    hungover: number
    /** Somebody who came home singing woke them. It counts once. */
    heardSinging: number
    /** Somebody walked off while they were talking to them. */
    ignored: number
    /** Something lay on a floor where they were: see minding.ts. It counts once. */
    sawLitter: number
    /** They had cobwebs around them for hours: see shabbiness.ts. It counts once. */
    sawCobwebs: number
    /** The same for broken floorboards, on top of that. */
    sawBrokenFloor: number
    /** Players left the door of their room open: see leftOpen.ts. It counts once. */
    doorLeftOpen: number
    /** A mouse in their room, once for each time in `panic` that it was there. */
    mouse: number
    /** It was out again in no time. */
    mouseGoneAtOnce: number
    /** They saw one about in the inn, other than that in their room. It counts once. */
    sawMouse: number
    /** The goose has bitten them. */
    gooseBit: number
    /** What they asked for came late, or not at all. It counts once. */
    lateWish: number
    /** They came for a coffee, and there was none. It counts once. */
    noCoffee: number
    /** Their room was made up while they were out, or their bed wasn't. Once each. */
    madeUp: number
    notMadeUp: number
    /** However it went, it is never worth less or more than these. */
    least: number
    most: number
  }>
  /** From what happiness on a guest is happy, and up to what they are unhappy. */
  feelings: Readonly<{ happyFrom: number; unhappyTo: number }>
  /**
   * How many steps a sentence that a guest says stays, and how many more for
   * each of its characters, which type out at that pace: see src/ui/saying.ts.
   */
  sentence: Readonly<{ steps: number; stepsPerCharacter: number }>
  /** How many steps a player's answer stays over their head. */
  answerSteps: number
  /**
   * From what time of day on something kind that a player says fits the
   * morning, the afternoon and the evening. Past midnight it is night, until the
   * morning: see kindWords.ts.
   */
  kindWords: Readonly<{
    morningFrom: number
    afternoonFrom: number
    eveningFrom: number
  }>
  /**
   * How many steps after a player answers a guest the guest begins to reply,
   * so as not to talk over them.
   */
  replySteps: number
  /**
   * How far what someone says is heard, in tiles: all of it up to `allTiles`
   * away, less and less further, and nothing from `noneTiles`. See `heardAt`.
   */
  earshot: Readonly<{ allTiles: number; noneTiles: number }>
  /**
   * The same for what is shouted. That is heard through a shut door as well, in
   * the room right behind it: only `throughDoor` of it, from 0 to 1.
   */
  shoutEarshot: Readonly<{
    allTiles: number
    noneTiles: number
    throughDoor: number
  }>
  /** The same for an alarm: that is shouted along the hallway, to be heard. */
  alarmEarshot: Readonly<{ allTiles: number; noneTiles: number }>
  /**
   * For how many steps the report can't be closed at first, so that a press that
   * was meant for something else doesn't.
   */
  closeSteps: number
  /** What there is to pay for the inn, each day: see money.ts. */
  mortgage: Readonly<{ perDay: number }>
  /** Sally, who cleans: see maid.ts. */
  maid: Readonly<{
    /** What she is paid for a day, and the first on which she comes */
    wage: number
    firstDay: number
    /** When she comes in, and when she goes, in minutes after midnight */
    comes: TimeRange
    goes: TimeRange
    /** How far she walks in a step */
    speed: number
    /** How many times as long as others she takes to make a bed or mop up mud */
    slowness: number
    /** How many steps anything else takes her that others do with a tap */
    tapSteps: number
    /**
     * How many minutes before she goes she begins no other room any more, nor stops to
     * smoke in the middle of one
     */
    windsDown: number
    /** How many minutes she smokes each time */
    smokes: TimeRange
    /** How often she stops to smoke after a part of a room, out of 100 */
    stopsPercent: number
  }>
  /** What each thing in the shop costs, and does. */
  shop: Readonly<{
    /** For walking and running */
    runningShoes: Readonly<{ price: number; percentFaster: number }>
  }>
  /** How the report on a day is revealed before that: see ceremony.ts. */
  ceremony: Readonly<{
    /** How many steps it has to come into view, before the first guest */
    comesSteps: number
    /** How many each guest gets, and all of them at most: more go by faster */
    guestSteps: number
    guestsSteps: number
    /** When their first star comes, and each after it, as a share of their steps */
    firstStar: number
    nextStar: number
    /** How long the money counts up for */
    countSteps: number
  }>
  /** How many steps a day and night take. */
  stepsPerDay: number
  daysPerSeason: number
  /** When the game starts, in minutes after midnight. */
  startMinute: number
  /** The day of the first season that the game starts on, from 1. */
  startDay: number
  /** When it starts to get dark and is light again, in minutes after midnight. */
  nightStart: number
  nightEnd: number
  /** How many minutes it takes to get dark, and then light. Above 0. */
  nightFade: number
  /** The opening scene: see scene.ts. */
  scene: Readonly<{
    /** How many steps each of its parts takes. */
    steps: Readonly<Record<ScenePart, number>>
    /** How many steps there are from the second ring of the bell to the third. */
    ringsApart: number
    /** How many steps before the first thunder its lightning is. */
    clapAfter: number
  }>
  /** When each thing goes wrong on the first day, in minutes after midnight: see firstDay.ts. */
  firstDay: Readonly<{
    /** The wind, from now on, as soon as a player is in the lobby, */
    wind: number
    /** and by now also if guests are in the doorway, or something else is still wrong. */
    windBy: number
    /** How many steps it rises for before the door flies open. */
    gustSteps: number
    /** How many steps apart gusts are for as long as the door is open, */
    gustEvery: number
    /** and when it dies down by itself. */
    windOver: number
    /** By now those who come in by day are there, whatever else is still wrong: see `arrivals`. */
    crowdBy: number
    /** The power goes out from now on, once all that was wrong before is dealt with, */
    powerOut: number
    /** and by now even if it isn't. */
    powerBy: number
    /**
     * From now on any number of things may go wrong at once, and before at most two. Then
     * all does, see pileUp.ts, as soon as somebody is in the lobby,
     */
    pileUp: number
    /** and by now also if nobody is. */
    pileUpBy: number
    /** So many steps after the goose a toilet runs over, and the mouse is back. */
    toiletAfter: number
    mouseAfter: number
    /** How many steps are between two shouts about the toilet. */
    floodShoutEvery: number
    /** From now on nothing new goes wrong, and all is quiet once nothing is wrong. */
    quiet: number
  }>
  /** The ending of the first day: see ending.ts. */
  ending: Readonly<{
    /** When it begins, in minutes after midnight. */
    from: number
    /** How many steps each of its parts takes, but for the wait at the desk. */
    steps: Readonly<Record<Exclude<EndingPart, "asks">, number>>
    /**
     * How many steps they wait there for their key until they help themselves to it: with
     * no answer, and from when they have had one.
     */
    waits: Readonly<{ unanswered: number; answered: number }>
    /** How they ring meanwhile, each from so many steps after they have begun to, */
    rings: readonly (Ringing & Readonly<{ from: number }>)[]
    /** and how many steps after an answer they begin again. */
    ringsAgainAfter: number
  }>
  /** The children in it, who are only drawn: see children.ts. */
  children: Readonly<{
    count: number
    /** So many steps from one to the next as they pour in. */
    apart: number
    /** How fast they run at first, in tiles a second, and how much faster each second. */
    speed: number
    faster: number
    /** They run no faster than this. */
    most: number
  }>
  /** When the children leave the morning after, in minutes after midnight: see morningAfter.ts. */
  morningAfter: Readonly<{ leaves: number }>
  /**
   * How frantic each moment of the first day is, from 0 to 1, which its music goes
   * by: see frenzy.ts.
   */
  frenzy: Readonly<{
    /** Once a player has seen the walk-in at the desk, */
    guestSeen: number
    /** While there is a mouse about, */
    mouseLoose: number
    /** and once it is gone. */
    mouseGone: number
    /** While the mud lies about that the wind has blown in, */
    windy: number
    /** and once it is swept up. */
    windSwept: number
    /** While those who come in by day want a room, */
    crowd: number
    /** and once each has one, or has left. */
    crowdGone: number
    /** While the power is out, */
    powerOut: number
    /** and once it is back. */
    powerBack: number
    /** While the goose is about, */
    goose: number
    /** and once it is gone. */
    gooseGone: number
    /** In the evening, once nothing is wrong any more. */
    quiet: number
  }>
  /** The storm of the first day: see storm.ts. */
  storm: Readonly<{
    /**
     * When it starts to clear and when it is over, in minutes after the game's
     * first midnight. More than a day of them is in the night after.
     */
    clearsFrom: number
    over: number
    /**
     * Lightning at set moments of play, in order. After it, it strikes by chance.
     */
    firstStrikes: readonly Strike[]
    /** A whole number that all the chance in it comes from. */
    seed: number
  }>
}>

export const CONFIG: Config = {
  // 100 to a px, as below, and 32 px to a tile
  unitsPerTile: 3200,
  stepsPerSecond: 20,
  // 120 px a second
  playerSpeed: 600,
  // 192 px a second for 5 seconds, and then 2.5 to catch one's breath
  running: { speed: 960, steps: 100, puffSteps: 50 },
  // 16 px
  playerHalfSize: 1600,
  // 32 px
  reach: 3200,
  // 64 px
  closeReach: 6400,
  // 2 seconds
  mudWorkSteps: 40,
  binHolds: 3,
  // 24 by 20 px
  bagSize: { width: 2400, height: 2000 },
  canHolds: 8,
  // A tile wide
  bigBagSize: { width: 3200, height: 2800 },
  // A quarter of a second
  tapSteps: 5,
  // 32 px
  guestSize: 3200,
  // 80 px a second
  guestSpeed: 400,
  // 3.6 seconds, so that two can just make up a room in time
  inspectSteps: 72,
  // 30 minutes of the clock are about 19 seconds
  personalities: {
    easygoing: { patience: 45, impatientAt: 25, angryAt: 38, snub: 3 },
    ordinary: { patience: 30, impatientAt: 15, angryAt: 23, snub: 5 },
    hurried: { patience: 20, impatientAt: 8, angryAt: 14, snub: 6 },
  },
  // 4 seconds
  callEvery: 80,
  // 6 seconds, so first 12 seconds into play, and 0.7
  impatientBell: { every: 120, dings: 2, apart: 14 },
  // Further than they start talking from, and near enough to be made out
  callTiles: 6,
  // Near enough to be heard well, and read before they are gone
  passTiles: 4,
  // 10 AM and 9 PM. By day nobody is this tired who has slept well.
  clues: {
    ...{ earlyUntil: 10 * 60, lateFrom: 21 * 60 },
    ...{ tiredFrom: 80_000, coopedFrom: 70_000 },
  },
  // Going in and shutting the door wakes them about every other time. Running is
  // as loud as a door for each second of it: 33% as well.
  noise: { door: 33, runStep: 2 },
  // In bed about an hour after their evening begins, and up around 6, 7, 9 and 10
  // AM. Most sleep for 7 to 9 hours.
  traits: {
    earlyBird: {
      evening: 20 * 60 + 15,
      ...{ rises: { from: 57, to: 76 }, falls: { from: 160, to: 186 } },
      atStart: { from: 11_000, to: 20_000 },
    },
    ordinary: {
      evening: 21 * 60 + 50,
      ...{ rises: { from: 57, to: 79 }, falls: { from: 160, to: 201 } },
      atStart: { from: 20_000, to: 36_000 },
    },
    nightOwl: {
      evening: 23 * 60 + 50,
      ...{ rises: { from: 57, to: 79 }, falls: { from: 160, to: 201 } },
      atStart: { from: 36_000, to: 52_000 },
    },
    partyAnimal: {
      evening: 24 * 60 + 50,
      ...{ rises: { from: 57, to: 79 }, falls: { from: 160, to: 201 } },
      atStart: { from: 47_000, to: 63_000 },
    },
  },
  purposes: {
    // Out from 8:15 to 8:45 AM, and at the front door from about 6:10 PM to 7
    work: {
      ...{ onWeekdays: true, atLatest: 14 * 60 },
      leaves: { from: 8 * 60 + 15, to: 8 * 60 + 45 },
      until: { from: 18 * 60 + 5, to: 18 * 60 + 50 },
    },
    // From 9 to 11:30 AM, until 7 to 10 PM
    vacation: {
      atLatest: 15 * 60,
      leaves: { from: 9 * 60, to: 11 * 60 + 30 },
      until: { from: 19 * 60, to: 22 * 60 },
    },
    // From 8 to 10 PM, and at the front door from about 1 to 3 AM
    party: {
      atLatest: 23 * 60,
      leaves: { from: 20 * 60, to: 22 * 60 },
      until: { from: 25 * 60, to: 26 * 60 + 50 },
    },
    // Once a day at most, for 1 to 3 hours
    rest: {
      atLatest: 17 * 60,
      leaves: { from: 10 * 60, to: 15 * 60 },
      lasts: { from: 60, to: 3 * 60 },
    },
  },
  // Down from 8:30 to 9:30 AM until 4 to 6 PM, with one break or two
  worksHere: {
    percent: 50,
    hours: {
      atLatest: 14 * 60,
      leaves: { from: 8 * 60 + 30, to: 9 * 60 + 30 },
      until: { from: 16 * 60, to: 18 * 60 },
    },
    atOnce: 2,
    ...{ works: { from: 120, to: 180 }, breaks: { from: 20, to: 41 } },
  },
  // 1000 to a percent. A night takes about 8 hours, and half an hour more for
  // somebody who has been up all of the last one.
  tiredness: {
    ...{ full: 100_000, bedFrom: 95_000, byDay: 90_000 },
    // An hour or so before they would get up
    ...{ restedAt: 10_000, nearlyRestedAt: 20_000 },
    // After less than two hours or so of sleep
    sleepsThrough: 75_000,
    ...{ evening: 300, sleptBadly: { from: 0, to: 8_000 } },
  },
  // 4 AM, and 6 to 8 AM
  newDay: 4 * 60,
  // From 8 PM to 6 AM, which then takes 4 seconds
  bedtime: { from: 20 * 60, wakeAt: 6 * 60, nightSteps: 100 },
  wakeToCheckOut: { from: 6 * 60, to: 8 * 60 },
  // From 8 to 10:45 AM, which are 100 seconds, and by 11. 20 minutes are 12 seconds,
  // so that of a full inn, 5 guests, each still finds a time.
  checkOut: { from: 8 * 60, to: 10 * 60 + 45, until: 11 * 60, apart: 20 },
  // 13 to 38 seconds, 1 to 2 minutes, and about 1: most of the day at the desk
  byDay: {
    readFirst: { from: 20, to: 60 },
    work: { from: 100, to: 180 },
    read: { from: 60, to: 90 },
  },
  // The way back to the furthest room takes 45 minutes of the 90.
  outings: { homeBefore: 90, atLeast: 60, again: 15 },
  // 1000 to a percent. By day they go after 90 to 140 minutes, and after 3 hours at the
  // latest. From 6 to 9 PM it is about an hour. An hour away from it is enough.
  restless: {
    ...{ full: 100_000, goFrom: 80_000, rises: { from: 180, to: 480 } },
    byDay: { from: 7 * 60, to: 21 * 60, adds: 400 },
    evening: { from: 18 * 60, to: 21 * 60, adds: 500 },
    falls: 1_500,
  },
  // From 1 to 5 PM, up since 7 AM to 9 or so. 45 minutes are 28 seconds.
  arrivals: {
    // All three at once, just over a second apart
    onDays: [3],
    ...{ comes: { from: 13 * 60 + 30, to: 13 * 60 + 38 }, apart: 2 },
    ...{ nights: { from: 1, to: 4 }, tired: { from: 32_000, to: 50_000 } },
    ...{ looks: 9, fresh: 4 },
  },
  // For 19 to 56 seconds
  lobby: { lasts: { from: 30, to: 90 }, backBefore: 15 },
  // 1000 to a percent. After a cup they want another in 6 to 12 hours, and any
  // morning. Who found none looks again after about an hour or more.
  coffee: {
    ...{ none: 20, full: 100_000, fetchFrom: 80_000 },
    // 8 by 8 px
    ...{ mostOut: 3, cupSize: { width: 800, height: 800 } },
    ...{
      rises: { from: 110, to: 230 },
      atStart: { from: 70_000, to: 100_000 },
    },
    afterNone: 70_000,
    // 10 AM, 7:30 AM and 5 PM. Players get up at 6.
    ...{ firstFrom: 10 * 60, from: 7 * 60 + 30, until: 17 * 60 },
    // 3 seconds, and 9 to 19
    ...{ pours: 5, lasts: { from: 15, to: 31 } },
    // 4%, which is about 11 minutes of the evening
    ...{ wakes: 4_000, oneInPraises: 3 },
  },
  // 56 px a second, until 4 PM. They have been in bed since 1 to 3 AM or so.
  hangover: {
    ...{ speed: 280, until: 16 * 60, restedAt: 0 },
    atStart: { from: 52_000, to: 72_000 },
  },
  // A fifth of a second
  quarrel: { breathSteps: 4 },
  // 64 px a second, half a second, and 4 to 8 seconds
  singing: {
    ...{ speed: 320, breathSteps: 10 },
    wakes: { loudly: 35, softly: 10 },
    again: { oneIn: 3, after: { from: 80, to: 160 } },
    // From the end of the hallway to the lobby, and through the manager's door
    heard: { allTiles: 10, noneTiles: 60, throughDoor: 0.6, softly: 0.4 },
  },
  // One or two on the first day, which has much else to do, and then two or three
  makingUp: {
    othersLeft: { firstDay: { from: 1, to: 3 }, later: { from: 2, to: 4 } },
  },
  // Four to six on a day, and one guest again after 75 seconds at the earliest. It
  // rings for 28 seconds, for who is in the furthest room to walk to it, and again
  // 19 to 38 later.
  phone: {
    // Enough goes wrong on the first
    fromDay: 1,
    callsPerDay: { from: 4, to: 7 },
    comes: { from: 8 * 60, to: 20 * 60 },
    until: 21 * 60,
    apart: 120,
    ringMinutes: 45,
    tries: 3,
    again: { from: 30, to: 60 },
    freeFor: 120,
    answerWithin: 60,
    // 75 seconds
    lateAfter: 120,
    cordTiles: 3,
    // The furthest bed is 55 tiles away, behind two doors.
    heard: { allTiles: 10, noneTiles: 120, throughDoor: 0.7 },
  },
  // 20 by 14 px
  // 24 by 18 px. Two hours are 75 seconds.
  linen: {
    ...{ size: { width: 2400, height: 1800 }, spares: 2 },
    ...{ washes: 120, dries: 60 },
  },
  towel: { mostOut: 8, size: { width: 2000, height: 1400 } },
  // 4 seconds
  toilet: { workSteps: 80, floodSteps: 120 },
  // A bit less than two minutes of play, and 3 seconds
  fire: { lasts: 180, workSteps: 60 },
  // 3.5 seconds, and a shout out of the black, see blackout.ts, and then every 6
  power: { workSteps: 70, firstShout: 70, shoutEvery: 120 },
  // 1.5 seconds, as there are many, and a day or two
  cobweb: { workSteps: 30, comesBack: { from: 24 * 60, to: 48 * 60 } },
  // 3 seconds, as it is good for ever after
  board: { workSteps: 60 },
  // 2 seconds
  minds: { tiles: 5, steps: 40 },
  // 4 minutes of the game, 60 times: 4 hours in all
  shabby: { every: 50, tiles: 4, looks: 60 },
  // 8 seconds: time to turn round and shut it, also over a slow connection
  leftOpenSteps: 160,
  // 1.4 seconds
  riseSteps: 28,
  // About 6 seconds
  backToSleepMinutes: 10,
  // 8 seconds
  shoutEvery: 160,
  panic: {
    // 160 px a second, twice as fast as guests walk
    ...{ passTiles: 1, speed: 800 },
    // 1.5 seconds, and half a second
    ...{ legSteps: 30, reachTiles: 7, breathSteps: 10 },
    // 38 seconds
    lasts: 60,
    // 7 seconds
    ...{ shyTiles: 3, dashSteps: 140 },
    // 28 seconds, and 94
    ...{ costsAfter: 45, costsMoreAfter: 150 },
    // 19 seconds each
    ...{ atOnceMinutes: 30, thankfulMinutes: 30 },
  },
  // 140 px a second and 220, which is faster than anybody runs, but only for a moment
  mouse: {
    ...{ speed: 700, fleeSpeed: 1100, frightTiles: 3, dodgeTiles: 1.5 },
    seenTiles: 5,
    ...{ runs: { from: 2, to: 6 }, fleesTiles: 6 },
    outTiles: { fromRoom: -1, fromElsewhere: 5 },
    // 0.5 to 2 seconds, and about half a second
    ...{ sits: { from: 10, to: 40 }, breath: { from: 6, to: 14 } },
  },
  goose: {
    // 220 px a second, 138 and 360, and slowly again
    ...{ stormSpeed: 1100, speed: 690, chargeSpeed: 1800 },
    ...{ backSpeed: 500, strutSpeed: 500, leaveSpeed: 1400 },
    // 0.7 seconds, and 3
    ...{ honkSteps: 14, boastSteps: 60, looksSteps: 10 },
    ...{ likesPlayers: 10, sticksTo: 2, spares: 6, startsWith: 40 },
    // Nearly a second
    ...{ hissTiles: 3, hissSteps: 18, locksSteps: 6, chargeTiles: 10 },
    ...{ biteTiles: 0.7, guestTiles: 1.5, skidSteps: 36, backsOff: 5 },
    // 4 seconds
    ...{ bangSteps: 80, goneTiles: 6 },
    leavesAt: 19 * 60 + 15,
    // A bit more than a second
    ...{ yelpSteps: 24, pushSteps: 8 },
    // 0.8 seconds, 10, and 5
    ...{ hopSteps: 16, runsSteps: 200, hidesSteps: 100 },
  },
  // 2 minutes. Chasing the mouse and making up Room 5 first takes 70 seconds without
  // a pause, and 100 for someone new who stops to think all the time.
  longWaitSteps: 2400,
  // 2.5 minutes: a bit over twice those 70 seconds
  keptWaitingMinutes: 240,
  // 60 px, so about 9 tiles in all
  mudEvery: 6000,
  mudPatches: 4,
  hallMud: { oneIn: 8, along: { from: 10, to: 90 } },
  // 24 by 12 px
  mudPatch: { x: -1200, y: -800, width: 2400, height: 1200 },
  // Room 1 is the master bedroom
  mortgage: { perDay: 100 },
  // She misses the first day.
  maid: {
    ...{ wage: 30, firstDay: 1 },
    // She is due at 9 AM, and to stay until 4 PM.
    comes: { from: 9 * 60 + 30, to: 10 * 60 + 30 },
    goes: { from: 14 * 60, to: 15 * 60 },
    // 60 px a second, half as fast as a player
    speed: 300,
    slowness: 3,
    tapSteps: 25,
    windsDown: 90,
    smokes: { from: 30, to: 46 },
    stopsPercent: 10,
  },
  shop: { runningShoes: { price: 200, percentFaster: 15 } },
  roomPrices: {
    ...{ "room-1": 90, "room-2": 50, "room-3": 50 },
    ...{ "room-4": 50, "room-5": 50 },
  },
  stars: {
    ...{
      ready: 4,
      couldChoose: 1,
      complained: -2,
      longWait: -1,
      disturbed: -1,
      woken: -2,
      hungover: -1,
      heardSinging: -1,
      ignored: -1,
      sawLitter: -1,
      sawCobwebs: -1,
      sawBrokenFloor: -1,
      doorLeftOpen: -1,
      mouse: -1,
      mouseGoneAtOnce: 1,
      sawMouse: -1,
      gooseBit: -1,
      lateWish: -1,
      noCoffee: -1,
      madeUp: 1,
      notMadeUp: -1,
    },
    ...{ least: 1, most: 5 },
  },
  // Simply a room that was ready makes them happy.
  feelings: { happyFrom: 4, unhappyTo: 2 },
  // A second, and 35 ms a character: about 2.5 seconds for a long one
  sentence: { steps: 20, stepsPerCharacter: 0.7 },
  // 2.5 seconds: the longest answer types out in under 2, and can still be read
  answerSteps: 50,
  // 5 AM, noon and 6 PM
  kindWords: {
    morningFrom: 5 * 60,
    afternoonFrom: 12 * 60,
    eveningFrom: 18 * 60,
  },
  // 1.5 seconds: most answers have typed out by then
  replySteps: 30,
  earshot: { allTiles: 3, noneTiles: 8 },
  // From any bed to in front of the room's door in the hallway, 11 tiles at most
  // And softer through it, but clear to read
  shoutEarshot: { allTiles: 12, noneTiles: 17, throughDoor: 0.6 },
  // From the door of Room 3 still clear at that of Room 5, 17 tiles away
  alarmEarshot: { allTiles: 15, noneTiles: 22 },
  // 0.7 seconds
  closeSteps: 14,
  // 5 seconds with two guests, and 11 with a full inn
  ceremony: {
    ...{ comesSteps: 16, guestSteps: 28, guestsSteps: 168 },
    ...{ firstStar: 0.3, nextStar: 0.12 },
    countSteps: 26,
  },
  // 15 minutes
  stepsPerDay: 18000,
  daysPerSeason: 31,
  // 5:32 AM on Spring 13, a Friday
  startMinute: 5 * 60 + 32,
  startDay: 13,
  // 8 PM to 5 AM, with an hour to get dark and an hour to get light
  nightStart: 20 * 60,
  nightEnd: 5 * 60,
  nightFade: 60,
  // 23.5 seconds in all
  scene: {
    steps: {
      bell: 40,
      thunder: 50,
      moreBells: 30,
      dark: 30,
      // Its thunder comes as it ends: 1 second
      lightning: 20,
      secondThunder: 30,
      shout: 30,
      // 7.5 seconds, to read it in either language, also slowly
      texts: 150,
      getUp: 30,
    },
    // 0.7 seconds: someone is getting impatient
    ringsApart: 14,
    // 0.6 seconds, so it is right outside
    clapAfter: 12,
  },
  firstDay: {
    // It is over before the crowd comes: see arrivals. It rises for 1.6 seconds.
    ...{ wind: 11 * 60 + 30, windBy: 13 * 60, gustSteps: 32 },
    // Every 8 seconds
    ...{ gustEvery: 160, windOver: 15 * 60 },
    crowdBy: 14 * 60 + 30,
    ...{ powerOut: 15 * 60 + 30, powerBy: 16 * 60 + 15 },
    ...{ pileUp: 17 * 60, pileUpBy: 17 * 60 + 30, quiet: 19 * 60 + 15 },
    // As the goose has bitten somebody, 5 seconds on, and then after 6 more
    ...{ toiletAfter: 100, mouseAfter: 220, floodShoutEvery: 160 },
  },
  // 36 seconds in all, an hour of the inn's
  ending: {
    from: 20 * 60,
    steps: {
      headlights: 50,
      comesIn: 95,
      // Also when nothing is said, as if they had a look at the key
      looks: 40,
      getsKids: 50,
      goesOut: 80,
      // Two beats
      quiet: 30,
      // Down the hallway, with time for three guests to look out one after another
      children: 330,
      // A breath. The music goes on right after it, for the title to be its end:
      black: 3,
      // three beats of it, and five, of 0.4 seconds, and there the last blow rings.
      word1: 24,
      word2: 40,
      word3: 100,
    },
    // 75 seconds, and 40 to fetch the key
    waits: { unanswered: 1500, answered: 800 },
    // Every 8 seconds, and then every 5.5 and every 4
    rings: [
      { from: 0, every: 160, dings: 4, apart: 4 },
      { from: 480, every: 110, dings: 6, apart: 4 },
      { from: 920, every: 80, dings: 9, apart: 4 },
    ],
    ringsAgainAfter: 200,
  },
  // All are in after 3.5 seconds. A player walks at 3.75 tiles a second, and runs faster.
  children: { count: 42, apart: 1.6, speed: 3.8, faster: 0.8, most: 13 },
  // It takes them more than half an hour, some 28 seconds, and they are out by 9 AM.
  morningAfter: { leaves: 8 * 60 + 10 },
  frenzy: {
    guestSeen: 0.1,
    mouseLoose: 0.5,
    mouseGone: 0.25,
    windy: 0.5,
    windSwept: 0.35,
    crowd: 0.6,
    crowdGone: 0.4,
    powerOut: 0.7,
    powerBack: 0.45,
    goose: 0.85,
    gooseGone: 0.5,
    // The strings, and hardly more
    quiet: 0.05,
  },
  storm: {
    // From the end of the first day, over 11 minutes of play in, to 4:30 AM: just
    // before it gets light, about 3 minutes later
    clearsFrom: 24 * 60,
    over: 28 * 60 + 30,
    // None: the opening scene has its own, and chance leaves 13 seconds after it
    firstStrikes: [],
    // A near one first, some near ones all day, and only far ones by the end
    seed: 2610,
  },
}
