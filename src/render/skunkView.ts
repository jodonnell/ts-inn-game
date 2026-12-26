import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  SphereGeometry,
  type Material,
} from "three"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { createTrack, leftOf } from "./animalTrack"
import type { Frame } from "./frame"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import { createSkunk, makeSkunkShape } from "./skunk"
import { skunkStanceAt } from "./skunkMoves"
import { distance, placeBetween } from "./smoothing"
import { toSpace } from "@/src/shared/render/space"
import { toStanding } from "./stairs"
import type { Here } from "./stage"

/*
 * The skunk while it is about, and the smell of it: green puffs that rise from whoever
 * reeks, drift through a room that it has sprayed in, and burst out of it as it does.
 */

/** A skunk that is seen beside a person at once. */
const LARGER = 1.25
const GREEN = 0x9fc23c
/** How many puffs there are around somebody, in a room at most, and in a burst. */
const PUFFS = { person: 7, room: 26, burst: 14 }
const MOST = 4 * PUFFS.person + PUFFS.room + PUFFS.burst

type Puff = Readonly<{ x: number; y: number; z: number; size: number }>

/** Something between 0 and 1 that is always the same for a puff. */
const lookOf = (i: number, salt: number) => {
  const wild = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return wild - Math.floor(wild)
}

/** It grows and is gone again, so far through its life. */
const grown = (life: number) => Math.sin(Math.PI * life)

const aroundPerson = (x: number, z: number, seconds: number): Puff[] =>
  Array.from({ length: PUFFS.person }, (_, i) => {
    const life = (seconds * 0.45 + i / PUFFS.person) % 1
    const round = 2.4 * i + 1.3 * Math.sin(seconds + i)
    return {
      x: x + 0.42 * Math.cos(round),
      y: 0.35 + 1.15 * life,
      z: z + 0.42 * Math.sin(round),
      size: 0.25 * grown(life),
    }
  })

const inBurst = (x: number, z: number, since: number): Puff[] =>
  Array.from({ length: PUFFS.burst }, (_, i) => {
    const life = Math.min(1, since / (1.3 + 0.5 * lookOf(i, 1)))
    const round = 2 * Math.PI * lookOf(i, 2)
    const far = 1.9 * Math.sqrt(life) * (0.4 + 0.6 * lookOf(i, 3))
    return {
      x: x + far * Math.cos(round),
      y: 0.45 + 0.5 * life * lookOf(i, 4),
      z: z + far * Math.sin(round),
      size: 0.5 * grown(life),
    }
  })

export const createSkunkView = (
  here: Here,
  config: Config,
  makeMaterial: () => Material,
) => {
  const shape = makeSkunkShape()
  const { mesh, hold, dispose } = createSkunk(shape, makeMaterial())
  makeReady(mesh, "skunk", SHADED)
  mesh.scale.setScalar(LARGER)
  mesh.visible = false
  const puff = new SphereGeometry(1, 8, 6)
  const haze = new MeshBasicMaterial({
    ...{ color: GREEN, transparent: true, opacity: 0.42, depthWrite: false },
  })
  const stench = makeReady(new InstancedMesh(puff, haze, MOST), "stench")
  stench.visible = false
  const group = new Group()
  group.add(mesh, stench)
  const follow = createTrack(here, config)
  const at = new Matrix4()

  /** The puffs all over a room, fewer the less it still reeks. */
  const inRoom = (
    { room, left }: NonNullable<GameState["fumes"]>,
    seconds: number,
  ): Puff[] => {
    const [{ x, y, width, height }] = here.world.rooms[room].floors
    const count = Math.ceil((PUFFS.room * left) / config.skunk.fumesSteps)
    return Array.from({ length: count }, (_, i) => {
      const life = (seconds * 0.09 + lookOf(i, 5)) % 1
      const spot = toSpace({
        x: x + width * (0.08 + 0.84 * lookOf(i, 6)),
        y: y + height * (0.08 + 0.84 * lookOf(i, 7)),
      })
      return {
        x: spot.x + 0.5 * Math.sin(0.4 * seconds + i),
        y: 0.25 + 0.9 * lookOf(i, 8) + 0.3 * life,
        z: spot.z + 0.4 * Math.cos(0.3 * seconds + 2 * i),
        size: 0.42 * grown(life),
      }
    })
  }

  const showStench = (
    { previous, current, alpha }: Frame,
    shown: readonly string[],
    seconds: number,
  ) => {
    const { players, fumes, skunk } = current
    const isShown = (place: Place) => shown.includes(roomAt(here.world, place))
    const puffs = [
      ...players.flatMap(({ id, place, reeks, away }) => {
        if (!reeks || away || !isShown(place)) return []
        const from = previous.players.find((each) => each.id === id)?.place
        const at = placeBetween(from ?? place, place, alpha)
        const { x, y: ground, z } = toStanding(here.world, at, 0, config)
        return aroundPerson(x, z, seconds).map((puff) => ({
          ...puff,
          y: ground + puff.y,
        }))
      }),
      ...(skunk?.does === "sprays" && isShown(skunk.place)
        ? inBurst(
            ...([toSpace(skunk.place).x, toSpace(skunk.place).z] as const),
            Math.max(0, seconds - skunk.since / config.stepsPerSecond),
          )
        : []),
      ...(fumes && shown.includes(fumes.room) ? inRoom(fumes, seconds) : []),
    ].slice(0, MOST)
    stench.visible = puffs.length > 0
    stench.count = puffs.length
    puffs.forEach(({ x, y, z, size }, i) =>
      stench.setMatrixAt(
        i,
        at.makeScale(size, size, size).setPosition(x, y, z),
      ),
    )
    stench.instanceMatrix.needsUpdate = true
  }

  return {
    group,
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      showStench(frame, shown, isCalm ? 0 : seconds)
      const { previous, current } = frame
      const { skunk, players, doors } = current
      mesh.visible =
        skunk !== undefined && shown.includes(roomAt(here.world, skunk.place))
      if (!skunk) return
      const { place, does, since } = skunk
      // It looks at who is nearest, or at the door that they come out of.
      const front = here.world.rooms[roomAt(here.world, place)].doors.find(
        ({ id, doorway }) => doorway && !doors[id],
      )?.doorway
      const [nearest] = players
        .filter(
          (each) =>
            roomAt(here.world, each.place) === roomAt(here.world, place),
        )
        .map((each) => each.place)
        .toSorted((one, other) => distance(place, one) - distance(place, other))
      const aim = nearest ?? (front && middleOf(front))
      const { x, z, ground, heading, walked, pace } = follow(
        ...([frame, previous.skunk?.place ?? place, place] as const),
        ...([seconds, aim] as const),
      )
      mesh.position.set(x, ground, z)
      mesh.rotation.y = heading
      hold(
        skunkStanceAt(
          {
            ...{ does, walked, pace },
            since: Math.max(0, seconds - since / config.stepsPerSecond),
            towards: aim ? leftOf(place, heading, aim) : 0,
          },
          seconds,
          isCalm,
        ),
      )
    },
    dispose() {
      dispose()
      // The scene frees the shape of the puffs, as it does with all that stay as they are.
      for (const each of [shape, haze, stench]) each.dispose()
    },
  }
}
