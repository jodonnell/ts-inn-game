import { dayOf, timeAfter } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * The good things of the inn. They are set out on the day on which the bank sends its
 * valuer, see valuer.ts, and put away again as that day is over. They are carried and put
 * down like bags, among which the state keeps them, and never thrown away.
 */

const GOOD_KINDS = [
  ...(["goldClock", "vase", "candlestick"] as const),
  ...(["bust", "gramophone"] as const),
]
export type GoodKind = (typeof GOOD_KINDS)[number]

export const GOODS: readonly Readonly<{ id: string; kind: GoodKind }>[] =
  GOOD_KINDS.map((kind) => ({ id: `good-${kind}`, kind }))

/** Which good thing something is, by its id, if it is any. */
export const goodKindOf = (id: string): GoodKind | undefined =>
  GOODS.find((good) => good.id === id)?.kind

export const isGood = (id: string): boolean => goodKindOf(id) !== undefined

/** All that is kept among the bags but the good things. */
const withoutGoods = (bags: GameState["bags"]): GameState["bags"] =>
  Object.fromEntries(Object.entries(bags).filter(([id]) => !isGood(id)))

/** Each good thing where it belongs, with its middle there. */
const setOut = (
  { goods = [] }: World,
  { goodSize: { width, height } }: Config,
): GameState["bags"] =>
  Object.fromEntries(
    goods.map(({ x, y }, i) => [
      GOODS[i].id,
      { kind: "floor", x: x - width / 2, y: y - height / 2 },
    ]),
  )

/** The state without him and the good things, once his day is over. */
export const withGoodsPutAway = (
  state: GameState,
  config: Config,
): GameState => {
  if (!state.valuer) return state
  const today = dayOf(timeAfter(state, config), config)
  if (today <= state.valuer.day) return state
  const { valuer: _, ...others } = state
  void _
  return { ...others, bags: withoutGoods(state.bags) }
}

/** The good things by the end of a step, which are there as his day begins. */
export const stepGoods = (
  world: World,
  state: GameState,
  config: Config,
): Partial<GameState> => {
  const { troubles, valuer, bags } = state
  const today = dayOf(timeAfter(state, config), config)
  const isHisDay =
    troubles.day === today && troubles.due.some(({ id }) => id === "valuer")
  if (valuer || !isHisDay || !world.goods || !world.wayOut) return {}
  return {
    valuer: { day: today },
    bags: { ...bags, ...setOut(world, config) },
  }
}
