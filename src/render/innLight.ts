import { Color, Mesh } from "three"
import { needsNoLamp } from "@/src/sim/beds"
import { BLACKOUT, blackoutOf } from "@/src/sim/blackout"
import { clockAt, minuteOfDayAt, playStepAt } from "@/src/sim/clock"
import { endingAt } from "@/src/sim/ending"
import { isFireLow } from "@/src/sim/fire"
import { strikesWith } from "@/src/sim/lightning"
import { cutSince, isOutOfFuel, isPowerOut } from "@/src/sim/power"
import { sceneStrikes } from "@/src/sim/scene"
import type { GameState } from "@/src/sim/state"
import { snowIn } from "@/src/sim/cold"
import { rainIn, strikesOf } from "@/src/sim/storm"
import { roomAt, type World } from "@/src/sim/world"
import type { Config } from "@/src/sim/config"
import { areaOf } from "./areas"
import { daylightAt } from "./daylight"
import { wetnessAt } from "./drying"
import { secondsOf, type Frame } from "./frame"
import { withHeadlights } from "./headlights"
import type { InnRoom } from "./innRooms"
import type { createLights } from "./lights"
import { createNeonLight } from "./neonSign"
import { openingAt } from "./opening"
import { smallLampSpots } from "./ornaments"
import {
  ALARM,
  blinkAt,
  flickerAt,
  fuseBox,
  fuseLamp,
  fuseLampAt,
  lampOfFuses,
  lightsAt,
  madeOut,
  stillLit,
  STOVE,
  type LightsNow,
} from "./powerCut"
import { EVERYWHERE, fireAt, type createShine } from "./shine"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"
import { workedOut, type Stage } from "./stage"
import { flashAt, inStorm, litBy, underground } from "./storm"
import { stoveDoorOf } from "./stove"
import { createSwings } from "./swinging"
import type { createSurroundings } from "./surroundings"
import { lampSpots } from "./windowsAndLamps"

/*
 * How light it is in the inn and around it: by the hour, the weather, the opening scene and
 * the end, by who sleeps, and by the power, while that is out.
 */

/** Where the fuse box hangs, if the inn has one. */
const placeOfFuses = (world: World, config: Config) => {
  if (!world.fuseBox) return undefined
  const { x, y, width, height } = world.fuseBox
  const foot = { x: x + width / 2, y: y + height }
  return { foot, map: roomAt(world, foot), spot: toSpace(foot, 0, config) }
}

/** Hangs the fuse box and its lamp in a room, if that is where they are. */
export const hangFuseBox = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  map: string,
  shine: ReturnType<typeof createShine>,
) => {
  const box = placeOfFuses(world, config)
  if (box?.map !== map) return
  const group = roomOf(map).groupFor({ ...box.foot, facing: "south" })
  const lamp = meshOf(fuseLamp(box.spot), "fuse lamp", shine.fuseLamp)
  lamp.castShadow = false
  group.add(meshOf(fuseBox(box.spot), "fuse box", materialOf(map)), lamp)
}

/** Goes by the rooms that there are when it is shown. */
export const createInnLight = (
  stage: Stage,
  {
    lights,
    shine,
    surroundings,
    outside,
  }: Readonly<{
    lights: ReturnType<typeof createLights>
    shine: ReturnType<typeof createShine>
    surroundings: ReturnType<typeof createSurroundings>
    outside: Color
  }>,
  /** All that there are now */
  rooms: () => readonly InnRoom[],
) => {
  const { config, roomOf } = stage
  const showSign = createNeonLight(stage, { shine, lights })
  const strikes = { scene: sceneStrikes(config), play: strikesOf(config) }
  /** The lightning of play, with what is left of the opening scene's. */
  const flashIn = (
    { current, alpha }: Frame,
    left: number,
    isCalm: boolean,
  ) => {
    const played = playStepAt(current, alpha)
    const out = cutSince(current.power)
    const cut = out === undefined ? undefined : out - (current.playFrom ?? 0)
    const own = flashAt(
      // The one that puts the power out is part of that moment: see `lightsAt`.
      strikesWith(strikes.play, current, config).filter(
        ({ step }) => step !== cut,
      ),
      ...([played, isCalm, config] as const),
      cut,
    )
    if (left === 0) return own
    // Where the scene was cut, it strikes no more.
    const step = current.playFrom ?? current.step + alpha
    const scenes = flashAt(strikes.scene, step, isCalm, config)
    return {
      room: Math.max(own.room, scenes.room * left),
      sky: Math.max(own.sky, scenes.sky * left),
    }
  }
  /** Whether the one who looks on is down in the cellar, where it is as at night. */
  const goesDown = createSwings()
  /** Where the player stood as lamps began to go out, and since when the power is out. */
  let goingOut: Readonly<{ out: number; at: SpacePoint }> | null = null
  /** Within which circle lamps are on, seen from a place in one of these rooms. */
  const litAround = (
    power: GameState["power"],
    clunks: number,
    at: SpacePoint | null,
    maps: readonly string[],
  ) => {
    const out = cutSince(power)
    if (out === undefined || clunks === 0 || !at) return EVERYWHERE
    if (goingOut?.out !== out) goingOut = { out, at }
    const lamps = maps.flatMap((map) => {
      const { room } = roomOf(map)
      return [...lampSpots(room), ...smallLampSpots(room)]
    })
    return stillLit(goingOut.at, lamps, clunks)
  }
  /**
   * From where a player stands, if anywhere, who sees these rooms. Gives what light there
   * is while the power goes out, or comes back.
   */
  const showLight = (
    frame: Frame,
    isCalm: boolean,
    at: SpacePoint | null,
    maps: readonly string[],
  ) => {
    const { current, alpha } = frame
    const { lit, left, phone } = openingAt(current, alpha, config)
    const step = current.step + alpha
    const played = playStepAt(current, alpha)
    const steady = lightsAt(current.power, step, isCalm, config)
    const flicker = flickerAt(current.seance, step, isCalm, config)
    const now = {
      ...steady,
      ...{ lamps: steady.lamps * flicker, around: steady.around * flicker },
    }
    const struck = flashIn(frame, left, isCalm)
    const isDown = maps[0] !== undefined && maps[0] === stage.world.cellar
    const seen = { isDown }
    const down = goesDown.at(
      seen,
      step / config.stepsPerSecond,
      isCalm,
    )("isDown")
    const up = 1 - down
    const flash = {
      room: Math.max(struck.room * up, now.flash),
      sky: Math.max(struck.sky, now.flash),
    }
    const stormy = madeOut(
      inStorm(
        litBy(
          underground(daylightAt(minuteOfDayAt(played, config)), down),
          now.around,
        ),
        rainIn(current, played, config) * up,
        flash,
        lit * now.around,
        clockAt(played, config).night,
      ),
      now,
      isPowerOut(current) ? flash.room : 0,
    )
    const ending = endingAt(current, alpha, config)
    const daylight = withHeadlights(stormy, ending, isCalm)
    const within = litAround(current.power, now.clunks, at, maps)
    lights.follow(daylight, within, up)
    outside.copy(daylight.outside)
    const seconds = isCalm ? 0 : secondsOf(frame, config)
    const snow = snowIn(current, config)(played)
    shine.follow(daylight, seconds, within, snow)
    showSign(
      current,
      { dusk: daylight.lamps, power: now.lamps },
      daylight.sky.color,
    )
    const wet = wetnessAt(played, config)
    // With reduced motion, no drop would come down.
    shine.wet(wet, isCalm ? 0 : wet)
    shine.burn(seconds, isFireLow(current, config))
    surroundings.follow(daylight, seconds, snow)
    shine.lightScreens(phone)
    for (const { screens } of rooms())
      for (const screen of screens) screen.visible = phone > 0
    return now
  }

  /**
   * Each guest room with its bathroom, which are dark while all who stay there
   * sleep: whoever is awake puts the lamps on.
   */
  const suites = workedOut(stage, ({ guestRooms }) =>
    Object.entries(guestRooms).map(([map, { bathroom }]) => ({
      map,
      maps: bathroom === undefined ? [map] : [map, bathroom],
    })),
  )
  /** Those whose lamps are off now. Their bulbs and the light in the air are too. */
  let unlit: readonly string[] = []
  /** The rooms that are dark, in one, and all that are in view. */
  let darkRooms = ""
  const showDark = (state: GameState, shown: readonly string[]) => {
    const { guests } = state
    const asleep = suites()
      .filter(({ map }) => {
        // Every room is as dark then, once the lamps have failed.
        if (isPowerOut(state) && blackoutOf(state, config) !== "failing")
          return false
        const staying = guests.filter(
          ({ plan, room }) => plan === "stay" && room === map,
        )
        return staying.length > 0 && staying.every(needsNoLamp)
      })
      .flatMap(({ maps }) => maps)
    // And those whose lamps players have put out, for a bat
    const dark = [...new Set([...asleep, ...(state.bat?.dark ?? [])])]
    const now = [...dark, "", ...shown].join()
    if (now === darkRooms) return
    darkRooms = now
    const inView = dark.filter((map) => shown.includes(map))
    lights.darken(inView.map((map) => roomOf(map).room))
    const seenTo = [
      ...suites().flatMap(({ maps }) => maps),
      ...[...unlit, ...dark].filter((map) => map in stage.world.rooms),
    ]
    unlit = dark
    for (const map of new Set(seenTo)) {
      const isDark = dark.includes(map)
      for (const air of roomOf(map).air) air.visible = !isDark
      roomOf(map).group.traverse((object) => {
        if (!(object instanceof Mesh) || object.name !== "shades") return
        object.material = isDark ? shine.unlit : shine.shade
      })
    }
  }

  /** Where the lamp of the fuse box is, if the inn has one. */
  const fusesNow = workedOut(stage, (world) => {
    const box = placeOfFuses(world, config)
    return box && { map: box.map, at: fuseLampAt(box.spot) }
  })

  /** The doors of stoves, by which the fire in them lights the room. */
  const stovesNow = workedOut(stage, ({ rooms: all }) =>
    Object.entries(all).flatMap(([map, { furniture }]) =>
      furniture
        .filter(({ kind }) => kind === "stove")
        .map((stove) => {
          const { x, z } = stoveDoorOf(areaOf(stove, config))
          return { map, at: { x, y: 0.6, z: z + 0.35 } }
        }),
    ),
  )

  /**
   * What light there is in the rooms in view while the power is out, besides that of the
   * windows. The fuse box has the first, for whoever looks for it.
   */
  const showGlows = (
    frame: Frame,
    maps: readonly string[],
    isCalm: boolean,
    { lamps, sight }: LightsNow,
  ) => {
    const { current } = frame
    const seconds = isCalm ? 0 : secondsOf(frame, config)
    const out = cutSince(current.power)
    const moment = blackoutOf(current, config)
    if (out === undefined || moment === "failing") {
      // Red too while they are loose, for whoever looks for what is wrong
      const loose = current.seance?.loose
      const blinks = loose
        ? blinkAt(isCalm ? 0 : seconds - loose.since / config.stepsPerSecond)
        : Math.min(1, lamps)
      shine.lightFuses(...lampOfFuses(loose !== undefined, blinks))
      return lights.carry([])
    }
    // The first thing to be seen in the black, and so on from there
    const since = seconds - out / config.stepsPerSecond - BLACKOUT.over
    const blink = isCalm ? 1 : blinkAt(since)
    // Nothing is wrong with the fuses if there is no fuel.
    const red = moment === "black" || isOutOfFuel(current) ? 0 : blink
    shine.lightFuses(...lampOfFuses(true, red))
    const fires = isFireLow(current, config)
      ? []
      : stovesNow().map((each) => ({
          ...STOVE,
          ...each,
          level: sight * fireAt(seconds),
        }))
    const fuses = fusesNow()
    const alarm = fuses ? [{ ...ALARM, ...fuses, level: red }] : []
    const glows = [...alarm, ...fires]
      .filter(({ map }) => maps.includes(map))
      .map(({ map, level, strength, ...glow }) => ({
        ...{ ...glow, room: roomOf(map).room },
        strength: strength * level,
      }))
    lights.carry(glows)
  }

  return {
    ...{ showDark, showLight, showGlows },
    /** Has all of it worked out again as it is next shown. */
    forget() {
      darkRooms = "all"
    },
  }
}
