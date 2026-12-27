import type { FightingInput } from "../yard/input"
import { chance } from "../yard/chance"
import { along, farBetween, TURN, turned, wayOf, wayTo } from "../yard/geometry"
import { YARD, type Numbers } from "../yard/numbers"
import { hitBy, isCovered } from "../yard/shots"
import type { Fighter, Shot, Yard } from "../yard/state"
import { isShooting } from "../yard/trigger"
import { without } from "../yard/without"
import { TAKES, type Arm, type FoundId, type Gear, type Kit } from "./kit"
import { RAID } from "./numbers"

/*
 * What players do with what they have found: they change what is in their hands, shoot and
 * load it, swing a mop, and bandage themselves. As in the yard, all of it goes by their own
 * input and state, so that a window can foresee it.
 */

const armOf = ({ arms }: Kit, kind?: FoundId): Arm | undefined =>
  arms.find((arm) => arm.kind === kind)

/** Rounds for it that are in no weapon. */
export const spareFor = (kit: Kit, kind: FoundId): number => {
  const takes = TAKES[kind]
  return takes ? kit[takes] : 0
}
/** Whether it is of any use as it is. */
const isUsable = (kit: Kit, { kind, loaded }: Arm) =>
  TAKES[kind] === null || loaded + spareFor(kit, kind) > 0

/** What is in their hands, if it isn't the pistol. */
export const inHand = ({ found }: Pick<Fighter, "found">): FoundId | null =>
  (found?.isOut && found.second) || null

/** How long it takes to load what is in hand. */
export const reloadOf = (arm: FoundId | null) =>
  arm === null || arm === "mop" ? YARD.pistol.reload : RAID.arms[arm].reload

const withArm = (kit: Kit, next: Arm): Kit => ({
  ...kit,
  arms: kit.arms.map((arm) => (arm.kind === next.kind ? next : arm)),
})

/** With this in hand now, or the pistol if it is null. */
const holding = (
  fighter: Fighter,
  found: Gear,
  kind: FoundId | null,
  now: number,
): Fighter => {
  const { isOut: _, ...rest } = found
  const { loads: __, ...calm } = fighter
  void [_, __]
  return {
    ...calm,
    ready: Math.max(fighter.ready, now + RAID.arms.change),
    found: kind ? { ...rest, second: kind, isOut: true } : rest,
  }
}

const change = (
  fighter: Fighter,
  { fight }: FightingInput,
  now: number,
): Fighter => {
  const { found } = fighter
  if (!found || fighter.rolls !== undefined) return fighter
  const { kit, second } = found
  if (fight?.takes) {
    const usable = kit.arms.filter((arm) => isUsable(kit, arm))
    const at = usable.findIndex(({ kind }) => kind === second)
    // The other one, or first of all that which they had already
    const next = usable[(at + (found.isOut ? 1 : 0)) % usable.length]
    return usable.length > 0
      ? holding(fighter, found, (next ?? usable[0]).kind, now)
      : fighter
  }
  if (!fight?.swaps) return fighter
  if (found.isOut) return holding(fighter, found, null, now)
  const arm = armOf(kit, second)
  return arm && isUsable(kit, arm)
    ? holding(fighter, found, arm.kind, now)
    : fighter
}

/** They bandage themselves for as long as nothing comes in between. */
const bind = (
  fighter: Fighter,
  { fight, runs }: FightingInput,
  now: number,
): Fighter => {
  const { binds, hurt, found, ...rest } = fighter
  const most = fighter.gear?.hearts ?? YARD.fighter.hearts
  if (binds === undefined) {
    const isOf = fight?.binds && found && found.kit.bandages > 0
    if (!isOf || fighter.hearts >= most || fighter.rolls !== undefined)
      return fighter
    const { loads: _, ...calm } = fighter
    void _
    return { ...calm, binds: now }
  }
  const unbound: Fighter = {
    ...rest,
    ...(hurt !== undefined && { hurt }),
    ...(found && { found }),
  }
  const isBroken =
    fight?.fires ||
    fight?.swaps ||
    fight?.takes ||
    (runs && fighter.goes) ||
    fighter.rolls !== undefined ||
    (hurt !== undefined && hurt >= binds)
  if (isBroken || !found) return unbound
  if (now - binds < RAID.bandage.takes) return fighter
  const { kit } = found
  return {
    ...unbound,
    hearts: Math.min(most, fighter.hearts + RAID.bandage.hearts),
    found: { ...found, kit: { ...kit, bandages: kit.bandages - 1 } },
  }
}

/** The shots that leave it at once. */
const shotsOf = (
  seed: number,
  id: string,
  { x, y, aim, fired }: Fighter,
  kind: Exclude<FoundId, "mop">,
  now: number,
): readonly Shot[] => {
  const { pellets, spread } = RAID.arms[kind]
  const by = along(aim, YARD.pistol.muzzle)
  return Array.from({ length: pellets }, (_, i) => {
    // Each has a part of the width of its own, so that they never go all one way.
    const width = (2 * spread) / pellets
    const off = -spread + width * i + chance(seed, `${id} ${i}`, fired, width)
    return {
      ...{ x: x + by.x, y: y + by.y, by: id, since: now, arm: kind },
      way: wayOf(Math.round(aim + off)),
    }
  })
}

type Did = Readonly<{
  fighter: Fighter
  shots?: readonly Shot[]
  /** Their hands are busy with something else than the pistol. */
  isBusy: boolean
}>

/** What they do with their hands in a step, unless it is something with the pistol. */
export const stepHands = (
  seed: number,
  id: string,
  before: Fighter,
  input: FightingInput,
  now: number,
  numbers: Numbers,
): Did => {
  if (!before.found) return { fighter: before, isBusy: false }
  const fighter = change(bind(before, input, now), input, now)
  const { found } = fighter
  if (fighter.binds !== undefined) return { fighter, isBusy: true }
  const kind = inHand(fighter)
  const arm = found && kind && armOf(found.kit, kind)
  if (!arm) return { fighter, isBusy: false }
  const shoots =
    isShooting(fighter, input, numbers) &&
    fighter.rolls === undefined &&
    fighter.loads === undefined &&
    now >= fighter.ready
  const { every } = RAID.arms[arm.kind]
  if (arm.kind === "mop") {
    if (!shoots) return { fighter, isBusy: true }
    const swung = { swings: now, ready: now + every, fired: fighter.fired + 1 }
    return { fighter: { ...without(fighter, "pulls"), ...swung }, isBusy: true }
  }
  const { holds, reload } = RAID.arms[arm.kind]
  const spare = spareFor(found.kit, arm.kind)
  if (fighter.loads !== undefined) {
    if (now - fighter.loads < reload) return { fighter, isBusy: true }
    const { loads: _, ...rest } = fighter
    void _
    const gets = Math.min(holds - arm.loaded, spare)
    const kit = {
      ...withArm(found.kit, { ...arm, loaded: arm.loaded + gets }),
      [TAKES[arm.kind]]: spare - gets,
    }
    return { fighter: { ...rest, found: { ...found, kit } }, isBusy: true }
  }
  if (arm.loaded === 0 && spare === 0)
    return { fighter: holding(fighter, found, null, now), isBusy: true }
  const isAsked = input.fight?.reloads && arm.loaded < holds && spare > 0
  if (isAsked || arm.loaded === 0)
    return { fighter: { ...fighter, loads: now }, isBusy: true }
  if (!shoots) return { fighter, isBusy: true }
  const kit = withArm(found.kit, { ...arm, loaded: arm.loaded - 1 })
  const next: Fighter = {
    ...{ ...without(fighter, "pulls"), found: { ...found, kit } },
    ...{ ready: now + every, fired: fighter.fired + 1 },
  }
  return {
    fighter: next,
    shots: shotsOf(seed, id, fighter, arm.kind, now),
    isBusy: true,
  }
}

/** Whoever is right before somebody who swings a mop in this step is hit by it. */
export const stepSwings = (
  { fighters, foes, burst }: Pick<Yard, "fighters" | "foes" | "burst">,
  now: number,
  numbers: Numbers,
): Pick<Yard, "foes" | "burst"> => {
  const swinging = Object.values(fighters).filter(
    ({ swings }) => swings === now,
  )
  if (swinging.length === 0) return { foes, burst }
  const { reach, half, pushes } = RAID.arms.mop
  const left = { ...foes }
  let gone = burst
  for (const fighter of swinging)
    for (const id in left) {
      const foe = left[id]
      const far = farBetween(fighter, foe)
      const { radius } = numbers.foes[foe.kind]
      if (far > reach + radius) continue
      const way = wayTo(fighter, foe)
      if (far > radius && Math.abs(turned(fighter.aim, way)) > half) continue
      if (isCovered(foe, way, numbers)) {
        // It gets under the luggage, and has them stand open to one side.
        const side = turned(way + TURN / 2, foe.way) < 0 ? -1 : 1
        const turnedBy = wayOf(way + TURN / 2 + (side * TURN) / 4)
        left[id] = {
          ...{ ...foe, does: "rests", since: now, way: turnedBy },
          ready: now + numbers.foes.hider.rests,
        }
        continue
      }
      const hit = hitBy(foe, way, now, numbers, pushes)
      if (!hit) {
        delete left[id]
        gone += 1
        continue
      }
      // It gets them out of what they were about to do.
      const isShaken = foe.kind !== "last" && foe.does === "warns"
      left[id] = isShaken ? { ...hit, does: "rests", since: now } : hit
    }
  return { foes: left, burst: gone }
}
