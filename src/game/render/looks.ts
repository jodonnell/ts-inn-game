import type { Looks } from "@/src/outside/combat/render/yard/looks"
import { ARMORER } from "@/src/render/armorer"
import { BAKER } from "@/src/render/baker"
import { COMING_BACK } from "@/src/render/comingBack"
import { SALLY, LYLE, AUGUSTE, RAMONA } from "@/src/render/staff"
import { LODGERS } from "@/src/render/lodgers"
import { luggageShape } from "@/src/render/luggage"
import { makeManagers } from "@/src/render/people"

const KNOWN = [
  ...[BAKER, ARMORER, SALLY, LYLE, AUGUSTE, RAMONA],
  ...Object.values(COMING_BACK),
]

/** Out there everybody looks as they do at the inn. */
export const LOOKS: Looks = {
  managers: makeManagers,
  // Whoever is known by name is none of those who are out there.
  guests: LODGERS.filter((each) => !KNOWN.includes(each)),
  luggage: luggageShape,
}
