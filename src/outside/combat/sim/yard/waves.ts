import type { FightingInputs } from "./input"
import type { Point } from "@/src/shared/sim/places"
import type { Arena, Wave } from "./arena"
import { chance } from "./chance"
import { firstYard } from "./create"
import { isUp } from "./fighters"
import { farBetween, meets } from "./geometry"
import type { Numbers } from "./numbers"
import type { Fighter, Foe, FoeKind, Phase, Yard } from "./state"

/* Who comes when, and what is once a wave is over, or everybody is down. */

const percent = (number: number, share: number) =>
  Math.round((number * share) / 100)

/** How many of each kind come, for so many players. The last one is alone in any case. */
const comersOf = (
  { foes }: Wave,
  many: number,
  { waves }: Numbers,
): readonly Readonly<{ kind: FoeKind; many: number }>[] =>
  (["last", "runner", "spitter"] as const).flatMap((kind) => {
    const alone = foes[kind] ?? 0
    const all =
      many > 1 && kind !== "last" ? percent(alone, waves.forTwo) : alone
    return all > 0 ? [{ kind, many: all }] : []
  })

/** How many come in a wave in all. */
export const comeIn = (wave: Wave, many: number, numbers: Numbers) =>
  comersOf(wave, many, numbers).reduce((sum, { many }) => sum + many, 0)

/** Of which kind the next one is: all kinds are spread over the whole wave. */
const kindOf = (
  wave: Wave,
  come: number,
  many: number,
  numbers: Numbers,
): FoeKind => {
  const comers = comersOf(wave, many, numbers)
  const came = comers.map(() => 0)
  let next = 0
  for (let i = 0; i <= come; i += 1) {
    next = 0
    comers.forEach(({ many }, at) => {
      if (came[at] / many < came[next] / comers[next].many) next = at
    })
    came[next] += 1
  }
  return comers[next].kind
}

/** Places that are tried for each who comes in */
const TRIES = 12

/** Where they climb in: at the edge, away from who fights. */
const placeFor = (
  { size, things }: Arena,
  { seed, fighters }: Yard,
  id: string,
  radius: number,
  { waves }: Numbers,
): Point => {
  let best: Point | null = null
  let most = -1
  for (let i = 0; i < TRIES; i += 1) {
    const side = chance(seed, `${id} side`, i, 4)
    const along = side % 2 === 0 ? size.width : size.height
    const at = radius + chance(seed, `${id} at`, i, along - 2 * radius)
    const [low, high] = [radius, along - radius]
    const place = [
      { x: at, y: low },
      { x: size.width - radius, y: at },
      { x: at, y: size.height - radius },
      { x: low, y: Math.min(at, high) },
    ][side]
    if (meets(place, { x: place.x + 1, y: place.y }, things, radius) !== null)
      continue
    const far = Math.min(
      ...Object.values(fighters)
        .filter(isUp)
        .map((fighter) => farBetween(fighter, place)),
    )
    if (far > waves.away) return place
    if (far > most) [best, most] = [place, far]
  }
  return best ?? { x: radius, y: radius }
}

const comer = (arena: Arena, yard: Yard, now: number, numbers: Numbers) => {
  const { wave, come, many } = yard
  const kind = kindOf(arena.waves[wave], come, many, numbers)
  const id = `${wave}-${come}`
  const { radius, left } = numbers.foes[kind]
  const place = placeFor(arena, yard, id, radius, numbers)
  const foe: Foe = {
    ...{ ...place, kind, does: "comes", since: now, way: 0 },
    left:
      kind === "last" && many > 1 ? percent(left, numbers.waves.forTwo) : left,
    ready: now + numbers.foes.comes,
  }
  return { id, foe }
}

/** Up again, with so many hearts, and left alone for a moment. */
export const gotUp = (
  fighter: Fighter,
  hearts: number,
  now: number,
): Fighter => {
  const { down: _, ...rest } = fighter
  void _
  return { ...rest, hearts, hurt: now }
}

/** Those who are down are helped by whoever holds E beside them. */
export const stepHelp = (
  fighters: Yard["fighters"],
  inputs: FightingInputs,
  now: number,
  { fighter: { helpReach, helpSteps, helpedTo, hearts } }: Numbers,
): Yard["fighters"] => {
  const all = Object.entries(fighters)
  if (!all.some(([, { down }]) => down)) return fighters
  return Object.fromEntries(
    all.map(([id, fighter]) => {
      const { down } = fighter
      if (!down || down.isForGood) return [id, fighter]
      const isHelped = all.some(
        ([who, other]) =>
          isUp(other) &&
          other.rolls === undefined &&
          inputs[who]?.interactHeld === true &&
          farBetween(other, fighter) <= helpReach,
      )
      const helped = isHelped ? down.helped + 1 : 0
      if (helped >= helpSteps)
        return [
          id,
          gotUp(
            fighter,
            Math.min(helpedTo, fighter.gear?.hearts ?? hearts),
            now,
          ),
        ]
      if (helped === down.helped) return [id, fighter]
      return [id, { ...fighter, down: { ...down, helped } }]
    }),
  )
}

/** Whether somebody beside them is down, so that they can help. */
export const canHelp = (
  { fighters }: Pick<Yard, "fighters">,
  id: string,
  { fighter: { helpReach } }: Numbers,
) => {
  const own = fighters[id]
  if (!own || !isUp(own)) return false
  return Object.values(fighters).some(
    ({ down, ...other }) =>
      down && !down.isForGood && farBetween(own, other) <= helpReach,
  )
}

const inPhase = (yard: Yard, kind: Phase["kind"], since: number): Yard => ({
  ...yard,
  phase: { kind, since },
})

/** All at the gate again, before the first wave. */
const again = (arena: Arena, yard: Yard, now: number): Yard => {
  const seed = chance(yard.seed, "again", now, 2 ** 32)
  const players = Object.keys(yard.fighters)
  const fresh = firstYard(yard.arena, { seed, players, step: now }, arena)
  return {
    ...fresh,
    fighters: Object.fromEntries(
      Object.entries(fresh.fighters).map(([id, fighter]) => [
        id,
        yard.fighters[id].away ? { ...fighter, away: true } : fighter,
      ]),
    ),
  }
}

/** A wave is over: the next one comes after a breath, or that was the last. */
const nextWave = (
  arena: Arena,
  yard: Yard,
  now: number,
  { waves, fighter: { hearts } }: Numbers,
): Yard => {
  if (yard.wave === arena.waves.length - 1) return inPhase(yard, "won", now)
  const fighters = Object.entries(yard.fighters).map(([id, fighter]) => {
    if (fighter.down) return [id, gotUp(fighter, 1 + waves.hearts, now)]
    const healed = Math.min(hearts, fighter.hearts + waves.hearts)
    return [id, { ...fighter, hearts: healed }]
  })
  return {
    ...inPhase(yard, "breath", now),
    ...{ wave: yard.wave + 1, come: 0 },
    fighters: Object.fromEntries(fighters),
  }
}

const stepFight = (
  arena: Arena,
  yard: Yard,
  now: number,
  numbers: Numbers,
): Yard => {
  if (yard.arena !== "front") return yard
  const { wave, come, many, phase, foes } = yard
  const of = arena.waves[wave]
  const there = Object.keys(foes).length
  if (come >= comeIn(of, many, numbers))
    return there > 0 ? yard : nextWave(arena, yard, now, numbers)
  const { atOnceForTwo } = numbers.waves
  const atOnce = many > 1 ? percent(of.atOnce, atOnceForTwo) : of.atOnce
  if ((now - phase.since) % of.every !== 0 || there >= atOnce) return yard
  const { id, foe } = comer(arena, yard, now, numbers)
  return { ...yard, come: come + 1, foes: { ...foes, [id]: foe } }
}

/** Whether somebody lies there and nobody is left who could help. */
const areAllDown = ({ fighters }: Yard) => {
  const all = Object.values(fighters)
  return all.some(({ down }) => down) && !all.some(isUp)
}

/** What comes of the whole fight in a step. */
export const stepWaves = (
  arena: Arena,
  yard: Yard,
  inputs: FightingInputs,
  now: number,
  numbers: Numbers,
): Yard => {
  const { phase, fighters } = yard
  const took = now - phase.since
  if (phase.kind === "lost" || phase.kind === "won") {
    const isAsked = Object.keys(fighters).some(
      (id) => inputs[id]?.fight?.starts === true,
    )
    return isAsked && took >= numbers.startsAfter
      ? again(arena, yard, now)
      : yard
  }
  if (areAllDown(yard)) return inPhase(yard, "lost", now)
  if (phase.kind === "fight") return stepFight(arena, yard, now, numbers)
  if (took < numbers.waves.breath) return yard
  const many = Object.values(fighters).filter(({ away }) => !away).length
  return { ...inPhase(yard, "fight", now), many: Math.max(1, many) }
}
