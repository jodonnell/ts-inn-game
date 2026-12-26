import type { Config } from "./config"
import { hasOnMenu } from "./menu"
import { isWithin } from "./reach"
import type { GameState, Loose, Whereabouts } from "./state"
import { middleOf, type Furniture, type Place, type World } from "./world"

/*
 * The pass: the counter in the kitchen that trays are set down on, ready to be carried up. It
 * has room for a few, side by side. The chef puts what he has made there, and once the heat
 * lamp hangs over it, so can players: see warmer.ts. What is on it is on the floor as far as
 * the state knows, right where the counter stands.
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

/** The middles of all the spots on it, from the left. */
export const placesOnPass = (
  world: World,
  { breakfast: { onPass } }: Config,
): readonly Place[] => {
  const pass = passOf(world)
  if (!pass) return []
  // As the counter goes less far to the front than its piece of the floor
  const y = Math.round(pass.y + 0.4 * pass.height)
  return Array.from({ length: onPass }, (_, i) => ({
    x: Math.round(pass.x + ((i + 0.5) / onPass) * pass.width),
    y,
  }))
}

type OnFloor = Extract<Loose, { kind: "floor" }>

/** Where the next tray goes on it, or undefined while it is full. */
export const freeOnPass = (
  world: World,
  { trays }: Pick<GameState, "trays">,
  config: Config,
): OnFloor | undefined => {
  const { width, height } = config.breakfast.traySize
  const there = Object.values(trays).filter((tray) =>
    isOnPass(world, tray, config),
  )
  return placesOnPass(world, config)
    .map(({ x, y }): OnFloor => ({
      ...{ kind: "floor", x: x - width / 2, y: y - height / 2 },
    }))
    .find(
      ({ x }) => !there.some((tray) => tray.kind === "floor" && tray.x === x),
    )
}

/** A tray that is set down there after a step, which the lamp keeps warm if there is one. */
export const setOnPass = <T extends object>(
  spot: OnFloor,
  food: T,
  { kitchen }: Pick<GameState, "kitchen">,
  step: number,
): T & OnFloor & Readonly<{ warm?: number }> => ({
  ...{ ...food, ...spot },
  ...(hasOnMenu(kitchen ?? {}, "warmer") && { warm: step + 1 }),
})

/** Whether a tray stands on it. */
export const isOnPass = (
  world: World,
  at: Whereabouts | undefined,
  { breakfast: { traySize } }: Config,
): boolean => {
  const pass = passOf(world)
  return (
    pass !== undefined &&
    at?.kind === "floor" &&
    isWithin(middleOf({ ...at, ...traySize }), pass)
  )
}
