import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { isStuckIn } from "@/src/sim/walking"
import { box, roomAt, type Place, type Rect } from "@/src/sim/world"

/*
 * A game that was saved while the cellar was on the same level as the supply closet: two players
 * down there, some of the junk gone or half broken up, and things on its floor. The
 * stairs that go down to it now are where some of that was.
 */

const OLD =
  '{"version":96,"state":{"step":23600,"playFrom":0,"random":184247292,"players":[{"id":"ann","place":{"room":"cellar","x":14400,"y":9600}},{"id":"bob","place":{"room":"cellar","x":28800,"y":6400}}],"fixtures":{"coffee-machine":{"done":true,"cups":4},"bed-3":{"done":true},"bed-1":{"done":true},"bed-5":{"done":true},"bed-2":{"done":true},"bed-4":{"done":true}},"mice":{"room-3":"gone"},"litter":{"wrapper-1":{"room":"cellar","x":24000,"y":4480}},"bins":{},"linen":{"linen-1":{"room":"cellar","x":32640,"y":4160,"is":"used"}},"cart":{"kind":"floor","x":9600,"y":8960,"room":"cellar"},"fire":{"fed":332},"power":null,"wind":null,"visit":null,"junk":[0,{"work":5},1,0,0,0,{"work":300},0,{"work":60},0,0,0,0,0,0,0,0,0,0,0,1,1,{"work":210},0,0,0,0,0],"keys":{},"doors":{"cellar/supply-closet":true},"mud":[],"guests":[],"arrivals":{"day":1000,"came":0,"due":[]},"stormHit":{"room-4":0,"room-5":0},"phone":{"random":4294967294,"day":-1,"calls":[]},"bookings":{"random":1,"day":1000},"maid":{"random":4294967293,"day":-1},"troubles":{"random":0,"day":1},"payments":[],"takenBefore":0,"spent":{"mortgage":0,"shop":0,"wages":0},"paidUp":-1,"junkSpent":{"wood":3,"metal":1,"paid":2}}}'

type Saved = Readonly<{
  version: number
  state: Readonly<Record<string, unknown>>
}>
const old = JSON.parse(OLD) as Saved
const withState = (change: Readonly<Record<string, unknown>>) =>
  JSON.stringify({ ...old, state: { ...old.state, ...change } })
const open = (text: string) => {
  const read = readSave(text, { world })
  if (!read.ok) throw new Error(`It doesn't open: ${read.problem}`)
  return read.state
}
const CELLAR = world.cellar!
const room = world.rooms[CELLAR]
const TILE = CONFIG.unitsPerTile
/** The floor of the cellar as it was then, from the room's corner, in tiles */
const FLOOR = box(1, 1, 12, 8)

/** Spots all over that floor, so far apart and from its edge, as a save has them. */
const spotsOnFloor = (edge: number, apart: number) => {
  const spots: { room: string; x: number; y: number }[] = []
  for (let x = FLOOR.x + edge; x <= FLOOR.x + FLOOR.width - edge; x += apart)
    for (let y = FLOOR.y + edge; y <= FLOOR.y + FLOOR.height - edge; y += apart)
      spots.push({
        room: CELLAR,
        x: Math.round(x * TILE),
        y: Math.round(y * TILE),
      })
  return spots
}

/** What was gone in a save, by the order of the ids: none, some or all. */
const COUNT = room.junk!.length
const DUG = [0, 2, 3, COUNT].map((every) =>
  Array.from({ length: COUNT }, (_, i) =>
    every > 0 && (every === COUNT || i % every === 0) ? 1 : 0,
  ),
)

const NOTHING_SPENT = { junkSpent: undefined }

describe("a game saved before the cellar had stairs", () => {
  const state = open(OLD)

  it("keeps what is gone, the work on the rest, and what was spent", () => {
    expect(state.junk).toEqual({
      ...{ "old-bedframe-3": "gone", "old-wardrobe-1": "gone" },
      ...{ "old-wardrobe-2": "gone", "old-chair-1": { work: 60 } },
      ...{ "old-wardrobe-3": { work: 210 }, "old-bedframe-2": { work: 5 } },
      "old-bedframe-7": { work: 300 },
    })
    expect(state.junkSpent).toEqual({ wood: 3, metal: 1, paid: 2 })
  })

  it("has both players on their feet down there, and is written the same from then on", () => {
    for (const { place } of state.players) {
      expect(roomAt(world, place)).toBe(CELLAR)
      expect(isStuckIn(world, state.doors, place, CONFIG, state.junk)).toBe(
        false,
      )
    }
    const text = writeSave(state)
    expect(writeSave(open(text))).toBe(text)
  })

  it("lets players stand wherever they were, whatever was gone", () => {
    for (const junk of DUG)
      for (const place of spotsOnFloor(0.51, 1)) {
        const players = [{ id: "ann", place }]
        const read = open(withState({ junk, players, ...NOTHING_SPENT }))
        const [ann] = read.players
        expect(roomAt(world, ann.place)).toBe(CELLAR)
        expect(
          isStuckIn(world, read.doors, ann.place, CONFIG, read.junk),
          `${place.x / TILE}, ${place.y / TILE}`,
        ).toBe(false)
      }
  })

  it("has nothing that lies or stands there be under what is in the way", () => {
    const inside = ({ x, y }: Place, area: Rect) =>
      x > area.x &&
      x < area.x + area.width &&
      y > area.y &&
      y < area.y + area.height
    for (const junk of DUG)
      for (const place of spotsOnFloor(0.51, 1)) {
        const read = open(
          withState({
            ...{ junk, ...NOTHING_SPENT },
            litter: { "wrapper-1": place },
            linen: { "linen-1": { ...place, is: "used" } },
            cart: { ...place, kind: "floor" },
          }),
        )
        const solid = [
          ...room.furniture,
          ...room.junk!.filter(({ id }) => read.junk[id] !== "gone"),
        ]
        const { litter, linen, cart } = read
        for (const thing of [litter["wrapper-1"], linen["linen-1"], cart]) {
          if (thing?.kind !== "floor") throw new Error("It lies nowhere")
          const on = { x: thing.x + TILE / 4, y: thing.y + TILE / 4 }
          expect(roomAt(world, on)).toBe(CELLAR)
          expect(
            solid.some((each) => inside(on, each)),
            `${place.x / TILE}, ${place.y / TILE}`,
          ).toBe(false)
        }
      }
  })
})
