import {
  NO_INPUT,
  ownField,
  PLAIN_INPUT,
  readInput,
  type InputKind,
  type PlayerInput,
} from "@/src/shared/sim/input"
import { TURN } from "./geometry"

/** What a player does in a step of a fight, besides walking and holding E as in the inn. */
export type FightInput = Readonly<{
  /** Where they aim: see geometry.ts. */
  aim: number
  /** Which way they walk, if a stick says it. It goes before what the keys say. */
  way?: number
  /** They hold the trigger, which is all that counts in the yard. */
  shoots?: true
  /** These went down since the last step: the trigger, which is all that counts outside, */
  fires?: true
  /** and these. */
  rolls?: true
  reloads?: true
  starts?: true
  /** The same of what is only there where one goes out: the weapon one had last, and a bandage. */
  swaps?: true
  binds?: true
  /** What they take in hand: the pistol, the scythe, or what they have found: see raid/arms.ts. */
  draws?: 1 | 2 | 3
  /** The next of all that they have, or the one before. */
  turns?: 1 | -1
}>

/** What one player does in one step, where there may be a fight. */
export type FightingInput = PlayerInput & Readonly<{ fight?: FightInput }>
/** Each player's, by player id. */
export type FightingInputs = Readonly<Record<string, FightingInput>>

const isWay = (data: unknown): data is number =>
  Number.isInteger(data) && Number(data) >= 0 && Number(data) < TURN

const PRESSES = [
  ...(["shoots", "fires", "rolls", "reloads", "starts"] as const),
  ...(["swaps", "binds"] as const),
]

/** What of it is in data that may have come over the network, or nothing if that is malformed. */
const fightIn = (sent: unknown): FightInput | undefined => {
  if (typeof sent !== "object" || sent === null || Array.isArray(sent))
    return undefined
  const own = (key: keyof FightInput): unknown =>
    Object.hasOwn(sent, key)
      ? (sent as Record<string, unknown>)[key]
      : undefined
  const [aim, way] = [own("aim"), own("way")]
  const [draws, turns] = [own("draws"), own("turns")]
  if (!isWay(aim)) return undefined
  return {
    // Never the zero below zero
    aim: aim + 0,
    ...(isWay(way) && { way: way + 0 }),
    ...((draws === 1 || draws === 2 || draws === 3) && { draws }),
    ...((turns === 1 || turns === -1) && { turns }),
    ...Object.fromEntries(
      PRESSES.filter((key) => own(key) === true).map((key) => [key, true]),
    ),
  }
}

const readFighting = (sent: unknown): FightingInput | null => {
  const input = readInput(sent)
  const fight = fightIn(ownField(sent, "fight"))
  return input && fight ? { ...input, fight } : input
}

/** The same as `inputOf`, with what they do in a fight. */
export const fightingOf = (inputs: unknown, playerId: string): FightingInput =>
  readFighting(ownField(inputs, playerId)) ?? NO_INPUT

/** Where they aim is always a little different. */
const goesOnFighting = (before?: FightInput, next?: FightInput) =>
  before?.way === next?.way &&
  before?.shoots === next?.shoots &&
  !next?.fires &&
  !next?.rolls &&
  !next?.reloads &&
  !next?.starts &&
  !next?.swaps &&
  !next?.draws &&
  !next?.turns &&
  !next?.binds

/** The input of a game in which there may be a fight. */
export const FIGHTING: InputKind = {
  read: readFighting,
  goesOn: (before: FightingInput, next: FightingInput) =>
    PLAIN_INPUT.goesOn(before, next) &&
    goesOnFighting(before.fight, next.fight),
  isWalking: (input: FightingInput) =>
    PLAIN_INPUT.isWalking(input) ||
    input.fight?.way !== undefined ||
    !!input.fight?.shoots,
  heldOn({ fight, ...input }: FightingInput): FightingInput {
    const held = PLAIN_INPUT.heldOn(input)
    if (!fight) return held
    const { aim, way, shoots } = fight
    return {
      ...held,
      fight: {
        aim,
        ...(way !== undefined && { way }),
        ...(shoots && { shoots }),
      },
    }
  },
}
