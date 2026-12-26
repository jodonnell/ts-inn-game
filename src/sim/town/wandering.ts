import type { Arena } from "../yard/arena"
import { chance } from "../yard/chance"
import { isUp } from "../yard/fighters"
import { stepFoes } from "../yard/foes"
import { along, farBetween, slide, TURN, turned, wayTo } from "../yard/geometry"
import type { Numbers } from "../yard/numbers"
import { isClear, wayRound } from "../yard/paths"
import type { Fighter, Foe, Yard } from "../yard/state"
import { NIGHT } from "./numbers"
import type { Mind, Night } from "./state"

/*
 * Who is about in the street: they wander where they belong until they notice somebody, by
 * looking, by a shot, or as they are hit. From then on they do as the guests in the yard do,
 * until whoever it was has got away.
 */

type Around = Readonly<{
  ways: Arena
  flights: Arena
  now: number
  numbers: Numbers
}>

/** Whether they see somebody, or feel that they are there. */
const notices = (foe: Foe, fighter: Fighter, { flights }: Around): boolean => {
  const far = farBetween(foe, fighter)
  if (far > NIGHT.sees) return false
  const isBefore = Math.abs(turned(foe.way, wayTo(foe, fighter))) <= NIGHT.wide
  return (far <= NIGHT.feels || isBefore) && isClear(flights, foe, fighter, 0)
}

/** Since when they are after somebody by now, if they are. */
const afterNow = (
  { after }: Mind,
  foe: Foe,
  up: readonly Fighter[],
  shots: readonly Fighter[],
  around: Around,
): number | undefined => {
  const { now, flights } = around
  if (after === undefined) {
    const isRoused =
      foe.hit === now ||
      shots.some((fighter) => farBetween(foe, fighter) <= NIGHT.hears) ||
      up.some((fighter) => notices(foe, fighter, around))
    return isRoused ? now : undefined
  }
  const isSeen = up.some(
    (fighter) =>
      farBetween(foe, fighter) <= NIGHT.loses &&
      isClear(flights, foe, fighter, 0),
  )
  if (isSeen || foe.hit === now) return now
  return now - after >= NIGHT.forgets ? undefined : after
}

/** They go about where they belong, and stand now and then. */
const wander = (
  foe: Foe,
  id: string,
  mind: Mind,
  seed: number,
  { ways, now, numbers }: Around,
): Foe => {
  // Whoever comes back to their senses in the middle of something ends that.
  const { trick: _, push: __, ...rest } = foe
  void [_, __]
  const calm: Foe =
    foe.does === "walks" ? rest : { ...rest, does: "walks", since: now }
  const slot = Math.floor(now / NIGHT.thinks)
  const isHome = farBetween(foe, mind) <= mind.wanders + 600
  if (isHome && chance(seed, `${id} stands`, slot, 100) < 45) return calm
  const by = along(
    chance(seed, `${id} way`, slot, TURN),
    chance(seed, `${id} far`, slot, mind.wanders + 1),
  )
  const goal = { x: mind.x + by.x, y: mind.y + by.y }
  const { radius } = numbers.foes[foe.kind]
  // Where they turn round for nothing nobody goes.
  if (farBetween(foe, goal) < 400) return calm
  const way = wayRound(ways, foe, goal, radius)
  const speed = isHome ? NIGHT.wanders : 2 * NIGHT.wanders
  return { ...calm, way, ...slide(ways, foe, along(way, speed), radius) }
}

type About = Readonly<{ yard: Yard; night: Night }>

/** All of them after a step. `fired` has who has shot in it. */
export const stepWandering = (
  { yard, night }: About,
  fired: readonly string[],
  around: Around,
): Readonly<{
  foes: Yard["foes"]
  spits: Yard["spits"]
  minds: Night["minds"]
}> => {
  const { now, ways, numbers } = around
  const { seed } = yard
  const up = Object.values(yard.fighters).filter(isUp)
  const shots = fired.map((id) => yard.fighters[id])
  const minds: Record<string, Mind> = {}
  const roused: Record<string, Foe> = {}
  const calm: Record<string, Foe> = {}
  for (const id in yard.foes) {
    const foe = yard.foes[id]
    const { after: _, ...mind } = night.minds[id] ?? {
      ...{ x: foe.x, y: foe.y, wanders: 0 },
    }
    void _
    const after = afterNow(night.minds[id] ?? mind, foe, up, shots, around)
    minds[id] = after === undefined ? mind : { ...mind, after }
    if (after === undefined) calm[id] = wander(foe, id, mind, seed, around)
    else roused[id] = foe
  }
  const { foes, spits } = stepFoes(
    { foes: roused, fighters: yard.fighters, spits: yard.spits },
    { arena: ways, seed, now, numbers },
  )
  return {
    // Each where it was before, as the order counts for who meets a shot first
    foes: Object.fromEntries(
      Object.keys(yard.foes).map((id) => [id, foes[id] ?? calm[id]]),
    ),
    ...{ spits, minds },
  }
}
