import type { Folk, Look } from "@/src/outside/combat/render/yard/looks"
import { fromPlan } from "@/src/game/sim/refuge/places"
import {
  PEOPLE,
  type PersonId,
  type Refuge,
  type RefugeState,
} from "@/src/game/sim/refuge/state"
import { HEARTS } from "@/src/game/sim/refuge/wishes"
import type { Hearth } from "@/src/outside/town/render/yardView"
import { REFUGE } from "@/src/outside/town/sim/map/refuge"
import { TILE } from "@/src/outside/town/sim/place"
import type { Point } from "@/src/shared/sim/places"
import { LODGERS } from "@/src/render/lodgers"
import { LYLE } from "@/src/render/staff"

/* What those in the diner look like, and how they are. */

const LOOKS: Readonly<Record<PersonId, Look>> = {
  ...{ mother: LODGERS[5], son: LODGERS[3], mechanic: LYLE, cook: LODGERS[2] },
}
const DOES: Readonly<Record<PersonId, Folk["does"]>> = {
  ...{ mother: "stands", son: "lies", mechanic: "works", cook: "sits" },
}
const inUnits = ({ x, y }: Point): Point => ({ x: x * TILE, y: y * TILE })
/** The fire, and the lamp of the machine, which is dark for as long as that stands still. */
const hearthsIn = ({ machine }: Refuge): readonly Hearth[] => [
  {
    ...{ ...inUnits(REFUGE.fire), up: 1.5, color: 0xff8a3c, bright: 24 },
    flickers: true,
  },
  {
    ...{ ...inUnits(REFUGE.machine), up: 1.9, color: 0x7fe0b0 },
    bright: machine === "dead" ? 0 : 5,
  },
]

/** It is night out there. */
export const hasTorch = ({ phase }: Refuge): boolean => phase === "out"

/** How tall a boy is. */
const BOY = 0.68

const moodOf = (
  { dosed, warm, wishes }: Refuge,
  who: PersonId,
  { trust }: Refuge["people"][PersonId],
): number =>
  wishes
    ? wishes[who].hearts / HEARTS.most
    : who === "son"
      ? dosed
        ? 0.9
        : warm
          ? 0.5
          : 0
      : Math.min(1, Math.max(0, 0.35 + 0.15 * trust))

const folkIn = (refuge: Refuge): readonly (Folk & Point)[] =>
  PEOPLE.filter((who) => refuge.people[who].alive).map((who) => {
    const person = refuge.people[who]
    const { x, y, faces } = person
    const isTalking = refuge.talk?.with === who
    return {
      ...{ id: who, x, y, way: faces, look: LOOKS[who] },
      does: isTalking && who !== "son" ? "stands" : DOES[who],
      mood: moodOf(refuge, who, person),
      ...(who === "son" && { size: BOY }),
    }
  })

/** The same where the diner is in this town. Nobody sees them from out there. */
export const folkAt = (state: RefugeState) =>
  state.refuge.phase === "out" ? [] : folkInside(state)
/** Who is in there, also while somebody is out. */
export const folkInside = ({ refuge, yard }: RefugeState) =>
  folkIn(refuge).map((each) => fromPlan(yard.map, each))
export const hearthsAt = ({ refuge, yard }: RefugeState) =>
  hearthsIn(refuge).map((each) => fromPlan(yard.map, each))
