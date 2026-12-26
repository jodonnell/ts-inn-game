import type { FightInput } from "@/src/outside/combat/sim/yard/input"
import type { Point } from "@/src/shared/sim/places"
import { ARENAS } from "@/src/outside/combat/sim/yard/arena"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { firstYard } from "@/src/outside/combat/sim/yard/create"
import {
  along,
  farBetween,
  meets,
  TURN,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { stepIn } from "@/src/outside/combat/sim/yard/step"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { doing, TILE } from "./play"

/*
 * Bots that play the yard, to know how hard it is. They see no more than somebody at the
 * screen, a fifth of a second late, and don't aim quite right either.
 */

export type Bot = (seen: Yard, id: string, step: number) => FightingInput

/** How late they see all of it, in steps, and how far off they aim, to either side. */
const LATE = 4
const OFF = 70

const nearest = <T extends Point>(from: Point, all: readonly T[]): T | null =>
  all.reduce<T | null>(
    (best, each) =>
      !best || farBetween(from, each) < farBetween(from, best) ? each : best,
    null,
  )

/** Shoots at whoever is nearest and can be seen. */
const aimIn = (yard: Yard, id: string, step: number): FightInput => {
  const own = yard.fighters[id]
  const { things } = ARENAS.front
  const foes = Object.values(yard.foes).filter(({ does }) => does !== "comes")
  const clear = foes.filter((foe) => meets(own, foe, things) === null)
  const foe = nearest(own, clear)
  if (!foe) return { aim: own.aim }
  const off = chance(yard.seed, `${id} off`, step >> 2, 2 * OFF + 1) - OFF
  return { aim: wayOf(wayTo(own, foe) + off), shoots: true }
}

/** Stands where it is and shoots. */
export const stands: Bot = (yard, id, step) => doing(aimIn(yard, id, step))

const WAYS = Array.from({ length: 16 }, (_, i) => (i * TURN) / 16)

/** How bad it is to be at a place soon: what is near, and what comes there. */
const dangerAt = (yard: Yard, at: Point): number => {
  let sum = 0
  for (const foe of Object.values(yard.foes)) {
    const far = farBetween(at, foe) / TILE
    sum += 7 / (0.3 + far * far)
    if (foe.does === "runs" || foe.does === "warns")
      for (let i = 1; i <= 5; i += 1) {
        const on = along(foe.way, i * TILE)
        const far = farBetween(at, { x: foe.x + on.x, y: foe.y + on.y }) / TILE
        if (far < 1.3) sum += 14 * (1.3 - far)
      }
  }
  for (const spit of Object.values(yard.spits))
    for (let i = 0; i <= 4; i += 1) {
      const on = along(spit.way, i * 0.8 * TILE)
      const far = farBetween(at, { x: spit.x + on.x, y: spit.y + on.y }) / TILE
      if (far < 1) sum += 9 * (1 - far)
    }
  for (const puddle of Object.values(yard.puddles))
    if (farBetween(at, puddle) < 1.1 * TILE) sum += 12
  const { size } = ARENAS.front
  const edge =
    Math.min(at.x, at.y, size.width - at.x, size.height - at.y) / TILE
  return sum + (edge < 4 ? (4 - edge) * 1.6 : 0)
}

/** Whether something that hurts is about to reach them. */
const isInDanger = (yard: Yard, own: Point): boolean =>
  Object.values(yard.foes).some(
    (foe) =>
      (foe.does === "runs" && farBetween(foe, own) < 2.7 * TILE) ||
      (foe.does !== "comes" && farBetween(foe, own) < 1.15 * TILE),
  ) ||
  Object.values(yard.spits).some(
    (spit) =>
      farBetween(spit, own) < 1.9 * TILE &&
      Math.abs(((wayTo(spit, own) - spit.way + 1.5 * TURN) % TURN) - TURN / 2) <
        TURN / 9,
  )

/** Goes where it is safest, and rolls out of the way, if it can roll at all. */
const moving =
  (canRoll: boolean): Bot =>
  (yard, id, step) => {
    const own = yard.fighters[id]
    const { things, size } = ARENAS.front
    const helps = canHelp(yard, id, YARD)
    const friend = Object.values(yard.fighters).find(({ down }) => down)
    let best = 0
    let least = Infinity
    for (const way of WAYS) {
      const on = along(way, 2.4 * TILE)
      const at = {
        x: Math.max(0, Math.min(size.width, own.x + on.x)),
        y: Math.max(0, Math.min(size.height, own.y + on.y)),
      }
      const isBlocked =
        meets(own, at, things, YARD.fighter.radius) !== null ? 30 : 0
      // It would rather go on as it does than turn round.
      const turn = Math.abs(((way - own.way + 1.5 * TURN) % TURN) - TURN / 2)
      const toFriend = friend && isUp(own) ? farBetween(at, friend) / TILE : 0
      const danger =
        dangerAt(yard, at) + isBlocked + turn / 900 + toFriend * 0.8
      if (danger < least) [best, least] = [way, danger]
    }
    const danger = isInDanger(yard, own)
    return doing(
      {
        ...aimIn(yard, id, step),
        ...(!(helps && !danger) && { way: best }),
        ...(canRoll && danger && { rolls: true }),
      },
      { interactHeld: helps },
    )
  }
export const rolls = moving(true)
export const walksOnly = moving(false)

/** How a game went: how many waves they got through, and how long it took, in seconds. */
export type Outcome = Readonly<{
  waves: number
  won: boolean
  seconds: number
  /** What each wave cost them all, in hearts. */
  lost: readonly number[]
  took: readonly number[]
}>

/** Has bots play from a wave on, until they are all down or have won. */
export const playOut = (
  bots: readonly Bot[],
  seed: number,
  /** The first wave, and the last one that they play. */
  { from = 0, to = Infinity }: Readonly<{ from?: number; to?: number }> = {},
): Outcome => {
  const players = bots.map((_, i) => `bot${i}`)
  let yard: Yard = {
    ...firstYard("front", { seed, players, step: 0 }),
    wave: from,
  }
  const arena = ARENAS.front
  const seen: Yard[] = []
  const lost: number[] = []
  const took: number[] = []
  const LONGEST = 20 * 60 * 12
  let step = 0
  for (; step < LONGEST; step += 1) {
    const { kind } = yard.phase
    if (kind === "lost" || kind === "won") break
    if (yard.wave > to) break
    seen.push(yard)
    if (seen.length > LATE) seen.shift()
    const inputs = Object.fromEntries(
      bots.map((bot, i) => [players[i], bot(seen[0], players[i], step)]),
    )
    const next = stepIn(arena, yard, step, inputs, YARD)
    for (const id of players) {
      const less = yard.fighters[id].hearts - next.fighters[id].hearts
      if (less > 0) lost[yard.wave] = (lost[yard.wave] ?? 0) + less
    }
    took[yard.wave] = (took[yard.wave] ?? 0) + 1 / 20
    yard = next
  }
  const won = yard.phase.kind === "won"
  return {
    ...{ won, seconds: step / 20, lost, took },
    waves: won ? arena.waves.length : yard.wave,
  }
}
