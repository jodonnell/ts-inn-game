import type { Looks } from "@/src/outside/combat/render/yard/looks"
import { ARMORER } from "@/src/render/armorer"
import { BAKER } from "@/src/render/baker"
import { COMING_BACK } from "@/src/render/comingBack"
import { SALLY, LYLE, AUGUSTE, RAMONA } from "@/src/render/staff"
import { LODGERS } from "@/src/render/lodgers"
import { luggageShape } from "@/src/render/luggage"
import { sculptOf } from "./refuge/people"

const KNOWN = [
  ...[BAKER, ARMORER, SALLY, LYLE, AUGUSTE, RAMONA],
  ...Object.values(COMING_BACK),
]

/** What everybody looks like out there. */
export const LOOKS: Looks = {
  managers: () => [sculptOf("walker"), sculptOf("friend")],
  // Whoever is known by name is none of those who are out there.
  guests: LODGERS.filter((each) => !KNOWN.includes(each)),
  luggage: luggageShape,
}
