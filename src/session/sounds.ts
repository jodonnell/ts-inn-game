import { ringingClocks } from "@/src/sim/alarmClocks"
import { moneyOf } from "@/src/sim/money"
import { isNight } from "@/src/sim/bedtime"
import { ceremonyOf, paidOn } from "@/src/sim/ceremony"
import { snowIn } from "@/src/sim/cold"
import { CONFIG, type Config } from "@/src/sim/config"
import { playStepAt } from "@/src/sim/clock"
import { isCutToBlack } from "@/src/sim/ending"
import { watchedAt } from "@/src/sim/lookingOut"
import { childrenLeftAt, leavingOf, sighOf } from "@/src/sim/morningAfter"
import { asSeen, type WithOthers } from "@/src/sim/uproar"
import { doorOf, roomsInView } from "@/src/sim/doors"
import { jobsIn, workOn, type Job } from "@/src/sim/jobs"
import { litterIn, luggageIn, oldKeysIn } from "@/src/sim/litter"
import { isFleeing } from "@/src/sim/mice"
import { frontDoorOf } from "@/src/sim/visitor"
import { hearsBell } from "@/src/sim/opening"
import { heardFar } from "@/src/sim/hearing"
import { ringHeardAt } from "@/src/sim/phone"
import { gustSince } from "@/src/sim/wind"
import type { GameState } from "@/src/sim/state"
import { rainIn } from "@/src/sim/storm"
import { worldOf } from "@/src/sim/wings"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { blackoutOf } from "@/src/sim/blackout"
import { isPowerOut } from "@/src/sim/power"
import { birdBetween, outdoorsAt } from "./outdoors"
import { isBellRung, stuckRingOf } from "@/src/sim/bell"
import { createAnimalEars } from "./sounds/animals"
import { createBarEars } from "./sounds/bar"
import { createBedEars } from "./sounds/bed"
import { createBoxEars } from "./sounds/box"
import { createCues } from "./sounds/cues"
import { createJunkEars } from "./sounds/junk"
import { createListener, type Heard } from "./sounds/listener"
import { createHenEars } from "./sounds/hen"
import { createTaxiEars } from "./sounds/taxi"
import { createKitchenEars } from "./sounds/kitchen"
import { createMunchEars } from "./sounds/munching"
import { createKnockEars } from "./sounds/knock"
import { createNumberEars } from "./sounds/numbers"
import { createSignEars } from "./sounds/sign"
import { isTruckHeard } from "./sounds/truck"
import { hearSnow } from "./sounds/snow"
import { createWasherEars } from "./sounds/washer"
import { createWaterEars } from "./sounds/water"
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
  | "clatter"
  | "unlatch"
  | "latch"
  | "slam"
  | "squeak"
  | "patter"
  | "goose"
  | "chomp"
  | "bark"
  | "yelp"
  | "cluck"
  | "cackle"
  | "splat"
  /** It throws up its toast. */
  | "toaster"
  /** A thump of the washer that walks, or of a box that falls. */
  | "clunk"
  /** A blow on junk of wood, and on that of iron, and how it falls apart. */
  | "chop"
  | "clang"
  | "crash"
  /** Three raps on a door */
  | "knock"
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
  | "truck"
  | "drain"
  | "drip"
  | "childrenBurst"
  | "children"
  | "snore"
  | "horn"
  | "sigh"
  /** A glass that is put down or taken up */
  | "clink"
  | "titleRise"
  | "title"

/** What goes on by itself, as loud as was last said. */
export type Loop =
  | "rain"
  /** The phone at the front desk, while it rings. */
  | "ring"
  /** The alarm clocks of a guest, while one rings. */
  | "alarm"
  /** A mop, while somebody in the room mops. */
  | "mop"
  /** The fuse box, while somebody in the room is at it. */
  | "spark"
  /** The water of a toilet that has run over, until it is dry. */
  | "flood"
  /** A swarm of bees, while there is one. */
  | "bees"
  /** Raw eggs in the pan, */
  | "frying"
  /** and what they sound like from when they are ready. */
  | "sizzle"
  /** The knife of the chef on his board. */
  | "chopping"
  /** The teeth that make the noises of a séance. */
  | "chatter"
  /** The guests in the bar, the tune of its jukebox, */
  | "murmur"
  | "tune"
  /** and a drink that is poured or shaken there. */
  | "pour"
  | "shaker"
  /** The air outdoors when it doesn't rain, */
  | "air"
  /** and the crickets on such a night. */
  | "crickets"

/**
 * How a sound is played, each as a share of its usual: `loudness`, up to 1, and
 * `pitch`. Of one with several parts, `syllable` is which.
 */
export type HowHeard = Readonly<{
  loudness: number
  pitch?: number
  syllable?: number
}>

/** It is as loud as it can be, unless it says what share of that. */
export type Play = (sound: Sound, how?: HowHeard) => void

/** A door is heard through walls from as near as this, in tiles. */
const HEARS_DOORS_WITHIN = 4
/** How loud the weather is inside, as a share of how loud it is in the street. */
const WEATHER_INSIDE = 0.45
/** How near who sleeps is heard, as for a mouse. */
const HEARS_SNORES: Heard = { loud: 2, silent: 9 }
/** And the teeth of a séance, for players to go by. */
const HEARS_TEETH: Heard = { loud: 2, silent: 18, throughWalls: 0.45 }
/** What is mopped up. */
const MOPPED: readonly Job["type"][] = ["mud", "puddle", "foam"]
/** What gives off sparks as it is worked on. */
const SPARKING: readonly Job["type"][] = ["fuses", "looseFuses"]

type EarsOptions = Readonly<{
  world: World
  /** Whose ears they are: what they hear depends on this player's room. */
  playerId: string
  play: Play
  /**
   * How loud one of these is from now on, from 0 to 1. Unlike `play`, it is also
   * called for the first state, as it says what goes on and not what happens.
   */
  loop: (name: Loop, loudness: number) => void
  /**
   * Ends every sound but the rain, also those still waiting to start. It is
   * called as play begins, for nothing of a skipped scene to be heard in it, as the
   * first day is cut to black, and as the last lamp goes out when the power does.
   */
  hush: () => void
  /** Whether the music has snores of its own, so that no other child is to be heard. */
  isMusicSnoring?: () => boolean
  /** Who else is in the inn: see `asSeen`. */
  withOthers?: WithOthers
  config?: Config
}>

/**
 * Works out what a player hears. Give it a game's states in order, the first
 * one too, as `watch` does. It may skip some. The first is always silent, so
 * loading a game or coming back to it repeats nothing. Only the rain goes on,
 * and the phone.
 */
const createEarsIn = ({
  world,
  playerId,
  play,
  loop,
  hush,
  isMusicSnoring = () => false,
  config = CONFIG,
  withOthers,
}: EarsOptions) => {
  let before: GameState | undefined

  const listener = createListener(world, playerId, config)
  const { placeIn, roomIn, loudnessAt } = listener
  const animals = createAnimalEars({ world, listener, play, config })
  const { hearMice, hearRaccoon, hearGoose, hearBites, beesHeard } = animals
  const { hearBat, hearDog, hearSkunk } = animals
  const hearHen = createHenEars({ listener, play })
  const { hearTaxi } = createTaxiEars({ listener, play, config })
  const hearWasher = createWasherEars(listener, play)
  const { hearBed } = createBedEars({ listener, play })
  const { floodHeard, hearDrain, hearGeyser, hearDrips } = createWaterEars({
    ...{ world, listener, play, config },
  })

  const { barHeard, hearBar } = createBarEars({
    ...{ world, listener, play, config },
  })
  const hearNumbers = createNumberEars({ listener, play, config })
  const hearBox = createBoxEars({ world, listener, play, config })
  const hearKnock = createKnockEars(listener, play)
  const hearMunching = createMunchEars(listener, play)
  const { panHeard, choppingHeard, hearKitchen } = createKitchenEars({
    ...{ world, listener, play, config },
  })
  const hearSign = createSignEars({ world, listener, play })
  const hearJunk = createJunkEars({ world, listener, play, config })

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

  /** The loudest of the alarm clocks that ring. */
  const alarmIn = (state: GameState) => {
    const place = placeIn(state)
    if (!place) return 0
    const { heard } = config.troubles.alarms
    const all = ringingClocks(world, state, config).map((spot) =>
      heardFar(
        ...([world, state.doors, place, middleOf(spot)] as const),
        ...([heard, config.unitsPerTile] as const),
      ),
    )
    return Math.max(0, ...all)
  }

  const teethHeard = (state: GameState) => {
    const { teeth } = state.seance ?? {}
    if (!teeth || !placeIn(state)) return 0
    const holder = state.players.find(({ id }) => id === teeth.by)
    return loudnessAt(state, holder?.place ?? teeth.at, HEARS_TEETH)
  }

  /** The jobs in their room of which more is done than was in the state before. */
  const workedOn = (last: GameState, state: GameState): readonly Job[] => {
    const room = roomIn(state)
    if (room === undefined) return []
    return jobsIn(world, state, room, config).filter(
      ({ id, work }) => work > workOn(last, id),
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

  const cues = createCues(config)
  const playEnding = (last: GameState, state: GameState) => {
    const due = cues.endingDueIn(last, state)
    if (due) play(due)
  }

  return (state: GameState) => {
    const last = before
    before = state
    const isBlack = isCutToBlack(state, config)
    const isDark = blackoutOf(state, config) === "black"
    const isSilent = isBlack || isDark
    const weather = isSilent ? 0 : weatherIn(state)
    const played = playStepAt(state)
    const snow = snowIn(state, config)(played)
    const outdoors = outdoorsAt(state, played, config, snow)
    loop("rain", weather * rainIn(state, played, config))
    loop("air", weather * outdoors.air)
    loop("crickets", weather * outdoors.crickets)
    loop("ring", isSilent ? 0 : ringIn(state))
    // The night goes by too fast for it.
    loop("alarm", isSilent || isNight(state) ? 0 : alarmIn(state))
    const worked = isSilent || !last ? [] : workedOn(last, state)
    const isWorking = (jobs: typeof MOPPED) =>
      worked.some(({ type }) => jobs.includes(type))
    loop("mop", isWorking(MOPPED) ? 1 : 0)
    loop("spark", isWorking(SPARKING) ? 1 : 0)
    loop("flood", isSilent ? 0 : floodHeard(state))
    loop("bees", isSilent ? 0 : beesHeard(state))
    const pan = isSilent || isNight(state) ? null : panHeard(state)
    loop("frying", pan?.frying ?? 0)
    loop("sizzle", pan?.sizzle ?? 0)
    loop("chopping", pan ? choppingHeard(state) : 0)
    loop("chatter", isSilent ? 0 : teethHeard(state))
    const inBar = barHeard(state)
    for (const name of ["murmur", "tune", "pour", "shaker"] as const)
      loop(name, isSilent ? 0 : inBar[name])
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
    const lying = (then: GameState) =>
      [litterIn, luggageIn, oldKeysIn].flatMap((lies) =>
        lies(world, then, room),
      ).length
    if (lying(state) < lying(last)) play("rustle")
    // With those of guests who look out at the children, once one sees that
    const [was, now] = [last, state].map((each) =>
      asSeen(world, each, config, withOthers),
    )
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
    hearRaccoon(last, state)
    hearBat(last, state)
    hearSnores(last, state)
    hearTaxi(last, state)
    if (sighOf(world, state, config) && !sighOf(world, last, config))
      play("sigh")
    if (state.tips > last.tips) play("register")
    hearGoose(last, state)
    hearDog(last, state)
    hearSkunk(last, state)
    hearWasher(last, state)
    hearBed(last, state)
    hearDrain(last, state)
    hearNumbers(last, state)
    hearBox(last, state)
    hearKnock(last, state)
    if (state.step !== last.step) hearMunching(state)
    hearKitchen(last, state)
    hearSign(last, state)
    hearJunk(last, state)
    hearBar(last, state)
    if (isTruckHeard(last, state, config)) play("truck", { loudness: weather })
    hearGeyser(last, state)
    hearDrips(last, state)
    hearBites(last, state)
    hearSnow(listener, play, last, state)
    hearHen(last, state)
    const ring = isBellRung(last, state, config)
      ? 1
      : stuckRingOf(last, state, config)
    if (ring > 0) {
      // The phone stands beside it.
      const place = placeIn(state)!
      const loudness = ringHeardAt(world, state.doors, place, config)
      play("bell", { loudness: ring * loudness })
    }
    const late = playStepAt(state) - cues.mostLate
    const bird = birdBetween(
      state,
      Math.max(playStepAt(last), late),
      playStepAt(state),
      config,
    )
    if (bird) {
      const { syllable, pitch, loudness } = bird
      play("birds", { syllable, pitch, loudness: weather * loudness })
    }
    const gust = gustSince(state, config)
    if (gust !== null && gust !== gustSince(last, config)) play("gust")
    if (isPowerOut(last) !== isPowerOut(state)) {
      play(isPowerOut(state) ? "powerOut" : "powerOn")
    }
    playEnding(last, state)
    const due = cues.dueIn(last, state)
    // The whole inn hears thunder, and everyone in the scene the phone.
    if (due && (due !== "bell" || hearsBell(world, room))) play(due)
  }
}

/** The same in a world that can grow: see wings.ts in src/sim. A step in which it does is silent. */
export const createEars = (options: EarsOptions) => {
  let world: World | undefined
  let hear: ReturnType<typeof createEarsIn>
  return (state: GameState) => {
    const now = worldOf(options.world, state)
    if (now !== world) hear = createEarsIn({ ...options, world: now })
    world = now
    hear(state)
  }
}
