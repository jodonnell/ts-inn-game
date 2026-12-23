import { BufferAttribute, BufferGeometry, Vector3 } from "three"
import type { Config } from "@/src/sim/config"
import type { RoomMap } from "@/src/sim/world"
import { createCamera } from "./camera"
import { randomFrom } from "./layout"
import { MOULDING } from "./panelling"
import { ball, join, paint, type Corner3 } from "./shapes"
import { WALL_THICKNESS } from "./view"
import { RAIL, wallFaces, type WallFace } from "./walls"

/*
 * Cobwebs in the corners of a room that nobody has dusted, only to be looked at. They
 * hang high up on the tall walls, far from all that is picked up or mopped.
 */

const TO_CAMERA = createCamera().position.normalize()
/** Dusty, to be seen on pale plaster as well as on dark wood. */
const DUST = 0xf7f4ec
/** How wide threads are, in tiles: from about a pixel at the usual zoom. */
const THREAD = 0.013
const SPIDER = 0x2a2028

/** Threads through these points, each a ribbon that faces the camera. */
const threads = (lines: readonly (readonly Vector3[])[]) => {
  const places: number[] = []
  const [way, aside] = [new Vector3(), new Vector3()]
  for (const line of lines) {
    for (let i = 1; i < line.length; i += 1) {
      const [from, to] = [line[i - 1], line[i]]
      aside
        .crossVectors(TO_CAMERA, way.subVectors(to, from))
        .setLength(THREAD / 2)
      const corners = [
        from.clone().sub(aside),
        to.clone().sub(aside),
        to.clone().add(aside),
        from.clone().add(aside),
      ]
      for (const corner of [0, 1, 2, 0, 2, 3])
        places.push(...corners[corner].toArray())
    }
  }
  const { length } = places
  const normals = new Float32Array(length).map(
    (_, i) => TO_CAMERA.toArray()[i % 3],
  )
  return paint(
    new BufferGeometry()
      .setAttribute(
        "position",
        new BufferAttribute(Float32Array.from(places), 3),
      )
      .setAttribute("normal", new BufferAttribute(normals, 3))
      // Only for `paint`, which takes it off every shape
      .setAttribute(
        "uv",
        new BufferAttribute(new Float32Array((length / 3) * 2), 2),
      ),
    DUST,
  )
}

/**
 * A web in a corner, between two threads that go this far from it, one of them along
 * each of its sides. Its rings sag towards the corner between its spokes.
 */
const web = (
  corner: Vector3,
  [one, other]: readonly [Vector3, Vector3],
  random: () => number,
) => {
  const spokes = Array.from({ length: 6 }, (_, i) => {
    const share = i / 5
    const turn = (share * Math.PI) / 2
    // Shorter in the middle than the two that hold it, and none like the next
    const long = i % 5 === 0 ? 1 : 0.72 + 0.22 * random()
    return new Vector3()
      .addScaledVector(one, Math.cos(turn) * long)
      .addScaledVector(other, Math.sin(turn) * long)
  })
  const at = (spoke: Vector3, share: number) =>
    corner.clone().addScaledVector(spoke, share)
  const rings = [0.28, 0.46, 0.64, 0.83].map((ring) =>
    spokes.flatMap((spoke, i) => {
      const here = at(spoke, ring)
      if (i === 0) return [here]
      const before = at(spokes[i - 1], ring)
      return [before.lerp(here, 0.5).lerp(corner, 0.1), here]
    }),
  )
  return threads([...spokes.map((spoke) => [corner, at(spoke, 1)]), ...rings])
}

/** A small one with big eyes, which hangs by a thread. */
const spider = (from: Vector3, down: number) => {
  const { x, z } = from
  const y = from.y - down
  const legs = [-1, 1].flatMap((side) =>
    [-0.03, 0, 0.03].map((up) => {
      const knee = new Vector3(
        x + side * 0.055,
        y + 0.035 + up,
        z - side * 0.055,
      )
      return [
        new Vector3(x, y, z),
        knee,
        new Vector3(x + side * 0.075, y - 0.03 + up, z - side * 0.075),
      ]
    }),
  )
  const legShape = threads(legs)
  const colors = legShape.getAttribute("color")
  for (let i = 0; i < colors.count; i += 1) colors.setXYZ(i, 0.02, 0.015, 0.02)
  const eye = (side: number): Corner3 => [
    x + 0.03 + side * 0.016,
    y + 0.012,
    z + 0.03 - side * 0.016,
  ]
  return [
    threads([[from, new Vector3(x, y, z)]]),
    legShape,
    ball({ x, z }, y, 0.042, SPIDER),
    ...[-1, 1].map((side) => {
      const [east, up, south] = eye(side)
      return ball({ x: east, z: south }, up, 0.014, 0xffffff)
    }),
  ]
}

type Web = Readonly<{
  shape: BufferGeometry
  /** The wall it hangs on. */
  at: Pick<WallFace, "facing" | "wall"> & Readonly<{ along: number }>
}>

/** How far threads go, at most and at least, and how far off the wall they are. */
const REACH = { most: 0.95, least: 0.35 }
const OFF = 0.02
/** Along a wall there is one for about so many tiles, and each goes this far. */
const ALONG = { each: 5, reach: 0.5 }

/** The webs of a room: at both ends of its tall walls, and across its back corner. */
export const cobwebsIn = (room: RoomMap, config: Config): Web[] => {
  const tall = wallFaces(room, config).filter(
    ({ height }) => height > RAIL.bottom + RAIL.height,
  )
  const goesOn = (face: WallFace, end: number) =>
    tall.some(
      (other) =>
        other !== face &&
        other.facing === face.facing &&
        Math.abs(other.wall - face.wall) < 0.01 &&
        Math.min(Math.abs(other.from - end), Math.abs(other.to - end)) < 0.1,
    )
  /** The wall that a face meets at its start, at the back of the room, if any. */
  const besideOf = (face: WallFace) =>
    tall.find(
      (other) =>
        other.facing !== face.facing &&
        Math.abs(other.wall - face.from) < 2 * WALL_THICKNESS &&
        Math.abs(other.from - face.wall) < 2 * WALL_THICKNESS,
    )
  const place = ({ facing, wall }: WallFace, along: number) =>
    facing === "south"
      ? new Vector3(along, MOULDING, wall + OFF)
      : new Vector3(wall + OFF, MOULDING, along)
  const random = randomFrom(
    Math.round((room.x * 7 + room.y * 13) / config.unitsPerTile) + 5,
  )
  random()
  const onWalls = tall.flatMap((face) =>
    ([1, -1] as const).flatMap((way): Web[] => {
      const end = way === 1 ? face.from : face.to
      if (goesOn(face, end)) return []
      const along = way === 1 ? Math.max(end, besideOf(face)?.wall ?? end) : end
      const free = Math.min(
        ...face.doors.map(({ from, to }) =>
          way === 1 ? from - along : along - to,
        ),
        (face.to - face.from) / 2,
      )
      const reach = Math.min(free, REACH.most * (0.7 + 0.3 * random()))
      if (reach < REACH.least) return []
      const corner = place(face, along)
      const aside = place(face, along + way * reach).sub(corner)
      const down = new Vector3(0, -reach * (0.75 + 0.2 * random()), 0)
      const { facing, wall } = face
      return [
        {
          shape: web(corner, [aside, down], random),
          at: { facing, wall, along },
        },
      ]
    }),
  )
  // From the moulding of a long wall, to both sides
  const between = tall.flatMap((face): Web[] => {
    const long = face.to - face.from
    const count = Math.floor(long / ALONG.each) - 1
    return Array.from({ length: Math.max(0, count) }, (_, i): Web[] => {
      const along =
        face.from + ((i + 1 + 0.5 * (random() - 0.5)) * long) / (count + 1)
      const { reach } = ALONG
      const isAtDoor = face.doors.some(
        ({ from, to }) => along > from - reach && along < to + reach,
      )
      if (isAtDoor) return []
      const corner = place(face, along)
      const down = new Vector3(0, -0.8 * reach, 0)
      const sides = [-1, 1].map((way) => {
        const aside = place(face, along + way * reach).sub(corner)
        return web(corner, [aside, down], random)
      })
      const { facing, wall } = face
      return [{ shape: join(sides), at: { facing, wall, along } }]
    }).flat()
  })
  // Where two of them meet at the back, across from one to the other
  const across = tall.flatMap((face): Web[] => {
    if (face.facing !== "south") return []
    const beside = besideOf(face)
    if (!beside) return []
    const corner = new Vector3(beside.wall + OFF, MOULDING, face.wall + OFF)
    const doorsAway = [...face.doors, ...beside.doors].map(({ from }) =>
      Math.min(Math.abs(from - corner.x), Math.abs(from - corner.z)),
    )
    const reach = Math.min(0.85, ...doorsAway.filter((each) => each > 0.3))
    const [along, out] = [
      new Vector3(reach, -0.05, 0),
      new Vector3(0, -0.12, reach),
    ]
    const hangsAt = corner.clone().add(new Vector3(0.3, -0.16, 0.3))
    return [
      {
        shape: join([
          web(corner, [along, out], random),
          ...spider(hangsAt, 0.18 + 0.2 * random()),
        ]),
        at: { facing: "south", wall: face.wall, along: corner.x },
      },
    ]
  })
  return [...onWalls, ...between, ...across]
}

/** Only those that hang on one of these faces of its walls. */
export const cobwebsOn = (
  room: RoomMap,
  config: Config,
  faces: readonly WallFace[],
): BufferGeometry[] =>
  cobwebsIn(room, config)
    .filter(({ at }) =>
      faces.some(
        ({ facing, wall, from, to }) =>
          facing === at.facing &&
          Math.abs(wall - at.wall) < 0.01 &&
          at.along > from - 0.1 &&
          at.along < to + 0.1,
      ),
    )
    .map(({ shape }) => shape)
