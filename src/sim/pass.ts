import type { Config } from "./config"
import { trayIdsOf } from "./cooking"
import { isWithin } from "./reach"
import type { Loose, Whereabouts } from "./state"
import { middleOf, type Furniture, type World } from "./world"

/*
 * The pass: the counter in the kitchen that breakfasts are set down on, ready to be carried
 * up. Each tray has a spot of its own on it, so there is always one free. What is on it is on
 * the floor as far as the state knows, right where the counter stands.
 */

/** A piece of the kitchen, if it has one. */
export const kitchenPiece = (
  { kitchen, rooms }: World,
  kind: Furniture["kind"],
): Furniture | undefined =>
  kitchen === undefined
    ? undefined
    : rooms[kitchen].furniture.find((each) => each.kind === kind)

export const passOf = (world: World): Furniture | undefined =>
  kitchenPiece(world, "pass")

/** Where a tray goes on it, by its id. */
export const spotOnPass = (
  world: World,
  id: string,
  config: Config,
): Extract<Loose, { kind: "floor" }> | undefined => {
  const pass = passOf(world)
  if (!pass) return undefined
  const { width, height } = config.breakfast.traySize
  const ids = trayIdsOf(config)
  const share = pass.width / ids.length
  return {
    kind: "floor",
    x: Math.round(pass.x + (ids.indexOf(id) + 0.5) * share - width / 2),
    y: Math.round(middleOf(pass).y - height / 2),
  }
}

/** Whether a tray stands on it. */
export const isOnPass = (
  world: World,
  at: Whereabouts,
  { breakfast: { traySize } }: Config,
): boolean => {
  const pass = passOf(world)
  return (
    pass !== undefined &&
    at.kind === "floor" &&
    isWithin(middleOf({ ...at, ...traySize }), pass)
  )
}
