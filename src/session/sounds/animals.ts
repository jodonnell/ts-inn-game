import { isNight } from "@/src/sim/bedtime"
import type { Config } from "@/src/sim/config"
import { isLooseGoose } from "@/src/sim/goose"
import { honksOutside } from "@/src/sim/gooseReturns"
import { isLoose } from "@/src/sim/mice"
import type { GameState } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import type { Place, World } from "@/src/sim/world"
import type { Play } from "../sounds"
import type { Heard, Listener } from "./listener"

const HEARS_MICE: Heard = { loud: 2, silent: 9 }
/** How many steps a mouse's feet patter for, and then again as it runs on. */
export const PATTER_EVERY = 6
const HEARS_RACCOON: Heard = { loud: 3, silent: 11 }
/** Its voice, and its feet, as parts of those of a mouse. */
const RACCOON_PITCH = 0.55
/** How many steps are between two times that it rustles in a bin. */
const RUSTLES_EVERY = 10
/** The goose is loud. */
const HEARS_GOOSE: Heard = { loud: 4, silent: 18, throughWalls: 0.3 }
const HEARS_BEES: Heard = { loud: 2, silent: 14, throughWalls: 0.3 }
/** It honks as often as its beak opens in the picture, in seconds: see gooseMoves.ts. */
export const HONK_EVERY = 0.72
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

type AnimalEarsOptions = Readonly<{
  world: World
  listener: Listener
  play: Play
  config: Config
}>

/** The mice, the raccoon, the bees, and the goose with whom it bites. */
export const createAnimalEars = ({
  world,
  listener: { loudnessAt, placeIn },
  play,
  config,
}: AnimalEarsOptions) => {
  const hearMice = (last: GameState, state: GameState) => {
    const pairs = [
      ...Object.keys(state.mice).map(
        (room) => [last.mice[room], state.mice[room]] as const,
      ),
      [last.trevor, state.trevor] as const,
    ]
    for (const [before, mouse] of pairs) {
      if (!isLoose(mouse) || !mouse.way) continue
      const loudness = loudnessAt(state, mouse.place, HEARS_MICE)
      if (loudness === 0) continue
      const fled = isLoose(before) && before.flees && before.way
      if (mouse.flees && !fled) play("squeak", { loudness })
      const [then, now] = [last, state].map(({ step }) =>
        Math.floor(step / PATTER_EVERY),
      )
      if (now > then) play("patter", { loudness })
    }
  }

  const hearRaccoon = (last: GameState, state: GameState) => {
    const { raccoon } = state
    if (!raccoon) return
    const loudness = loudnessAt(state, raccoon.place, HEARS_RACCOON)
    if (loudness === 0) return
    const isEvery = (steps: number) =>
      Math.floor(state.step / steps) > Math.floor(last.step / steps)
    const how = { loudness, pitch: RACCOON_PITCH }
    if (raccoon.flees && !last.raccoon?.flees) play("squeak", how)
    if (raccoon.way && isEvery(PATTER_EVERY)) play("patter", how)
    if (raccoon.does === "digs" && isEvery(RUSTLES_EVERY))
      play("rustle", { loudness })
  }

  /** How loud the goose, or whom it bites, is at a place. */
  const gooseLoudness = (state: GameState, at: Place) =>
    loudnessAt(state, at, HEARS_GOOSE)
  /** It honks out in the street while the front door is open: see gooseReturns.ts. */
  const hearHonksOutside = (last: GameState, state: GameState) => {
    const count = honksOutside(state, config)
    const street = frontDoorOf(world)?.to
    if (!street || count <= honksOutside(last, config)) return
    const outside = world.rooms[street.room].markers[street.marker]
    const loudness = gooseLoudness(state, outside)
    if (loudness > 0)
      play("goose", { loudness, syllable: HONKS[count % HONKS.length] })
  }
  const hearGoose = (last: GameState, state: GameState) => {
    const { goose } = state
    if (!isLooseGoose(goose)) return hearHonksOutside(last, state)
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
    const bittenIn = ({ players, guests }: GameState) => [
      // Who slips on an egg has bitten in their state too.
      ...players.filter(({ bitten }) => bitten && !bitten.by),
      ...guests.filter(({ bitten }) => bitten),
    ]
    const before = new Set(bittenIn(last).map(({ id }) => id))
    for (const { id, place } of bittenIn(state)) {
      if (before.has(id)) continue
      const loudness = gooseLoudness(state, place)
      if (loudness === 0) continue
      play("chomp", { loudness })
      play("yelp", { loudness })
    }
  }

  /** How loud the bees are, if there are any. */
  const beesHeard = (state: GameState) =>
    state.bees && placeIn(state) && !isNight(state)
      ? loudnessAt(state, state.bees.place, HEARS_BEES)
      : 0

  return { hearMice, hearRaccoon, hearGoose, hearBites, beesHeard }
}
