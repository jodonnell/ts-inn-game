import type { Noise } from "@/src/outside/combat/sim/raid/noises"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { NIGHT } from "./numbers"
import type { Pump, TownMap } from "./place"
import { gapFor } from "./packing"
import { farTo, hasRoomFor } from "./searching"
import { carBeside } from "./siphoning"
import type { Night } from "./state"

/*
 * The pumps of the gas station. Whoever starts one can walk away: it fills a can by itself, so
 * loudly that all who are near come to look, and falls silent when the can is full. It is full
 * sooner while somebody holds it. There is one can a night.
 */

/** The pump that somebody stands beside, if there is one, and no car with fuel is nearer. */
export const pumpBeside = (
  map: TownMap,
  night: Pick<Night, "cars">,
  fighter: Fighter | undefined,
): Pump | null =>
  (fighter &&
    isUp(fighter) &&
    !carBeside(map, night, fighter) &&
    map.pumps?.find((pump) => farTo(fighter, pump) < NIGHT.pump.reach)) ||
  null

export type PumpDoes =
  "pump" | "pumping" | "takeCan" | "canIsTooBig" | "pumpIsDry"

const isFull = ({ ran }: NonNullable<Night["pump"]>) => ran >= NIGHT.pump.takes

/** What there is to do at a pump for who stands beside it, or how it is with it. */
export const doesAtPump = (
  map: TownMap,
  night: Pick<Night, "pump" | "packs" | "places" | "cars">,
  id: string,
  fighter: Fighter | undefined,
): PumpDoes | null => {
  const beside = pumpBeside(map, night, fighter)
  if (!beside) return null
  const { pump } = night
  if (!pump) return "pump"
  if (pump.taken) return "pumpIsDry"
  if (pump.at !== beside.id) return null
  if (!isFull(pump)) return "pumping"
  return hasRoomFor(night, id, "fuel") ? "takeCan" : "canIsTooBig"
}

/** What is heard of it in this step. */
export const pumpNoise = (
  { pumps = [] }: TownMap,
  { pump }: Night,
): readonly Noise[] => {
  if (!pump || isFull(pump)) return []
  const from = pumps.find(({ id }) => id === pump.at)
  return from ? [{ ...from.noise, far: NIGHT.pump.noise }] : []
}

/** The night once it has run for a step, and once each has done there what they do. */
export const stepPump = (
  map: TownMap,
  before: Night,
  fighters: Readonly<Record<string, Fighter>>,
  /** Who presses E, and who holds it and stands still. */
  { presses, holds }: Readonly<Record<"presses" | "holds", readonly string[]>>,
): Night => {
  if (!map.pumps) return before
  let night = before
  const { pump } = night
  const { takes } = NIGHT.pump
  if (pump && !isFull(pump)) {
    const isHeld = holds.some(
      (id) => pumpBeside(map, before, fighters[id])?.id === pump.at,
    )
    const ran = Math.min(takes, pump.ran + (isHeld ? 2 : 1))
    night = { ...night, pump: { ...pump, ran } }
  }
  for (const id of presses) {
    const does = doesAtPump(map, night, id, fighters[id])
    if (does === "pump")
      night = {
        ...night,
        pump: { at: pumpBeside(map, before, fighters[id])!.id, ran: 0 },
      }
    const pack = night.packs[id]
    const gap = does === "takeCan" && gapFor(pack, night.places, "fuel")
    if (gap)
      night = {
        ...night,
        pump: { ...night.pump!, taken: true },
        packs: { ...night.packs, [id]: [...pack, gap] },
      }
  }
  return night
}
