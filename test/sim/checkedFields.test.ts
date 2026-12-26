import { expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { thingsIn } from "@/src/sim/check/things"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { isWhole, maybe, recordOf, type Fields } from "@/src/shared/sim/is"

type Spot = Readonly<{ x: number; y?: number }>
const FIELDS: Fields<Spot> = { x: isWhole, y: maybe(isWhole) }

it("takes a record with its fields and no others", () => {
  const isSpot = recordOf<Spot>(FIELDS)
  for (const right of [{ x: 1 }, { x: 1, y: 2 }, { x: 1, y: undefined }])
    expect(isSpot(right)).toBe(true)
  for (const wrong of [
    ...[null, undefined, 1, "x", [], [1], {}, { y: 1 }, { x: 0.5 }],
    ...[
      { x: 1, y: "2" },
      { x: 1, z: 2 },
      { x: 1, toString: 1 },
    ],
  ])
    expect(isSpot(wrong)).toBe(false)
})

it("goes through its fields once, however many records it is asked about", () => {
  let looks = 0
  const isSpot = recordOf<Spot>(
    new Proxy(FIELDS, {
      ownKeys(fields) {
        looks += 1
        return Reflect.ownKeys(fields)
      },
    }),
  )
  for (let x = 0; x < 5; x += 1) expect(isSpot({ x })).toBe(true)
  expect(looks).toBeLessThanOrEqual(1)
})

it("asks a thing that is put away, as most are, only once what it is", () => {
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  let looks = 0
  const putAway = new Proxy({ kind: "putAway" } as const, {
    get(thing, key) {
      if (key === "kind") looks += 1
      return Reflect.get(thing, key)
    },
  })
  const things = thingsIn(innWorld, CONFIG)
  const [first] = Object.keys(game.litter)
  expect(things.litter({ ...game.litter, [first]: putAway })).toBe(true)
  expect(looks).toBe(1)
})
