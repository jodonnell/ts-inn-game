import { randomFrom } from "@/src/shared/sim/random"
import { BufferAttribute, BufferGeometry, Vector3 } from "three"
import type { Config } from "@/src/sim/config"
import type { Web } from "@/src/sim/disrepair"
import type { Point, RoomMap } from "@/src/sim/world"
import { createCamera } from "@/src/shared/render/camera"
import { MOULDING } from "./panelling"
import { ball, join, paint, type Corner3 } from "@/src/shared/render/shapes"
import { doorPlaces } from "./walls"

/*
 * The cobwebs of a room, where the rules have them: see src/sim/disrepair.ts. They hang
 * high up on the tall walls, far from all that is picked up or mopped.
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

/** How far threads go, at most and at least, and how far off the wall they are. */
const REACH = { most: 0.95, least: 0.35 }
const OFF = 0.02
/** How far one goes to both sides that hangs along a wall. */
const ALONG = 0.5
/** How far one goes out from a corner, across from wall to wall. */
const ACROSS = 0.85

/** Where to put a duster to sweep one away, on the floor under it, and how high up. */
export const sweptAt = (
  { kind, on }: Pick<Web, "kind" | "on">,
  { unitsPerTile }: Config,
): Point & { up: number } => {
  const [off, aside] = [0.15, { corner: 0.2, end: -0.2, along: 0 }[kind]].map(
    (tiles) => tiles * unitsPerTile,
  )
  const isSouth = on.facing === "south"
  return {
    x: on.x + (isSouth ? aside : off),
    y: on.y + (isSouth ? off : aside),
    up: MOULDING - 0.16,
  }
}

/** A cobweb of a room as it hangs there. The one in the corner has a spider. */
export const webShape = (
  room: RoomMap,
  { kind, on }: Pick<Web, "kind" | "on">,
  config: Config,
): BufferGeometry => {
  const [x, z] = [on.x / config.unitsPerTile, on.y / config.unitsPerTile]
  const random = randomFrom(Math.round(x * 7 + z * 13) + 5)
  random()
  const doors = doorPlaces(room, config)
  /** Down a wall from a point of it, and this way along it: as far as a door lets it. */
  const onWall = (facing: Web["on"]["facing"], way: 1 | -1, most: number) => {
    const isSouth = facing === "south"
    const [along, wall] = isSouth ? [x, z] : [z, x]
    const free = doors
      .filter((door) => door.facing === facing && door.wall === wall)
      .map(({ from, to }) => (way === 1 ? from - along : along - to))
      .filter((far) => far > 0)
    const reach = Math.min(most, ...free)
    if (reach < REACH.least) return []
    const corner = isSouth
      ? new Vector3(along, MOULDING, wall + OFF)
      : new Vector3(wall + OFF, MOULDING, along)
    const aside = isSouth
      ? new Vector3(way * reach, 0, 0)
      : new Vector3(0, 0, way * reach)
    const down = new Vector3(0, -reach * (0.75 + 0.2 * random()), 0)
    return [web(corner, [aside, down], random)]
  }
  const long = () => REACH.most * (0.7 + 0.3 * random())
  switch (kind) {
    case "along":
      return join(
        ([1, -1] as const).flatMap((way) => onWall(on.facing, way, ALONG)),
      )
    case "end":
      return join(onWall(on.facing, -1, long()))
    case "corner": {
      const corner = new Vector3(x + OFF, MOULDING, z + OFF)
      const out = Math.min(
        ACROSS,
        ...doors
          .filter(({ facing, wall }) => wall === (facing === "south" ? z : x))
          .filter(({ facing }) => facing === "south" || facing === "east")
          .map(({ facing, from }) => from - (facing === "south" ? x : z))
          .filter((far) => far > REACH.least),
      )
      const sides = [new Vector3(out, -0.05, 0), new Vector3(0, -0.12, out)]
      const hangsAt = corner.clone().add(new Vector3(0.3, -0.16, 0.3))
      return join([
        ...onWall("south", 1, long()),
        ...onWall("east", 1, long()),
        web(corner, [sides[0], sides[1]], random),
        ...spider(hangsAt, 0.18 + 0.2 * random()),
      ])
    }
  }
}
