import { TURN } from "./geometry"

/** What a player does in a step of a fight, besides walking and holding E as in the inn. */
export type FightInput = Readonly<{
  /** Where they aim: see geometry.ts. */
  aim: number
  /** Which way they walk, if a stick says it. It goes before what the keys say. */
  way?: number
  /** They hold the trigger. */
  shoots?: true
  /** These went down since the last step. */
  rolls?: true
  reloads?: true
  starts?: true
  /**
   * The same of what is only there where one goes out: the other weapon, the next one out of
   * the backpack, and a bandage.
   */
  swaps?: true
  takes?: true
  binds?: true
}>

const isWay = (data: unknown): data is number =>
  Number.isInteger(data) && Number(data) >= 0 && Number(data) < TURN

const PRESSES = [
  ...(["shoots", "rolls", "reloads", "starts"] as const),
  ...(["swaps", "takes", "binds"] as const),
]

/** What of it is in data that may have come over the network, or nothing if that is malformed. */
export const fightIn = (sent: unknown): FightInput | undefined => {
  if (typeof sent !== "object" || sent === null || Array.isArray(sent))
    return undefined
  const own = (key: keyof FightInput): unknown =>
    Object.hasOwn(sent, key)
      ? (sent as Record<string, unknown>)[key]
      : undefined
  const [aim, way] = [own("aim"), own("way")]
  if (!isWay(aim)) return undefined
  return {
    // Never the zero below zero
    aim: aim + 0,
    ...(isWay(way) && { way: way + 0 }),
    ...Object.fromEntries(
      PRESSES.filter((key) => own(key) === true).map((key) => [key, true]),
    ),
  }
}
