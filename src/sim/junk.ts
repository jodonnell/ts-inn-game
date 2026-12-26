import type { Config } from "./config"
import type { Work } from "./jobs"
import type { GameState } from "./state"
import type { Junk, World } from "./world"

/*
 * The junk in the cellar, which players break up. It is gone for good then, and what is left
 * of it is the inn's.
 */

const known = new WeakMap<World, ReadonlyMap<string, Junk>>()

/** All junk that there is at first, by its ids. */
export const junkOf = (world: World): ReadonlyMap<string, Junk> => {
  const found =
    known.get(world) ??
    new Map(
      Object.values(world.rooms).flatMap(({ junk = [] }) =>
        junk.map((piece) => [piece.id, piece] as const),
      ),
    )
  known.set(world, found)
  return found
}

type WithJunk = Pick<GameState, "junk">

/** How much work a piece has had: none if it is gone. */
export const workOnJunk = ({ junk }: WithJunk, id: string): number => {
  const piece = Object.hasOwn(junk, id) ? junk[id] : "gone"
  return piece === "gone" ? 0 : piece.work
}

/** The junk after a step, given what was worked on. Unlike other jobs it loses no work. */
export const stepJunk = (
  world: World,
  { junk }: WithJunk,
  worked: readonly Work[],
  { cellar }: Config,
): GameState["junk"] =>
  worked.reduce((now, { job: id, work: done }) => {
    const piece = junkOf(world).get(id)
    if (!piece || now[id] === "gone") return now
    const work = workOnJunk({ junk: now }, id) + done
    const isGone = work >= cellar.junk[piece.kind].workSteps
    return { ...now, [id]: isGone ? "gone" : { work } }
  }, junk)

/** How much of each there is, or is needed. */
export type Stock = Readonly<{ wood: number; metal: number }>

/** The wood and metal there is to spend: all that the junk gave that is gone, less what was spent. */
export const stockOf = (
  world: World,
  { junk, junkSpent }: Pick<GameState, "junk" | "junkSpent">,
  { cellar }: Config,
): Stock => {
  const gone = [...junkOf(world).values()].filter(
    ({ id }) => junk[id] === "gone",
  )
  const inAll = (of: keyof Stock) =>
    gone.reduce((sum, { kind }) => sum + cellar.junk[kind][of], 0)
  const { wood = 0, metal = 0 } = junkSpent ?? {}
  return { wood: inAll("wood") - wood, metal: inAll("metal") - metal }
}

/** Whether there has ever been any wood or metal, as each piece that is broken up gives some. */
export const hasHadStock = ({ junk }: WithJunk): boolean =>
  Object.values(junk).includes("gone")

/** Whether there is any wood or metal, or still something that gives some. */
export const isAnyLeft = (
  world: World,
  state: Pick<GameState, "junk" | "junkSpent">,
  config: Config,
): boolean => {
  const { wood, metal } = stockOf(world, state, config)
  const isGone = (id: string) => state.junk[id] === "gone"
  return wood + metal > 0 || ![...junkOf(world).keys()].every(isGone)
}

/** What is kept once some of it is spent, or sold for this. */
export const spend = (
  { junkSpent }: Pick<GameState, "junkSpent">,
  { wood, metal }: Stock,
  pays = 0,
): Pick<GameState, "junkSpent"> => {
  const before = junkSpent ?? { wood: 0, metal: 0, paid: 0 }
  if (wood + metal === 0) return { ...(junkSpent && { junkSpent }) }
  return {
    junkSpent: {
      ...before,
      wood: before.wood + wood,
      metal: before.metal + metal,
      paid: before.paid + pays,
    },
  }
}

/**
 * How many blows land from one state to the next, on whatever is hit then. That goes by the
 * time alone, so it is seen and heard at once, and for everybody.
 */
export const hitsBetween = (
  before: Pick<GameState, "step">,
  after: Pick<GameState, "step">,
  { cellar: { hitEvery } }: Config,
): number =>
  Math.floor(after.step / hitEvery) - Math.floor(before.step / hitEvery)
