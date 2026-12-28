import type { Looks } from "@/src/outside/combat/render/yard/looks"
import { BAKER } from "@/src/render/baker"
import { LODGERS } from "@/src/render/lodgers"
import { luggageShape } from "@/src/render/luggage"
import { makeManagers } from "@/src/render/people"

/** Out there everybody looks as they do at the inn. */
export const LOOKS: Looks = {
  managers: makeManagers,
  // The baker is none of those who are out there.
  guests: LODGERS.filter((each) => each !== BAKER),
  freed: { baker: BAKER },
  strays: LODGERS,
  luggage: (kind, area) => luggageShape(kind, area, null),
}
