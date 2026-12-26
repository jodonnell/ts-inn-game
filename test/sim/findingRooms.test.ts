import { expect, it } from "vitest"
import { innWith, innWorld } from "@/src/sim/rooms"
import {
  findRoom,
  isOn,
  type Point,
  type Rect,
  type World,
} from "@/src/sim/world"

/* Which room a place is in is asked many times in each step, however many rooms there are. */

type Rooms = World["rooms"]

const WHOLE = innWith(Object.keys(innWorld.wings!))

it("finds the room of a place without a look at those far from it", () => {
  let looks = 0
  const [name, hallway] = Object.entries(WHOLE.rooms).find(
    ([, { floors }]) => floors.length > 0,
  )!
  const COUNT = 1000
  const far = 2 * Math.max(hallway.width, hallway.height)
  const moved = (rect: Rect, i: number): Rect => ({
    ...rect,
    x: rect.x + i * far,
  })
  const rooms: Rooms = Object.fromEntries(
    Array.from({ length: COUNT }, (_, i) => [
      `${name}-${i}`,
      {
        ...{ ...hallway, ...moved(hallway, i), doors: [] },
        get floors() {
          looks += 1
          return hallway.floors.map((floor) => ({
            ...floor,
            ...moved(floor, i),
          }))
        },
      },
    ]),
  )
  const [floor] = hallway.floors
  const last = COUNT - 1
  const place = moved(floor, last)
  expect(findRoom({ rooms }, place)).toBe(`${name}-${last}`)
  looks = 0
  expect(findRoom({ rooms }, place)).toBe(`${name}-${last}`)
  expect(looks).toBeLessThan(COUNT / 100)
})

/** The corners of something, and right beside them on each side. */
const cornersOf = ({ x, y, width, height }: Rect): Point[] =>
  [x - 1, x, x + width - 1, x + width].flatMap((at) =>
    [y - 1, y, y + height - 1, y + height].map((down) => ({ x: at, y: down })),
  )

it("finds the same as a look at every floor, and then at every room", () => {
  const all = Object.entries(WHOLE.rooms)
  const places = all.flatMap(([, room]) =>
    [room, ...room.floors, ...room.doors.flatMap((door) => door.doorway ?? [])]
      .map((rect): Rect => rect)
      .flatMap(cornersOf),
  )
  for (const place of places) {
    const found = findRoom(WHOLE, place)
    const onFloor = all.find(([, { floors }]) =>
      floors.some((floor) => isOn(place, floor)),
    )
    const inDoorway = all.some(([, { doors }]) =>
      doors.some(({ doorway }) => doorway && isOn(place, doorway)),
    )
    const inside = all.find(([, room]) => isOn(place, room))
    if (onFloor) expect(found).toBe(onFloor[0])
    else if (!inDoorway) expect(found).toBe(inside?.[0])
    else expect(found).toBeDefined()
  }
})
