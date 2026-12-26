import type { FightingInputs } from "../yard/input"
import { createGame, type GameState } from "../state"
import type { World } from "../world"
import type { Point } from "@/src/shared/sim/places"
import { chance } from "../yard/chance"
import { firstYard } from "../yard/create"
import { farBetween } from "../yard/geometry"
import { YARD } from "../yard/numbers"
import { isClear } from "../yard/paths"
import type { Fighter, Foe, Yard } from "../yard/state"
import { stepIn } from "../yard/step"
import { placeAt } from "./map/places"
import { NIGHTS, townOn, type Town } from "./map/town"

/*
 * A walk through the town, to look at it, with guests who never checked out about. They
 * stand where they are until they see somebody, and come back after a while. All else is as
 * in the yard. It is never saved, and nothing is taken home from it.
 */

const TILE = 3200
/** Within so far they see who isn't behind something, */
const SEES = 9.5 * TILE
/** and hear who is. */
const HEARS = 4.5 * TILE
/** Shots reach no further, so who is further off is of no matter. */
const REACH = 16 * TILE
/** For so many steps who was shot at knows of it. */
const KNOWS = 160
/** So often one comes back who has burst, if everybody is so far away. */
const BACK = { every: 600, away: 24 * TILE }
/** So often who is at the inn's door gets a heart. */
const HEALS = 60

const foeAt = ({ x, y, kind }: Town["posts"][number], step: number): Foe => ({
  ...{ x, y, kind, does: "walks", since: step, way: 1024 },
  ...{ left: YARD.foes[kind].left, ready: step },
})

type Stroll = NonNullable<Yard["stroll"]>
const firstStroll = (
  stroll: Stroll,
  options: Readonly<{ seed: number; players: readonly string[]; step: number }>,
): Yard => {
  const { arena, posts } = townOn(stroll.night)
  const { step } = options
  return {
    ...firstYard("stroll", options, arena),
    phase: { kind: "fight", since: step },
    stroll,
    foes: stroll.quiet
      ? {}
      : Object.fromEntries(posts.map((post) => [post.id, foeAt(post, step)])),
  }
}

/** A game that is a stroll from the start. */
export const strollInTown = (
  world: World,
  {
    isQuiet = false,
    night,
    ...options
  }: Readonly<{
    seed: number
    players: readonly string[]
    /** Nobody else is about. */
    isQuiet?: boolean
    /** Which it is of those of the map, or any. */
    night?: number
  }>,
): GameState => {
  const game = createGame(world, options)
  const which = night ?? chance(options.seed, "night", 0, NIGHTS)
  const stroll = {
    night: which % NIGHTS,
    ...(isQuiet && { quiet: true as const }),
  }
  return { ...game, yard: firstStroll(stroll, { ...options, step: game.step }) }
}

const nearest = (fighters: readonly Fighter[], at: Point) =>
  Math.min(...fighters.map((fighter) => farBetween(fighter, at)))

/** Heals who stands at the inn's door, a heart at a time. */
const healed = (fighters: Yard["fighters"]): Yard["fighters"] =>
  Object.fromEntries(
    Object.entries(fighters).map(([id, fighter]) => {
      const place = placeAt({ x: fighter.x / TILE, y: fighter.y / TILE })
      const isHealed =
        place?.id === "inn" &&
        !fighter.down &&
        fighter.hearts < YARD.fighter.hearts
      return [
        id,
        isHealed ? { ...fighter, hearts: fighter.hearts + 1 } : fighter,
      ]
    }),
  )

/** Whoever has burst stands there again, where nobody sees them come. */
const comeBack = (yard: Yard, town: Town, now: number): Yard["foes"] => {
  const fighters = Object.values(yard.fighters)
  const back = town.posts.filter(
    (post) => !yard.foes[post.id] && nearest(fighters, post) > BACK.away,
  )
  if (back.length === 0) return yard.foes
  return {
    ...yard.foes,
    ...Object.fromEntries(back.map((post) => [post.id, foeAt(post, now)])),
  }
}

/** One step of a stroll, from the state of the game at `step` on. */
export const stepStroll = (
  yard: Yard,
  stroll: Stroll,
  step: number,
  inputs: FightingInputs,
): Yard => {
  const now = step + 1
  const town = townOn(stroll.night)
  const { arena } = town
  const fighters = Object.values(yard.fighters)
  const all = Object.entries(yard.foes)
  const near = all.filter(([, foe]) => nearest(fighters, foe) < REACH)
  const awake = new Set(
    near.flatMap(([id, foe]) => {
      const isBusy =
        foe.does !== "walks" ||
        foe.push !== undefined ||
        (foe.hit !== undefined && now - foe.hit < KNOWS)
      const sees = fighters.some((fighter) => {
        const far = farBetween(fighter, foe)
        if (far < HEARS) return true
        const stops = arena.stops ?? arena.things
        return (
          far < SEES && isClear({ ...arena, things: stops }, foe, fighter, 0)
        )
      })
      return isBusy || sees ? [id] : []
    }),
  )
  const next = stepIn(
    arena,
    { ...yard, foes: Object.fromEntries(near) },
    ...([step, inputs, YARD] as const),
  )
  if (yard.phase.kind === "lost" && next.phase.kind !== "lost")
    return firstStroll(stroll, {
      seed: next.seed,
      players: Object.keys(yard.fighters),
      step: now,
    })
  const foes: Record<string, Foe> = {}
  const isNear = new Set(near.map(([id]) => id))
  for (const [id, foe] of all) {
    const moved = isNear.has(id) ? next.foes[id] : foe
    // Who has seen nobody stays as they are, unless they were shot at.
    if (moved) foes[id] = awake.has(id) || moved.left < foe.left ? moved : foe
  }
  const stepped = { ...next, foes }
  return {
    ...stepped,
    ...(now % HEALS === 0 && { fighters: healed(next.fighters) }),
    ...(now % BACK.every === 0 &&
      !stroll.quiet && { foes: comeBack(stepped, town, now) }),
  }
}
