import type { ScenePart } from "./scene"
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

/** From one time to just before another, or from so many minutes to so many. */
export type TimeRange = Readonly<{ from: number; to: number }>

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
  /** How many steps one person takes to clean a patch of mud. */
  mudWorkSteps: number
  /** How many things a trash can holds. */
  binHolds: number
  /** How wide and deep a bag of rubbish is, taken out of a can. */
  bagSize: Readonly<{ width: number; height: number }>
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
  /** How near somebody must be for a guest to call out to them, in tiles. */
  callTiles: number
  /**
   * How likely noise in the room of someone asleep is to wake them, in percent: a
   * player who opens or shuts a door of it, or runs there, for each step of that.
   */
  noise: Readonly<{ door: number; runStep: number }>
  /**
   * Between which times of day guests go to sleep and wake, in minutes after
   * midnight: each at one of their own, drawn anew every day. Before noon they
   * wake, and at midnight at the latest they sleep. The walk-in sleeps late on
   * the first day, after a night in the storm.
   */
  sleep: Readonly<Record<"bed" | "wake" | "wakeLate", TimeRange>>
  /**
   * For how many minutes of the inn's clock a guest who is awake in their room
   * goes on with one thing: reading in bed once they wake, working at the desk,
   * and then reading in bed again. Each time is drawn anew.
   */
  byDay: Readonly<Record<"readFirst" | "work" | "read", TimeRange>>
  /** How many steps a guest takes to get up from their bed or chair. */
  riseSteps: number
  /**
   * How many minutes of the inn's clock someone who was woken lies awake once no
   * player is in their room.
   */
  backToSleepMinutes: number
  /**
   * How many steps it is from when they shout at whoever is in there to when they
   * do again. It must be longer than it takes to say.
   */
  shoutEvery: number
  /** How many steps at the desk, in all, are a long wait for a guest. */
  longWaitSteps: number
  /**
   * How far a wet guest walks between one patch of mud and the next. It must be
   * at least `guestSpeed`, as they leave no more than one in a step.
   */
  mudEvery: number
  /** The size of a patch of mud, and where it lies from the guest's feet. */
  mudPatch: Rect
  /**
   * What a guest pays for each room, by the name of its map. The words in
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
    /** Somebody walked off while they were talking to them. */
    ignored: number
    /** For a bag of rubbish lying where they were. */
    sawBag: number
    /** However it went, it is never worth less or more than these. */
    least: number
    most: number
  }>
  /**
   * How many steps a sentence that a guest says stays, and how many more for
   * each of its characters, which type out at that pace: see src/ui/saying.ts.
   */
  sentence: Readonly<{ steps: number; stepsPerCharacter: number }>
  /** How many steps a player's answer stays over their head. */
  answerSteps: number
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
  /** For how many steps all must be done and quiet before the report comes. */
  reportSteps: number
  /**
   * For how many steps the report can't be closed at first, so that a press that
   * was meant for something else doesn't.
   */
  closeSteps: number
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
  // 2 seconds
  mudWorkSteps: 40,
  binHolds: 3,
  // 24 by 20 px
  bagSize: { width: 2400, height: 2000 },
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
  // Further than they start talking from, and near enough to be made out
  callTiles: 6,
  // Going in and shutting the door wakes them about every other time. Running is
  // as loud as a door for each second of it: 33% as well.
  noise: { door: 33, runStep: 2 },
  // 9 PM to midnight, 6 to 11 AM, and 11 AM to noon
  sleep: {
    bed: { from: 21 * 60, to: 24 * 60 },
    wake: { from: 6 * 60, to: 11 * 60 },
    wakeLate: { from: 11 * 60, to: 12 * 60 },
  },
  // 13 to 38 seconds, 1 to 2 minutes, and about 1: most of the day at the desk
  byDay: {
    readFirst: { from: 20, to: 60 },
    work: { from: 100, to: 180 },
    read: { from: 60, to: 90 },
  },
  // 1.4 seconds
  riseSteps: 28,
  // About 6 seconds
  backToSleepMinutes: 10,
  // 8 seconds
  shoutEvery: 160,
  // 90 seconds. Making up Room 5 first takes 53 without a pause, and under 90 for
  // someone new who looks around and stops to think all the time.
  longWaitSteps: 1800,
  // 40 px
  mudEvery: 4000,
  // 24 by 12 px
  mudPatch: { x: -1200, y: -800, width: 2400, height: 1200 },
  // Room 1 is the master bedroom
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
      ignored: -1,
      sawBag: -1,
    },
    ...{ least: 1, most: 5 },
  },
  // A second, and 35 ms a character: about 2.5 seconds for a long one
  sentence: { steps: 20, stepsPerCharacter: 0.7 },
  // 2.5 seconds: the longest answer types out in under 2, and can still be read
  answerSteps: 50,
  // 1.5 seconds: most answers have typed out by then
  replySteps: 30,
  earshot: { allTiles: 3, noneTiles: 8 },
  // From any bed to in front of the room's door in the hallway, 11 tiles at most
  // And softer through it, but clear to read
  shoutEarshot: { allTiles: 12, noneTiles: 17, throughDoor: 0.6 },
  // A second and a half
  reportSteps: 30,
  // 0.7 seconds
  closeSteps: 14,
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
