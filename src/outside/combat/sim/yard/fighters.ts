import type { FightingInput } from "./input"
import { stepHands } from "../raid/arms"
import { kitOf, stepsOf, weaponOf } from "../raid/kit"
import type { Point } from "@/src/shared/sim/places"
import type { Arena } from "./arena"
import { chance } from "./chance"
import { along, slide, wayOf, wayTo } from "./geometry"
import type { Numbers } from "./numbers"
import type { Fighter, Shot } from "./state"
import { askToShoot, clicked, isShooting } from "./trigger"
import { without } from "./without"

/*
 * What players do in the yard: they walk, roll, aim, shoot and reload. All of it goes by
 * their own input and their own state, so that a window can foresee it without waiting.
 */

/** Which way somebody wants to walk, or null if they stand. */
export const wayIn = ({
  moveX,
  moveY,
  fight,
}: Pick<FightingInput, "moveX" | "moveY" | "fight">): number | null =>
  fight?.way ??
  (moveX === 0 && moveY === 0
    ? null
    : wayTo({ x: 0, y: 0 }, { x: moveX, y: moveY }))

/** Whether they are so far into a roll that nothing hurts them. */
export const isSafe = (
  { rolls, hurt }: Pick<Fighter, "rolls" | "hurt">,
  now: number,
  { roll, fighter }: Numbers,
) =>
  (rolls !== undefined && now - rolls < roll.safe) ||
  (hurt !== undefined && now - hurt < fighter.spared)

/** Whether they are in the fight: neither down nor away. */
export const isUp = ({ down, away }: Fighter) => !down && !away

/** Where a pistol's shot leaves it. */
export const muzzleOf = (
  { x, y }: Point,
  way: number,
  { pistol }: Numbers,
): Point => {
  const by = along(way, pistol.muzzle)
  return { x: x + by.x, y: y + by.y }
}

/** They begin to roll now, or keep in mind that they want to. */
const askToRoll = (
  before: Fighter,
  input: FightingInput,
  now: number,
  { roll }: Numbers,
): Fighter => {
  const isAsked = input.fight?.rolls === true
  const wanted = isAsked ? now + roll.wanted - 1 : before.wants
  if (
    wanted === undefined ||
    before.rolls !== undefined ||
    now <= before.rested
  ) {
    if (wanted === before.wants) return before
    return { ...before, wants: wanted }
  }
  const fighter: Fighter = without(before, "wants")
  if (now > wanted) return fighter
  return { ...fighter, rolls: now, way: wayIn(input) ?? fighter.way }
}

const walk = (
  arena: Arena,
  before: Fighter,
  input: FightingInput,
  now: number,
  numbers: Numbers,
): Fighter => {
  const { fighter, roll, paces, outside } = numbers
  const { speed, radius } = fighter
  const { rolls } = before
  if (rolls !== undefined) {
    const at = now - rolls
    const by = along(before.way, roll.steps[at] ?? 0)
    const rolled = {
      ...without(without(before, "goes"), "runs"),
      ...slide(arena, before, by, radius),
    }
    if (at < roll.steps.length - 1) return rolled
    return { ...without(rolled, "rolls"), rested: now + roll.wait }
  }
  const way = wayIn(input)
  const still = without(before, "runs")
  if (way === null) return without(still, "goes")
  // Whoever shoots walks, until they could again.
  const shoots =
    isShooting(before, input, numbers) || (outside && now < before.ready)
  const runs = paces && input.runs && !shoots
  const pace = paces ? paces[runs ? "runs" : "walks"] : 100
  return {
    ...{ ...still, way, goes: true, ...(runs && { runs }) },
    ...slide(
      arena,
      before,
      along(way, Math.round(((before.gear?.speed ?? speed) * pace) / 100)),
      radius,
    ),
  }
}

/** Outside there are only so many rounds, which are in their pockets: see raid/kit.ts. */
const load = (
  before: Fighter,
  { fight }: FightingInput,
  now: number,
  { pistol, outside }: Numbers,
): Fighter => {
  const { loads, rounds, gear } = before
  const reload = outside ? weaponOf(before).reload : pistol.reload
  const all = gear?.rounds ?? outside?.holds ?? pistol.rounds
  const kit = kitOf(before)
  const spare = outside ? kit.cartridges : Infinity
  if (loads !== undefined) {
    if (now - loads < reload) return before
    const gets = Math.min(all - rounds, spare)
    const loaded = { ...without(before, "loads"), rounds: rounds + gets }
    if (!outside) return loaded
    const left = { ...kit, cartridges: spare - gets }
    return { ...loaded, found: { ...before.found, kit: left } }
  }
  const isAsked = fight?.reloads === true && rounds < all
  return (isAsked || rounds === 0) && spare > 0
    ? { ...before, loads: now }
    : before
}

/** What comes of a step for one player, and the shot they have fired in it, if any. */
export const stepFighter = (
  arena: Arena,
  seed: number,
  id: string,
  before: Fighter,
  input: FightingInput,
  now: number,
  numbers: Numbers,
): Readonly<{
  fighter: Fighter
  shot?: Shot
  /** What else has left a weapon that lets go of many at once. */
  more?: readonly Shot[]
}> => {
  const { pistol } = numbers
  const aim = input.fight?.aim ?? before.aim
  const aimed = aim === before.aim ? before : { ...before, aim }
  const walked = walk(
    arena,
    askToRoll(askToShoot(aimed, input, now, numbers), input, now, numbers),
    ...([input, now, numbers] as const),
  )
  const hands = stepHands(seed, id, walked, input, now, numbers)
  if (hands.isBusy) {
    const [shot, ...more] = hands.shots ?? []
    return { fighter: hands.fighter, ...(shot && { shot, more }) }
  }
  const loaded = load(hands.fighter, input, now, numbers)
  const shoots =
    isShooting(loaded, input, numbers) &&
    loaded.rolls === undefined &&
    loaded.loads === undefined &&
    now >= loaded.ready
  if (!shoots) return { fighter: loaded }
  if (loaded.rounds === 0)
    return { fighter: clicked(loaded, now, pistol.every) }
  const { spread } = pistol
  const off = chance(seed, id, loaded.fired, 2 * spread + 1) - spread
  const way = wayOf(aim + off)
  const rounds = loaded.rounds - 1
  const steps = stepsOf(loaded)
  const isMore = !numbers.outside || kitOf(loaded).cartridges > 0
  return {
    fighter: {
      ...{ ...without(loaded, "pulls"), rounds, ready: now + pistol.every },
      fired: loaded.fired + 1,
      ...(rounds === 0 && isMore && { loads: now }),
    },
    shot: {
      ...{ by: id, way, since: now, ...muzzleOf(loaded, way, numbers) },
      ...(steps > 0 && { steps }),
    },
  }
}
