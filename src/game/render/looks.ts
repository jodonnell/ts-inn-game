import type { Looks } from "@/src/outside/combat/render/yard/looks"
import { ARMORER } from "@/src/render/armorer"
import { BAKER } from "@/src/render/baker"
import { SALLY, LYLE, AUGUSTE, RAMONA } from "@/src/render/staff"
import { LODGERS } from "@/src/render/lodgers"
import { luggageShape } from "@/src/render/luggage"
import { makeManagers } from "@/src/render/people"

const FREED: Looks["freed"] = {
  baker: BAKER,
  armorer: ARMORER,
  sally: SALLY,
  lyle: LYLE,
  auguste: AUGUSTE,
  ramona: RAMONA,
}
const ALL_FREED = Object.values(FREED)

/** Out there everybody looks as they do at the inn. */
export const LOOKS: Looks = {
  managers: makeManagers,
  // Who is to be freed is none of those who are out there.
  guests: LODGERS.filter((each) => !ALL_FREED.includes(each)),
  freed: FREED,
  strays: LODGERS,
  luggage: (kind, area) => luggageShape(kind, area, null),
}
