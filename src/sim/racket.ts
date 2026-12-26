import { bedOf, isAsleep } from "./beds"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { hearsAtNight } from "./earplugs"
import { isSomebodyIn } from "./intruding"
import { isKaraokeOn } from "./karaoke"
import { isRunning } from "./laundry"
import { randomBelow } from "@/src/shared/sim/random"
import { distanceSquared } from "./reach"
import { shared } from "./shared"
import { wokenBy } from "./singing"
import type { GameState } from "./state"
import { spotOf } from "./upgradeSpots"
import { middleOf, type Place, type World } from "./world"

/*
 * What the inn has bought and is loud, and wakes who sleeps near it: through the walls, so
 * only how far their bed is from it counts. They shout from bed as at who comes home
 * singing, and lie down again as they do then.
 */

/** Something loud: where it is, how loud, and what is kept of whom it wakes. */
type Loud = Readonly<{
  at: Place
  heard: Parameters<typeof wokenBy>[0]
  how: Readonly<{ withinTiles: number; every: number; percent: number }>
}>

/** The middle of the first piece of furniture of a kind, if the inn has one. */
const placeOf = ({ rooms }: World, kind: "washer"): Place | undefined => {
  const piece = Object.values(rooms)
    .flatMap(({ furniture }) => furniture)
    .find((each) => each.kind === kind)
  return piece && middleOf(piece)
}

/** All that is loud just now. */
const loudIn = (
  world: World,
  state: GameState,
  config: Config,
): readonly Loud[] => {
  const { innShop } = config
  // One that walks about bangs at doors instead: see washerNoise.ts.
  const isWashing =
    state.innOwns.includes("fasterWasher") &&
    !state.walker &&
    isRunning(state, "washer", config)
  // Mostly nothing is, and nobody looks for where it would be.
  const washer = isWashing && placeOf(world, "washer")
  const karaoke = isKaraokeOn(state, config) && spotOf(world, "karaoke", config)
  const { fasterWasher } = innShop
  return [
    ...(washer
      ? [{ at: washer, heard: "heardWasher" as const, how: fasterWasher.loud }]
      : []),
    ...(karaoke
      ? [
          {
            ...{ at: middleOf(karaoke.area), heard: "heardKaraoke" as const },
            how: innShop.karaoke.loud,
          },
        ]
      : []),
  ]
}

/**
 * The guests at the end of a step, some of them woken by something loud, and the random
 * numbers after those drawn. Each who sleeps near it draws one every few minutes.
 */
export const stepRacket = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  let { guests, random } = state
  const { step, playFrom, players } = state
  const now = step - (playFrom ?? step)
  const minutes = timeOf(state, config)
  for (const { at, heard, how } of loudIn(world, state, config)) {
    if (now % stepsIn(how.every, config) !== 0) continue
    const percent = hearsAtNight(state, how.percent, minutes, config)
    const within = (how.withinTiles * config.unitsPerTile) ** 2
    guests = guests.map((guest) => {
      const { room } = guest
      const bed = room === null ? undefined : bedOf(world, room)
      if (!bed || room === null || !isAsleep(guest)) return guest
      if (distanceSquared(middleOf(bed), at) > within) return guest
      const drawn = randomBelow(random, 100)
      random = drawn.random
      return drawn.value < percent
        ? wokenBy(heard, guest, isSomebodyIn(world, players, room), step)
        : guest
    })
  }
  return { guests: shared(state.guests, guests), random }
}
