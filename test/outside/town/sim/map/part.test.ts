import { expect, it } from "vitest"
import { partAt, type Part } from "@/src/outside/town/sim/map/part"

const piece = { x: 1.1, y: 2.2, width: 3, depth: 4 }
const part: Part = {
  houses: [{ ...piece, id: "diner", openings: [], walls: [piece] }],
  ground: [{ ...piece, is: "gravel" }],
  things: [{ ...piece, kind: "shelf", faces: "south" }],
  places: [{ id: "diner", danger: 1, area: piece, at: { x: 2, y: 3 } }],
  posts: [{ id: "somebody", kind: "runner", x: 2, y: 3 }],
  always: [{ of: { kind: "shelf", x: 1.1, y: 2.2 }, what: "food" }],
  vaults: [{ room: piece, door: piece }],
  people: { baker: { x: 2, y: 3 } },
}

it("puts all of a part into a map, wherever its corner is to be", () => {
  const put = partAt({ x: 10, y: 0.1 }, part)
  const spot = { x: 11.1, y: 2.3 }
  for (const one of [
    put.houses[0],
    put.houses[0].walls![0],
    put.ground[0],
    put.things[0],
    put.places[0].area,
    put.always![0].of,
    put.vaults![0].room,
    put.vaults![0].door,
  ])
    expect(one).toMatchObject(spot)
  for (const one of [put.places[0].at, put.posts[0], put.people!.baker!])
    expect(one).toMatchObject({ x: 12, y: 3.1 })
  expect(put.things[0]).toMatchObject({ kind: "shelf", width: 3, depth: 4 })
})
