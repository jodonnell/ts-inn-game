import type { Config } from "./config"
import { litterIn } from "./litter"
import { deal, randomBelow } from "@/src/shared/sim/random"
import type { GameState } from "./state"
import { isOverlapping, type Litter, type World } from "./world"

/*
 * How things come to lie on the floor of a guest room: each somewhere it may, and
 * none on another. All of it is drawn.
 */

type Around = Pick<
  GameState,
  | "litter"
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "keepsakes"
  | "linen"
  | "numbers"
  | "random"
>

/** The things of a room that are where they belong, and can land on its floor. */
export const looseIn = (
  { rooms }: World,
  { litter }: Pick<GameState, "litter">,
  room: string,
): Litter[] =>
  rooms[room].litter.filter(
    ({ id, landsAt = [] }) =>
      landsAt.length > 0 && litter[id].kind === "putAway",
  )

/**
 * The state with these things of a room on its floor, one after another. One that
 * has no place left stays where it belongs.
 */
export const strew = <T extends Around>(
  world: World,
  state: T,
  room: string,
  things: readonly Litter[],
  config: Config,
): T =>
  things.reduce((current, thing) => {
    const lying = litterIn(world, current, room, config)
    const free = (thing.landsAt ?? []).filter((at) =>
      lying.every((other) => !isOverlapping({ ...thing, ...at }, other)),
    )
    if (free.length === 0) return current
    const { value, random } = randomBelow(current.random, free.length)
    const { x, y } = free[value]
    const at = { kind: "floor", x, y } as const
    return { ...current, random, litter: { ...current.litter, [thing.id]: at } }
  }, state)

/** The same with so many of the things that can land there, but for the towels. */
export const strewSome = <T extends Around>(
  world: World,
  state: T,
  room: string,
  count: number,
  config: Config,
): T => {
  const others = looseIn(world, state, room).filter(
    ({ kind }) => kind !== "towels",
  )
  const { dealt, random } = deal(
    others,
    Math.min(count, others.length),
    state.random,
  )
  return strew(world, { ...state, random }, room, dealt, config)
}
