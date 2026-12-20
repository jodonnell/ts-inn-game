import { comeBack, goAway } from "./away"
import { CONFIG, type Config } from "./config"
import { inputOf, type Inputs, type PlayerInput } from "./input"
import { shared } from "./shared"
import type { GameState, Player } from "./state"
import type { Strike } from "./storm"

/*
 * The opening scene, before play begins. It starts with the game's first step,
 * so the state alone says how far it is, and every window shows the same of it.
 */

/** Its parts in order. How long each takes is in `CONFIG.scene`. */
export const SCENE_PARTS = [
  /** A black screen. The bell at the desk rings once. */
  "bell",
  /** Still black: a clap of thunder. */
  "thunder",
  /** Still black: the bell rings twice more. */
  "moreBells",
  /** The picture appears: the manager in bed, in the dark. */
  "dark",
  /** Lightning flashes through the window. */
  "lightning",
  /** Its thunder comes, as this starts. */
  "secondThunder",
  /** "One minute!" */
  "shout",
  /** Still in bed, they see the texts of their staff. */
  "texts",
  /** They get up. Then play begins. */
  "getUp",
] as const

export type ScenePart = (typeof SCENE_PARTS)[number]

/** The step at which a part starts. */
const startOf = (part: ScenePart, { scene }: Config) =>
  SCENE_PARTS.slice(0, SCENE_PARTS.indexOf(part)).reduce(
    (sum, each) => sum + scene.steps[each],
    0,
  )

/** Where the scene is. */
export type SceneMoment = Readonly<{
  part: ScenePart
  /** How far into this part it is: in seconds, and as a share from 0 to 1. */
  seconds: number
  share: number
}>

/**
 * The part of the opening scene that a state is in, or null once play has
 * begun. `alpha` is how far a picture is past the state, in steps.
 */
export const sceneAt = (
  { step, playFrom }: Pick<GameState, "step" | "playFrom">,
  alpha = 0,
  config: Config = CONFIG,
): SceneMoment | null => {
  if (playFrom !== null) return null
  const part =
    SCENE_PARTS.findLast((each) => startOf(each, config) <= step) ??
    SCENE_PARTS[0]
  const steps = step + alpha - startOf(part, config)
  return {
    part,
    seconds: steps / config.stepsPerSecond,
    share: steps / config.scene.steps[part],
  }
}

/** The steps in which the bell rings. */
export const sceneRings = (config: Config = CONFIG): readonly number[] => {
  const again = startOf("moreBells", config)
  // The first is in the game's first step, as nothing is heard of a first state.
  return [1, again, again + config.scene.ringsApart]
}

/** The steps in which the texts of their staff come: one is sick, one quits. */
export const sceneTexts = (config: Config = CONFIG): readonly number[] => {
  const first = startOf("texts", config)
  return [first, first + config.scene.textsApart]
}

/**
 * Its lightning, and the thunder that follows. The first flashes behind the
 * black screen, so only its thunder is noticed.
 */
export const sceneStrikes = (config: Config = CONFIG): readonly Strike[] => {
  const { clapAfter, steps } = config.scene
  return [
    { step: startOf("thunder", config) - clapAfter, thunderAfter: clapAfter },
    { step: startOf("lightning", config), thunderAfter: steps.lightning },
  ]
}

/** Whoever is away asks for nothing, and isn't waited for. */
const stepViewer = (player: Player, input: PlayerInput): Player => {
  if (input.away) return goAway(player, input.away)
  const viewer = comeBack(player)
  return input.interactPressed && !viewer.skips
    ? { ...viewer, skips: true }
    : viewer
}
const begin = ({ skips: _, ...player }: Player): Player => {
  void _
  return player
}

/**
 * The state after a step of the scene. Nobody can do anything yet, and the inn
 * stands still. Pressing interact asks to skip the scene, which ends at once
 * when everyone there has, and otherwise by itself.
 *
 * Play then begins the same either way. The press is used up, so holding on
 * does nothing in play.
 */
export const stepScene = (
  state: GameState,
  inputs: Inputs,
  config: Config,
): GameState => {
  const step = state.step + 1
  const players = state.players.map((player) =>
    stepViewer(player, inputOf(inputs, player.id)),
  )
  const length = SCENE_PARTS.reduce(
    (sum, part) => sum + config.scene.steps[part],
    0,
  )
  return step >= length || players.every(({ skips, away }) => skips || away)
    ? { ...state, step, playFrom: step, players: players.map(begin) }
    : { ...state, step, players: shared(state.players, players) }
}
