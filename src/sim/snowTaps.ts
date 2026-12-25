import { saidAside } from "./aside"
import type { Config } from "./config"
import { nearestInReach } from "./reach"
import { bodyOf } from "./standing"
import type { Fighter, GameState, Player, SnowFight } from "./state"
import { frontDoorOf } from "./visitor"
import { distance, roomAt, type Place, type World } from "./world"

/*
 * What players do about a snowball fight in the lobby: see snowballs.ts. While the front
 * door is open there is snow enough for them too, and they throw some back at whoever is
 * nearest. With that shut, nobody listens to the snow any more but to them: who is told
 * to go goes home.
 */

export type SnowTap = Readonly<{
  kind: "throwSnow" | "hushFight"
  fighter: string
}>

type Around = Pick<GameState, "snowFight" | "doors">

/** Whether snow comes in, as the front door is open. */
export const isSnowIn = (world: World, { doors }: Pick<GameState, "doors">) => {
  const door = frontDoorOf(world)
  return door !== undefined && doors[door.id]
}

/** Those who are still at it in the room of somebody. */
const foesOf = (world: World, { snowFight }: Around, from: Place) =>
  (snowFight?.fighters ?? []).filter(
    ({ goesHome, place }) =>
      !goesHome && roomAt(world, place) === roomAt(world, from),
  )

/** The one beside a player who would go home if they told them to. */
export const hushFightTapOf = (
  world: World,
  state: Around,
  from: Place,
  config: Config,
): SnowTap | null => {
  if (!state.snowFight || isSnowIn(world, state)) return null
  const foes = foesOf(world, state, from).map((foe) => ({
    ...{ ...bodyOf(foe, config), id: foe.id },
  }))
  const foe = nearestInReach(from, foes, config)
  return foe ? { kind: "hushFight", fighter: foe.id } : null
}

/** The one at whom a player would throw a ball. They throw one at a time. */
export const throwTapOf = (
  world: World,
  state: Around,
  { id, place }: Player,
  { snow, unitsPerTile }: Config,
): SnowTap | null => {
  const { snowFight } = state
  if (!snowFight || !isSnowIn(world, state)) return null
  if (snowFight.balls.some(({ by }) => by === id)) return null
  const [foe] = foesOf(world, state, place)
    .map((each) => ({ id: each.id, far: distance(each.place, place) }))
    .filter(({ far }) => far <= snow.throwTiles * unitsPerTile)
    .toSorted((one, other) => one.far - other.far)
  return foe ? { kind: "throwSnow", fighter: foe.id } : null
}

/** A player who does either, from a step on. */
export const saysInSnow = (
  player: Player,
  { kind }: SnowTap,
  since: number,
): Player =>
  saidAside(player, kind === "throwSnow" ? "takeThat" : "takeItOutside", since)

/** How many steps a ball flies from one place to another. */
export const flightOf = (from: Place, to: Place, { snow }: Config): number =>
  Math.max(1, Math.ceil(distance(from, to) / snow.ballSpeed))

/** One who has had enough. */
export const sentHome = ({ way: _, ...fighter }: Fighter): Fighter => {
  void _
  return { ...fighter, goesHome: true }
}

export const withFighter = (
  fight: SnowFight,
  id: string,
  change: (fighter: Fighter) => Fighter,
): SnowFight => ({
  ...fight,
  fighters: fight.fighters.map((each) =>
    each.id === id ? change(each) : each,
  ),
})

type Fight = Pick<GameState, "snowFight">

export const hushFight = ({ snowFight }: Fight, { fighter }: SnowTap): Fight =>
  snowFight ? { snowFight: withFighter(snowFight, fighter, sentHome) } : {}

/** With the ball of a player in the air, which never misses. */
export const throwBack = (
  { snowFight }: Fight,
  { fighter }: SnowTap,
  { id, place }: Player,
  since: number,
  config: Config,
): Fight => {
  const foe = snowFight?.fighters.find((each) => each.id === fighter)
  if (!snowFight || !foe) return {}
  const ball = {
    ...{ by: id, at: fighter, from: place, to: foe.place, since },
    lands: since + flightOf(place, foe.place, config),
  }
  return { snowFight: { ...snowFight, balls: [...snowFight.balls, ball] } }
}
