import { Group, type Material } from "three"
import type { Config } from "@/src/sim/config"
import { sinceBark } from "@/src/sim/dog"
import type { Dog, GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { createTrack, leftOf } from "./animalTrack"
import { createDog, makeDogShape } from "./dog"
import { lerp, nearing, smooth } from "@/src/shared/render/easing"
import type { Frame } from "./frame"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import type { Here } from "./stage"

/*
 * The dog while there is one, where he is and what he does: he lies where he rests, and up
 * on the bed where he naps. He looks at the door that he barks at, and at who leads him.
 */

/** How much larger he is than his shape. */
const SIZE = 1.35
/** How high he lies on a bed, in tiles. */
const ON_BED = 0.6
/** How many seconds he takes to lie down or get up. */
const SETTLES = 0.5
/** How long a stride is, in tiles, and how far his legs go for one. */
const STRIDE = 1.2
const SWINGS = 0.55
/** How often he wags a second, and how far. */
const WAG = { often: 2.6, far: 0.5 }
/** How far his head turns. */
const TURNS = 1.1

const aimOf = (
  world: World,
  { players, guests }: GameState,
  { barks, leader, owner, does }: Dog,
): Place | undefined => {
  if (barks) {
    const door = Object.values(world.rooms)
      .flatMap(({ doors }) => doors)
      .find(({ id }) => id === barks.door)
    return door?.doorway && middleOf(door.doorway)
  }
  if (does === "led") return players.find(({ id }) => id === leader)?.place
  if (does !== "heels") return undefined
  return guests.find(({ id }) => id === owner)?.place
}

export const createDogs = (
  here: Here,
  config: Config,
  makeMaterial: () => Material,
) => {
  const shape = makeDogShape()
  const group = new Group()
  const { mesh, hold, dispose } = createDog(shape, makeMaterial())
  makeReady(mesh, "dog", SHADED)
  mesh.visible = false
  mesh.scale.setScalar(SIZE)
  group.add(mesh)
  const follow = createTrack(here, config)
  let [down, up, going, last] = [0, 0, 0, 0]

  return {
    group,
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const { previous, current, alpha } = frame
      const { dog } = current
      mesh.visible =
        dog !== undefined && shown.includes(roomAt(here.world, dog.place))
      if (!dog) return
      const from = previous.dog?.place ?? dog.place
      const aim = aimOf(here.world, current, dog)
      const { x, z, ground, heading, walked, pace } = follow(
        ...([frame, from, dog.place, seconds, aim] as const),
      )
      const passed = Math.max(0, seconds - last)
      last = seconds
      const lies = dog.does === "rests" || dog.does === "naps"
      down = nearing(down, lies && pace === 0 ? 1 : 0, passed, SETTLES)
      up = nearing(up, dog.does === "naps" ? 1 : 0, passed, SETTLES)
      going = nearing(going, pace > 0 ? 1 : 0, passed, SETTLES / 3)
      mesh.position.set(x, ground + ON_BED * smooth(up), z)
      mesh.rotation.y = heading
      const bark = sinceBark(dog, current.step, config)
      const barks =
        bark === null
          ? 0
          : smooth(1 - (bark + alpha) / config.dog.barks.lasts) ** 0.5
      const lying = smooth(down)
      const wags = isCalm
        ? 0
        : (1 - lying) * Math.sin(2 * Math.PI * WAG.often * seconds)
      const towards = aim ? leftOf(dog.place, heading, aim) : 0
      const breath = isCalm ? 0 : Math.sin(2 * Math.PI * 0.35 * seconds)
      hold({
        down: lying,
        hop: isCalm ? 0 : 0.09 * barks,
        turn: Math.min(TURNS, Math.max(-TURNS, towards)) * (1 - lying),
        nod: lerp(-0.35 * barks, 0.12 + 0.03 * breath, lying),
        // He pants as he goes about.
        gape: Math.max(barks, 0.3 * (1 - lying)),
        wag: WAG.far * wags,
        stride:
          SWINGS * smooth(going) * Math.sin((2 * Math.PI * walked) / STRIDE),
      })
    },
    dispose() {
      dispose()
      shape.dispose()
    },
  }
}
