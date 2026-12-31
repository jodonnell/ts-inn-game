import type { Sense } from "@/src/outside/combat/sim/raid/state"
import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import { BLOCKS, toWorld, type Block } from "@/src/outside/town/sim/map/twisted"
import { WILD_AREAS } from "@/src/outside/town/sim/map/wilds"
import type { Point } from "@/src/shared/sim/places"

/*
 * What there is in each place of the town that matters here: its name, and what
 * can be set off from the drone. Spots are in tiles of the town's
 * plan, as the places change theirs: see twisted.ts.
 */

const TILE = 3200
type Id = Block["id"]
type In = Readonly<{ block: number; x: number; y: number }>
const spot = (id: Id, x: number, y: number): In => ({
  ...{ block: BLOCKS.findIndex((block) => block.id === id), x, y },
})

/** What a sign there says, for all to read */
export const SIGNED = {
  station: "LAST GAS",
  loggers: "BOOTS OFF",
  workshop: "PANS MENDED",
} as const satisfies Partial<Record<Id, string>>
/** The pilot and the walker talk about these, so each has one name, that who stands there would give it. */
export const NAMES: Readonly<Record<Id, string>> = {
  ...SIGNED,
  ...{ diner: "DINER", ambulance: "AMBULANCE", camp: "TENT", bus: "BUS" },
  ...{ truck: "TRUCK", fair: "FAIR", cemetery: "GRAVEYARD" },
  ...{ playground: "PLAYGROUND", roadblock: "ROADBLOCK" },
}

type Kind = Readonly<{
  for: readonly Sense[]
  lasts: number
  rests: number
  heard: number
}>
const HEARD = { for: ["hears"] } as const
const FLASHES = { for: ["hears", "sees"] } as const
const SMELT = { for: ["smells"] } as const
/**
 * How long each goes on, when it can be set off again after that began, how far it is noticed,
 * and by whom: some of it flashes too, and some only smells. What is louder rests for longer.
 */
export const KINDS = {
  phone: { ...HEARD, lasts: 110, rests: 400, heard: 45 * TILE },
  alarm: { ...FLASHES, lasts: 240, rests: 1000, heard: 200 * TILE },
  siren: { ...FLASHES, lasts: 160, rests: 700, heard: 90 * TILE },
  horn: { ...HEARD, lasts: 30, rests: 240, heard: 60 * TILE },
  radio: { ...HEARD, lasts: 360, rests: 500, heard: 24 * TILE },
  bell: { ...HEARD, lasts: 160, rests: 600, heard: 80 * TILE },
  /** Something on a fire */
  stew: { ...SMELT, lasts: 300, rests: 700, heard: 70 * TILE },
} as const satisfies Record<string, Kind>
export type GadgetKind = keyof typeof KINDS

/** What it is, what the pilot does with it, and where who hunts goes to for it */
export type Gadget = In & Readonly<{ id: Id; kind: GadgetKind; does: string }>
const gadget = (
  id: Id,
  kind: GadgetKind,
  does: string,
  x: number,
  y: number,
): Gadget => ({ ...spot(id, x, y), id, kind, does })
/** The same from the corner of its own block. */
const wild = (
  id: keyof typeof WILD_AREAS,
  kind: GadgetKind,
  does: string,
  x: number,
  y: number,
) => gadget(id, kind, does, WILD_AREAS[id].x + x, WILD_AREAS[id].y + y)
export const GADGETS: readonly Gadget[] = [
  gadget("diner", "phone", "Ring the phone booth", 53.2, 29),
  gadget("station", "alarm", "Set off the car alarm", 114.2, 47.9),
  gadget("loggers", "radio", "Turn on the radio", 14.4, 39.2),
  gadget("ambulance", "siren", "Start the siren", 17.8, 14.8),
  gadget("workshop", "stew", "Boil the glue over", 69.9, 50.2),
  gadget("camp", "stew", "Tip the stew into the fire", 71.8, 27.6),
  gadget("bus", "horn", "Honk the horn", 81.7, 29.4),
  gadget("truck", "horn", "Blow the air horn", 75.6, 10.6),
  ...[
    wild("fair", "radio", "Start the barrel organ", 12, 9.6),
    wild("cemetery", "bell", "Toll the bell", 17, 6.4),
    wild("playground", "stew", "Set the bin on fire", 5, 12.8),
    wild("roadblock", "siren", "Start the patrol car's siren", 6.2, 5),
  ],
]
export const gadgetAt = (map: TwistedId, gadget: number): Point =>
  toWorld(map, GADGETS[gadget].block, GADGETS[gadget])
