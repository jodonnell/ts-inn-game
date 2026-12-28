import { BoxGeometry } from "three"
import { plainClothes } from "@/src/shared/render/clothes"
import { makeHead } from "@/src/shared/render/heads"
import type { Look, Looks } from "@/src/outside/combat/render/yard/looks"
import { withHead } from "@/src/shared/render/bodies"
import { join } from "@/src/shared/render/shapes"

/** Somebody who looks like nobody else, and stands for all there are. */
const SOMEBODY: Look = {
  head: {
    ...{ skin: 0xeab391, size: [0.37, 0.32, 0.34], pear: 0.1, lumps: [] },
    ...{ eye: 0.15, pupil: 0.2, teeth: [] },
    mouth: { wide: 0.13, open: 0.13, hang: 0.03 },
  },
  top: () => [],
  day: plainClothes(0x445566, 0x223344, 0xffffff),
}
const { head, day } = SOMEBODY
const dressed = () =>
  join([...day(head.skin), ...withHead(makeHead(head).shapes)])

export const TOY_LOOKS: Looks = {
  managers: () => [dressed(), dressed()],
  ...{ guests: [SOMEBODY], freed: { baker: SOMEBODY } },
  strays: [SOMEBODY, SOMEBODY],
  luggage: (_, { width, depth }) => new BoxGeometry(width, 0.5, depth),
}
