import type { FightingInput } from "../yard/input"
import { chance } from "../yard/chance"
import { along, wayOf } from "../yard/geometry"
import { YARD, type Numbers } from "../yard/numbers"
import type { Fighter, Shot } from "../yard/state"
import { clicked, isShooting } from "../yard/trigger"
import { without } from "../yard/without"
import {
  inHand,
  isFoundId,
  kitOf,
  TAKES,
  type Arm,
  type FoundId,
  type Held,
  type Kit,
} from "./kit"
import { RAID } from "./numbers"

/*
 * What players do with what they have: they change what is in their hands, shoot and
 * load it, swing their scythe (see swings.ts), and bandage themselves. As in the yard, all of it goes by their own
 * input and state, so that a window can foresee it.
 */

const armOf = ({ arms }: Kit, kind: Held): Arm | undefined =>
  arms.find((arm) => arm.kind === kind)

/** Rounds for it that are in no weapon. */
export const spareFor = (kit: Kit, kind: FoundId): number => kit[TAKES[kind]]

/** How long it takes to load what is in hand. */
export const reloadOf = (held: Held) =>
  isFoundId(held) ? RAID.arms[held].reload : YARD.pistol.reload

const withArm = (kit: Kit, next: Arm): Kit => ({
  ...kit,
  arms: kit.arms.map((arm) => (arm.kind === next.kind ? next : arm)),
})

/** With this in hand now, which can be used in a moment. */
const holding = (fighter: Fighter, held: Held, now: number): Fighter => {
  const was = inHand(fighter)
  if (held === was) return fighter
  const second = isFoundId(held) ? held : fighter.found?.second
  return {
    ...without(fighter, "loads"),
    ready: Math.max(fighter.ready, now + RAID.arms.change),
    found: {
      ...{ kit: kitOf(fighter), last: was },
      ...(held !== "pistol" && { hand: held }),
      ...(second && { second }),
    },
  }
}

/** All that they can have in hand, in the order in which one goes through it. */
const allOf = (kit: Kit): readonly Held[] => [
  ...(["pistol", "scythe"] as const),
  ...(Object.keys(TAKES) as FoundId[]).filter((kind) => armOf(kit, kind)),
]

/** What the third key takes in hand: what they have found, or the other of both. */
const thirdOf = (fighter: Fighter): FoundId | undefined => {
  const kinds = kitOf(fighter).arms.map(({ kind }) => kind)
  const held = inHand(fighter)
  return isFoundId(held)
    ? (kinds.find((kind) => kind !== held) ?? held)
    : (fighter.found?.second ?? kinds.at(0))
}

/** What was in their hands before, or the scythe and the pistol in turn. */
const lastOf = (fighter: Fighter): Held => {
  const held = inHand(fighter)
  const last = fighter.found?.last
  if (last && last !== held) return last
  return held === "pistol" ? "scythe" : "pistol"
}

const change = (
  fighter: Fighter,
  { fight }: FightingInput,
  now: number,
): Fighter => {
  const { draws, turns, swaps } = fight ?? {}
  if (draws) {
    const held = draws === 1 ? "pistol" : draws === 2 ? "scythe" : null
    return holding(
      ...([fighter, held ?? thirdOf(fighter) ?? inHand(fighter), now] as const),
    )
  }
  if (turns) {
    const all = allOf(kitOf(fighter))
    const next = all.indexOf(inHand(fighter)) + turns
    return holding(fighter, all.at(next % all.length)!, now)
  }
  return swaps ? holding(fighter, lastOf(fighter), now) : fighter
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
    fight?.draws ||
    fight?.turns ||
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
  kind: FoundId,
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
  // In the yard there is only the pistol.
  if (!numbers.outside) return { fighter: before, isBusy: false }
  const fighter = change(bind(before, input, now), input, now)
  const { found } = fighter
  if (fighter.binds !== undefined) return { fighter, isBusy: true }
  const held = inHand(fighter)
  const shoots =
    isShooting(fighter, input, numbers) &&
    fighter.rolls === undefined &&
    fighter.loads === undefined &&
    now >= fighter.ready
  if (held === "scythe") {
    if (!shoots) return { fighter, isBusy: true }
    const { every } = RAID.arms.scythe
    const swung = { swings: now, ready: now + every, fired: fighter.fired + 1 }
    return { fighter: { ...without(fighter, "pulls"), ...swung }, isBusy: true }
  }
  const arm = found && armOf(found.kit, held)
  if (!arm) return { fighter, isBusy: false }
  const { every } = RAID.arms[arm.kind]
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
    return {
      fighter: shoots ? clicked(fighter, now, every) : fighter,
      isBusy: true,
    }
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
