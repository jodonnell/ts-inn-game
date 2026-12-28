import type { Ground } from "./ground"
import type { Part } from "./part"
import { standing } from "./things"

/*
 * An ambulance that got stuck in the woods beyond the diner, from a corner of its own clearing
 * on. It stands with its open doors to the path. Nobody is about but Sally, who sweeps it.
 */

const AT = { x: 3.4, y: 4.9 }

const ground: readonly Ground[] = [
  { is: "earth", x: 1, y: 2.4, width: 12.4, depth: 7.4 },
]

export const AMBULANCE_PART: Part = {
  ...{ houses: [], ground, posts: [] },
  things: standing([
    // Where one looks into it is where its doors are: that counts as its front.
    ["ambulance", AT.x, AT.y, 4.6, 2.2, "e"],
    ["stretcher", 9.4, 7.8, 2, 0.8],
    ["log", 2.2, 9.6, 4.2, 0.8],
    ["stump", 11.6, 3, 0.9, 0.9],
  ]),
  places: [
    {
      ...{ id: "ambulance", danger: 2, at: { x: 9.2, y: 5.9 } },
      area: { x: 0, y: 0, width: 15, depth: 12 },
    },
  ],
  // She has done the floor in there, and airs the stretcher.
  people: { sally: { x: 10.4, y: 6.9 } },
  whenNeeded: [{ of: { kind: "ambulance", ...AT }, what: "medicine" }],
}
