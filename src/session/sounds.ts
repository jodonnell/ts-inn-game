import { moneyOf } from "@/src/sim/money"
import { isNight } from "@/src/sim/bedtime"
import { ceremonyOf, paidOn } from "@/src/sim/ceremony"
import { CONFIG, type Config } from "@/src/sim/config"
import { playStepAt } from "@/src/sim/clock"
import {
  endingAt,
  endingStartOf,
  isCutToBlack,
  TITLE,
  type EndingPart,
} from "@/src/sim/ending"
import { watchedAt } from "@/src/sim/lookingOut"
import { childrenLeftAt, leavingOf, sighOf } from "@/src/sim/morningAfter"
import { asSeen } from "@/src/sim/uproar"
import { doorOf, roomsInView } from "@/src/sim/doors"
import { jobsIn, toiletOf, workOn, type Job } from "@/src/sim/jobs"
import { litterIn } from "@/src/sim/litter"
import { floodIn } from "@/src/sim/flood"
import { isFleeing, isLoose } from "@/src/sim/mice"
import { isLooseGoose } from "@/src/sim/goose"
import { frontDoorOf } from "@/src/sim/visitor"
import { hearsBell } from "@/src/sim/opening"
import { ringHeardAt } from "@/src/sim/phone"
import { gustSince } from "@/src/sim/wind"
import { sceneRings, sceneStrikes, sceneTexts } from "@/src/sim/scene"
import type { GameState } from "@/src/sim/state"
import {
  nearnessOf,
  stormStrengthAt,
  strikesOf,
  type Strike,
} from "@/src/sim/storm"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { blackoutOf } from "@/src/sim/blackout"
import { strikesWith } from "@/src/sim/lightning"
import { isPowerOut } from "@/src/sim/power"
import { birdBetween, outdoorsAt } from "./outdoors"
import { isBellRung } from "./bell"
import { SNORES_EVERY } from "@/src/sim/morningPlan"

/**
 * What can be heard in the inn. A voice is said a syllable at a time, and a tune
 * hummed or sung a note at a time.
 */
export type Sound =
  | "bell"
  | "thunderclap"
  | "rumble"
  | "buzz"
  | "rustle"
  | "unlatch"
  | "latch"
  | "slam"
  | "squeak"
  | "patter"
  | "goose"
  | "chomp"
  | "yelp"
  | "birds"
  | "voice"
  | "hum"
  | "song"
  | "register"
  | "gust"
  | "powerOut"
  | "lastLamp"
  | "powerOn"
  | "bus"
  | "drain"
  | "childrenBurst"
  | "children"
  | "snore"
  | "sigh"
  | "titleRise"
  | "title"

/**
 * How a sound is played, each as a share of its usual: `loudness`, up to 1, and
 * `pitch`. Of one with several parts, `syllable` is which.
 */
export type HowHeard = Readonly<{
  loudness: number
  pitch?: number
  syllable?: number
}>

/** From strikes at least this near, thunder cracks before it rolls. */
const CRACKS = 0.5
/** A door is heard through walls from as near as this, in tiles. */
const HEARS_DOORS_WITHIN = 4
/** A mouse is as loud as it can be from within the first, in tiles, and silent from the other. */
const HEARS_MICE = { loud: 2, silent: 9 }
/** How many steps its feet patter for, and then again as it runs on. */
export const PATTER_EVERY = 6
/** The goose is loud, and through walls it is only so much of that. */
const HEARS_GOOSE = { loud: 4, silent: 18, throughWalls: 0.3 }
/** It honks as often as its beak opens in the picture, in seconds: see gooseMoves.ts. */
export const HONK_EVERY = 0.72
/**
 * So is the water of a toilet that has run over, which is this much softer by the time
 * it is nearly gone. It gurgles down if so little of it was left before, of 1.
 */
const HEARS_FLOOD = { loud: 3, silent: 16, throughWalls: 0.35 }
const FLOOD_SOFTENS = 0.5
const LAST_OF_FLOOD = 0.25
/** How many steps are between two bangs at a door. */
const BANGS_EVERY = 10
/**
 * The calls in assets/sfx/goose.wav, in milliseconds: three honks, a pair and three in a
 * row, a long one, and a long hiss and a sudden one.
 */
export const GOOSE_CALLS: readonly Readonly<{ at: number; length: number }>[] =
  [
    ...[
      { at: 0, length: 420 },
      { at: 1000, length: 320 },
      { at: 2000, length: 550 },
    ],
    ...[
      { at: 3000, length: 800 },
      { at: 4000, length: 950 },
      { at: 5000, length: 700 },
    ],
    ...[
      { at: 6000, length: 950 },
      { at: 7200, length: 600 },
    ],
  ]
/** Which of them it does as it comes in, warns somebody, and charges. */
const CALL = { stormsIn: 4, hisses: 6, charges: 7 }
/** The honks that it has by turns. */
const HONKS = [0, 1, 2]
/** How loud the weather is inside, as a share of how loud it is in the street. */
const WEATHER_INSIDE = 0.45
/** How near who sleeps is heard, as for a mouse. */
const HEARS_SNORES = { loud: 2, silent: 9 }
/** What is mopped up. */
const MOPPED: readonly Job["type"][] = ["mud"]
/** What gives off sparks as it is worked on. */
const SPARKING: readonly Job["type"][] = ["fuses"]

/** How long the wind rises in assets/sfx/gust.wav before the door bangs. */
export const GUST_SECONDS = 1.6
/** How long the band runs up to the cut to black in assets/sfx/title-rise.wav. */
export const TITLE_RISES_SECONDS = 1.6
/** When the blows of the words come in assets/sfx/title.wav, in seconds. */
export const TITLE_BLOWS = [0, 1.2, 3.2] as const
/** How long after the first of the children the rest of their noise begins. */
const CHILDREN_AFTER_SECONDS = 1.6
/** How long assets/sfx/children.wav is, which goes on from its end without a seam. */
export const CHILDREN_SECONDS = 8

/** With states skipped, what is from longer ago than this isn't heard. */
const LATE_SECONDS = 0.5

/** A sound that comes at a set step, of the opening scene or of play. */
type Cue = Readonly<{ step: number; sound: Sound }>

type EarsOptions = Readonly<{
  world: World
  /** Whose ears they are: what they hear depends on this player's room. */
  playerId: string
  /** It is as loud as it can be, unless it says what share of that. */
  play: (sound: Sound, how?: HowHeard) => void
  /**
   * How loud the rain is from now on, from 0 to 1. Unlike `play`, it is also
   * called for the first state, as it says what goes on and not what happens.
   */
  rain: (loudness: number) => void
  /** The same for the phone at the front desk, which is 0 while it doesn't ring. */
  ring: (loudness: number) => void
  /** The same for a mop, which is 0 while nobody in the room mops. */
  mop: (loudness: number) => void
  /** The same for the fuse box, which is 0 while nobody in the room is at it. */
  spark: (loudness: number) => void
  /** The same for the water of a toilet that has run over, which is 0 once it is dry. */
  flood: (loudness: number) => void
  /** The same for the air outdoors when it doesn't rain, */
  air: (loudness: number) => void
  /** and for the crickets on such a night. */
  crickets: (loudness: number) => void
  /**
   * Ends every sound but the rain, also those still waiting to start. It is
   * called as play begins, for nothing of a skipped scene to be heard in it, as the
   * first day is cut to black, and as the last lamp goes out when the power does.
   */
  hush: () => void
  /** Whether the music has snores of its own, so that no other child is to be heard. */
  isMusicSnoring?: () => boolean
  config?: Config
}>

/**
 * Works out what a player hears. Give it a game's states in order, the first
 * one too, as `watch` does. It may skip some. The first is always silent, so
 * loading a game or coming back to it repeats nothing. Only the rain goes on,
 * and the phone.
 */
export const createEars = ({
  world,
  playerId,
  play,
  rain,
  ring,
  mop,
  spark,
  flood,
  air,
  crickets,
  hush,
  isMusicSnoring = () => false,
  config = CONFIG,
}: EarsOptions) => {
  let before: GameState | undefined

  const placeIn = (state: GameState) =>
    state.players.find(({ id }) => id === playerId)?.place
  const roomIn = (state: GameState) => {
    const place = placeIn(state)
    return place && roomAt(world, place)
  }

  const doors = Object.values(world.rooms).flatMap(({ doors }) => doors)
  const isNear = (place: Place, id: string) => {
    const within = HEARS_DOORS_WITHIN * config.unitsPerTile
    return doors.some(
      (door) =>
        door.id === id &&
        Math.hypot(
          Math.max(door.x - place.x, 0, place.x - door.x - door.width),
          Math.max(door.y - place.y, 0, place.y - door.y - door.height),
        ) <= within,
    )
  }
  /** Those that opened or shut since the state before, that can be heard. */
  const doorsHeard = (last: GameState, state: GameState, room: string) => {
    // As it was before a door shut, and as it is once one opened
    const seen = [last, state].flatMap((each) =>
      roomsInView(world, each.doors, room).flatMap((name) =>
        world.rooms[name].doors.map(({ id }) => id),
      ),
    )
    const place = placeIn(state)!
    return Object.keys(state.doors).filter(
      (id) =>
        state.doors[id] !== last.doors[id] &&
        (seen.includes(id) || isNear(place, id)),
    )
  }

  /** How much of what is heard in the street is heard where they are. */
  const weatherIn = (state: GameState) => {
    const room = roomIn(state)
    if (room === undefined) return 0
    const isOutside = world.rooms[room].floors.some(
      ({ kind }) => kind === "street",
    )
    return isOutside ? 1 : WEATHER_INSIDE
  }

  /** Whether the goose has just thrown open a door as it came. */
  const isThrownOpen = (last: GameState, state: GameState, door: string) =>
    last.goose === "notYet" &&
    state.goose !== "notYet" &&
    frontDoorOf(world)?.id === door

  /** Whether a door is slammed: by a guest who has run home through it from a mouse. */
  const isSlammed = (last: GameState, door: string) =>
    last.guests.some(({ room, doing }) => {
      if (room === null || !isFleeing(doing)) return false
      return doorOf(world, room)?.id === door
    })

  /** Whether the front door has just shut behind the last of the children. */
  const areOut = (last: GameState, state: GameState) => {
    const [before, now] = [last, state].map((each) =>
      leavingOf(world, each, config),
    )
    const door = frontDoorOf(world)?.id
    if (!before || now || door === undefined) return false
    return last.doors[door] && !state.doors[door]
  }

  /** How loud somebody small is who is at a place, from 0 to 1. */
  const loudnessAt = (
    state: GameState,
    at: Place,
    { loud, silent } = HEARS_MICE,
  ) => {
    const [ears, room] = [placeIn(state)!, roomIn(state)!]
    if (!roomsInView(world, state.doors, room).includes(roomAt(world, at)))
      return 0
    const far = Math.hypot(ears.x - at.x, ears.y - at.y) / config.unitsPerTile
    return Math.min(1, Math.max(0, (silent - far) / (silent - loud)))
  }
  const hearMice = (last: GameState, state: GameState) => {
    for (const [room, mouse] of Object.entries(state.mice)) {
      if (!isLoose(mouse) || !mouse.way) continue
      const before = last.mice[room]
      const loudness = loudnessAt(state, mouse.place)
      if (loudness === 0) continue
      const fled = isLoose(before) && before.flees && before.way
      if (mouse.flees && !fled) play("squeak", { loudness })
      const [then, now] = [last, state].map(({ step }) =>
        Math.floor(step / PATTER_EVERY),
      )
      if (now > then) play("patter", { loudness })
    }
  }

  /** How loud something is that is heard through walls too, from 0 to 1. */
  const throughWallsAt = (
    state: GameState,
    at: Place,
    { loud, silent, throughWalls }: typeof HEARS_GOOSE,
  ) => {
    const [ears, room] = [placeIn(state)!, roomIn(state)!]
    const isInView = roomsInView(world, state.doors, room).includes(
      roomAt(world, at),
    )
    const far = Math.hypot(ears.x - at.x, ears.y - at.y) / config.unitsPerTile
    const near = Math.min(1, Math.max(0, (silent - far) / (silent - loud)))
    return isInView ? near : throughWalls * near
  }
  /** How loud the goose, or whom it bites, is at a place. */
  const gooseLoudness = (state: GameState, at: Place) =>
    throughWallsAt(state, at, HEARS_GOOSE)
  const hearGoose = (last: GameState, state: GameState) => {
    const { goose } = state
    if (!isLooseGoose(goose)) return
    const loudness = gooseLoudness(state, goose.place)
    if (loudness === 0) return
    const { does, since } = goose
    const before = last.goose
    const isNew = !isLooseGoose(before) || before.does !== does
    /** How often it has come by a step, if it comes every so many since then. */
    const timesBy = (step: number, every: number) =>
      step < since ? 0 : 1 + Math.floor((step - since) / every)
    const isDue = (every: number) =>
      timesBy(state.step, every) > (isNew ? 0 : timesBy(last.step, every))
    if (does === "honks" || does === "struts") {
      const every = HONK_EVERY * config.stepsPerSecond
      const count = timesBy(state.step, every)
      if (isDue(every))
        play("goose", { loudness, syllable: HONKS[count % HONKS.length] })
    }
    if (does === "bangs" && isDue(BANGS_EVERY))
      play("slam", { loudness: 0.7 * loudness })
    if (!isNew) return
    if (does === "storms") play("goose", { loudness, syllable: CALL.stormsIn })
    if (does === "hisses") play("goose", { loudness, syllable: CALL.hisses })
    if (does === "charges") play("goose", { loudness, syllable: CALL.charges })
  }
  /** Those whom the goose has bitten since the state before. */
  const hearBites = (last: GameState, state: GameState) => {
    const bittenIn = ({ players, guests }: GameState) =>
      [...players, ...guests].filter(({ bitten }) => bitten)
    const before = new Set(bittenIn(last).map(({ id }) => id))
    for (const { id, place } of bittenIn(state)) {
      if (before.has(id)) continue
      const loudness = gooseLoudness(state, place)
      if (loudness === 0) continue
      play("chomp", { loudness })
      play("yelp", { loudness })
    }
  }

  /** How loud water would be that runs over the toilet of a guest room. */
  const toiletLoudness = (state: GameState, room: string) => {
    const toilet = toiletOf(world, room)
    return toilet ? throughWallsAt(state, middleOf(toilet), HEARS_FLOOD) : 0
  }
  /** How loud the water is that does. */
  const floodHeard = (state: GameState) => {
    if (roomIn(state) === undefined || isNight(state)) return 0
    return Math.max(
      0,
      ...state.guests.map(({ room }) => {
        const level = room === null ? 0 : floodIn(state, room, config)
        if (room === null || level === 0) return 0
        const share = 1 - FLOOD_SOFTENS * (1 - level)
        return share * toiletLoudness(state, room)
      }),
    )
  }
  /** The last of it as it goes down, but not if it left with its guest. */
  const hearDrain = (last: GameState, state: GameState) => {
    for (const { room } of state.guests) {
      if (room === null || floodIn(state, room, config) > 0) continue
      const before = floodIn(last, room, config)
      if (before === 0 || before > LAST_OF_FLOOD) continue
      const loudness = toiletLoudness(state, room)
      if (loudness > 0) play("drain", { loudness })
    }
  }

  /** One of the children who sleep in the inn that morning, now and then. */
  const hearSnores = (last: GameState, state: GameState) => {
    const [then, now] = [last, state].map(({ step }) =>
      Math.floor(step / SNORES_EVERY),
    )
    const isUp = state.players.some(
      ({ id, inBed }) => id === playerId && inBed === undefined,
    )
    if (now === then || !isUp || roomIn(state) === undefined) return
    const loudness = Math.max(
      0,
      ...childrenLeftAt(world, state, 0, config)
        .filter(({ up }) => up === 0)
        .map(({ place }) => loudnessAt(state, place, HEARS_SNORES)),
    )
    if (loudness > 0 && !isMusicSnoring()) play("snore", { loudness })
  }

  const ringIn = (state: GameState) => {
    const place = placeIn(state)
    return state.phone.rings && place
      ? ringHeardAt(world, state.doors, place, config)
      : 0
  }

  /** Whether more of such a job in their room is done than was in the state before. */
  const isWorkedOn = (
    types: readonly Job["type"][],
    last: GameState,
    state: GameState,
  ) => {
    const room = roomIn(state)
    return (
      room !== undefined &&
      jobsIn(world, state, room, config).some(
        ({ id, type, work }) => types.includes(type) && work > workOn(last, id),
      )
    )
  }

  /**
   * As the report on their day is revealed to them, each payment is rung up, and the
   * bell of the desk rings once they can close it. What they spend after it is rung
   * up too.
   */
  const revealed = (last: GameState, state: GameState): Sound | null => {
    const [before, after] = [last, state].map(({ players }) =>
      players.find(({ id }) => id === playerId),
    )
    if (before?.page) {
      return moneyOf(state) < moneyOf(last) ? "register" : null
    }
    if (after?.page) return null
    const [then, now] = [before?.reads, after?.reads]
    if (then === undefined || now === undefined || now >= then) return null
    if (now === 0) return "bell"
    const day = state.players.find(({ id }) => id === playerId)?.inBed ?? 0
    const { guests, steps } = ceremonyOf(paidOn(state, day, config), config)
    const isPaid = guests.some(
      ({ paysAt }) => paysAt > steps - then && paysAt <= steps - now,
    )
    return isPaid ? "register" : null
  }

  const thunderOf = (strikes: readonly Strike[]) =>
    strikes.map((strike): Cue => ({
      step: strike.step + strike.thunderAfter,
      sound: nearnessOf(strike, config) >= CRACKS ? "thunderclap" : "rumble",
    }))
  const storm = strikesOf(config)
  const stepsOf = (seconds: number) =>
    Math.round(seconds * config.stepsPerSecond)
  /** What comes with the ending of this game, by when they have been served. */
  const endingCues = (state: GameState): readonly Cue[] => {
    const startOf = (part: EndingPart) => endingStartOf(part, state, config)
    const [firstWord, , lastWord] = TITLE.map(({ part }) => startOf(part))
    const children = startOf("children")
    const first = children + stepsOf(CHILDREN_AFTER_SECONDS)
    const every = stepsOf(CHILDREN_SECONDS)
    /** Their noise, over and over until the cut to black. */
    const noise = Array.from(
      { length: Math.ceil((startOf("black") - first) / every) },
      (_, i): Cue => ({ step: first + i * every, sound: "children" }),
    )
    return [
      { step: startOf("headlights"), sound: "bus" },
      { step: children, sound: "childrenBurst" },
      ...noise,
      {
        step: startOf("black") - stepsOf(TITLE_RISES_SECONDS),
        sound: "titleRise",
      },
      { step: firstWord, sound: "title" },
      { step: lastWord, sound: "bell" },
    ]
  }
  const cues = {
    scene: [
      ...sceneRings(config).map((step): Cue => ({ step, sound: "bell" })),
      ...thunderOf(sceneStrikes(config)),
      // The phone, on the nightstand
      ...sceneTexts(config).map((step): Cue => ({ step, sound: "buzz" })),
    ],
    play: thunderOf(storm),
  }
  const mostLate = LATE_SECONDS * config.stepsPerSecond
  /** What was due after one step and by another, if it isn't too late. */
  const dueIn = (among: readonly Cue[], after: number, by: number) =>
    among.find(({ step }) => step > after && step <= by && step > by - mostLate)
      ?.sound

  /** What comes with the end of the first day, if they are not in bed already. */
  const playEnding = (last: GameState, state: GameState) => {
    if (endingAt(state, 0, config) === null) return
    const due = dueIn(endingCues(state), playStepAt(last), playStepAt(state))
    if (due) play(due)
  }

  return (state: GameState) => {
    const last = before
    before = state
    const isBlack = isCutToBlack(state, config)
    const isDark = blackoutOf(state, config) === "black"
    const isSilent = isBlack || isDark
    const weather = isSilent ? 0 : weatherIn(state)
    const outdoors = outdoorsAt(playStepAt(state), config)
    rain(weather * stormStrengthAt(playStepAt(state), config))
    air(weather * outdoors.air)
    crickets(weather * outdoors.crickets)
    ring(isSilent ? 0 : ringIn(state))
    const isWorking = (jobs: typeof MOPPED) =>
      !isSilent && last && isWorkedOn(jobs, last, state)
    mop(isWorking(MOPPED) ? 1 : 0)
    spark(isWorking(SPARKING) ? 1 : 0)
    flood(isSilent ? 0 : floodHeard(state))
    // Not a sound at the cut to black, nor under the title until its last word
    if (isBlack) {
      if (last && !isCutToBlack(last, config)) hush()
      if (last) playEnding(last, state)
      return
    }
    // The last lamp is all there is to hear of the dark at first.
    if (isDark) {
      if (last && blackoutOf(last, config) !== "black") {
        hush()
        play("lastLamp")
      }
      return
    }
    // They sleep through it, and it goes by too fast to be heard.
    if (!last || isNight(state)) return
    const isScene = state.playFrom === null
    if (!isScene && last.playFrom === null) hush()
    const room = roomIn(state)
    if (room === undefined) return
    const reveal = revealed(last, state)
    if (reveal) play(reveal)
    const lying = (then: GameState) => litterIn(world, then, room).length
    if (lying(state) < lying(last)) play("rustle")
    // With those of guests who look out at the children, once one sees that
    const [was, now] = [last, state].map((each) => asSeen(world, each, config))
    const watched = watchedAt(world, state, 0, false, config)
    const seenFrom = watched ? roomAt(world, watched) : room
    // The whole inn hears that they are gone.
    const slamsBehind = areOut(last, state) && frontDoorOf(world)?.id
    if (slamsBehind) play("slam")
    for (const door of doorsHeard(was, now, seenFrom)) {
      if (door === slamsBehind) continue
      const shuts = isSlammed(last, door) ? "slam" : "latch"
      const opens = isThrownOpen(last, state, door) ? "slam" : "unlatch"
      play(now.doors[door] ? opens : shuts)
    }
    hearMice(last, state)
    hearSnores(last, state)
    if (sighOf(world, state, config) && !sighOf(world, last, config))
      play("sigh")
    hearGoose(last, state)
    hearDrain(last, state)
    hearBites(last, state)
    if (isBellRung(last, state, config)) {
      // The phone stands beside it.
      const place = placeIn(state)!
      const loudness = ringHeardAt(world, state.doors, place, config)
      play("bell", { loudness })
    }
    const late = playStepAt(state) - mostLate
    const bird = birdBetween(
      Math.max(playStepAt(last), late),
      playStepAt(state),
      config,
    )
    if (bird) {
      const { syllable, pitch, loudness } = bird
      play("birds", { syllable, pitch, loudness: weather * loudness })
    }
    const due = isScene
      ? dueIn(cues.scene, last.step, state.step)
      : dueIn(
          state.power === null
            ? cues.play
            : thunderOf(strikesWith(storm, state, config)),
          ...([playStepAt(last), playStepAt(state)] as const),
        )
    const gust = gustSince(state, config)
    if (gust !== null && gust !== gustSince(last, config)) play("gust")
    if (isPowerOut(last) !== isPowerOut(state)) {
      play(isPowerOut(state) ? "powerOut" : "powerOn")
    }
    playEnding(last, state)
    // The whole inn hears thunder, and everyone in the scene the phone.
    if (due && (due !== "bell" || hearsBell(world, room))) play(due)
  }
}
