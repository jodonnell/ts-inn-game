import { type BufferGeometry, type Material } from "three"
import type { Config } from "@/src/sim/config"
import { roomsInView } from "@/src/sim/doors"
import { isLoose } from "@/src/sim/mice"
import type {
  GameState,
  Mouse as LooseMouse,
  MouseState,
} from "@/src/sim/state"
import { roomAt, type Place } from "@/src/sim/world"
import { createTrack, leftOf } from "./animalTrack"
import type { Frame } from "./frame"
import { createMouse, makeMouseShape, makeTrevorShape } from "./mouse"
import { createMouseActor, type MouseMood } from "./mouseMoves"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import { distance } from "./smoothing"
import type { Here, Stage } from "./stage"

/*
 * The mice that are about, and Trevor, each where it is and facing the way it runs.
 */

/** From this near it looks at a player, in tiles. */
const LOOKS_WITHIN = 7

/** One that has got away stands still for a moment, and sits up only once it is calm. */
const moodOf = ({ way, flees }: LooseMouse): MouseMood => {
  if (way) return flees ? "flee" : "scurry"
  return flees ? "freeze" : "sit"
}

/** One that is drawn, and where the state has it. */
const createMouseView = (
  here: Here,
  config: Config,
  {
    name,
    shape,
    seed,
    material,
  }: Readonly<{
    name: string
    shape: BufferGeometry
    seed: number
    material: Material
  }>,
  stateOf: (state: GameState) => MouseState | GameState["trevor"],
) => {
  const body = createMouse(shape, material)
  makeReady(body.mesh, name, SHADED)
  const mouseIn = (state: GameState) => {
    const mouse = stateOf(state)
    return isLoose(mouse) ? mouse : undefined
  }
  const follow = createTrack(here, config)
  const act = createMouseActor(seed)
  /** How far to its left the nearest player that it can see is, if one is near. */
  const towardsPlayer = (
    { players, doors }: GameState,
    place: Place,
    heading: number,
  ): number | null => {
    const seen = roomsInView(here.world, doors, roomAt(here.world, place))
    const [nearest] = players
      .filter(
        (player) =>
          !player.away && seen.includes(roomAt(here.world, player.place)),
      )
      .map((player) => player.place)
      .toSorted((one, other) => distance(place, one) - distance(place, other))
    if (!nearest) return null
    if (distance(place, nearest) > LOOKS_WITHIN * config.unitsPerTile)
      return null
    return leftOf(place, heading, nearest)
  }

  return {
    mesh: body.mesh,
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const { previous, current } = frame
      const { mesh, hold } = body
      const mouse = mouseIn(current)
      mesh.visible =
        mouse !== undefined && shown.includes(roomAt(here.world, mouse.place))
      if (!mouse) return
      const { place } = mouse
      const from = mouseIn(previous)?.place ?? place
      const { x, z, ground, heading, walked, pace } = follow(
        ...([frame, from, place, seconds] as const),
      )
      mesh.position.set(x, ground, z)
      mesh.rotation.y = heading
      const towards = towardsPlayer(current, place, heading)
      const doing = { mood: moodOf(mouse), walked, pace, heading, towards }
      hold(act(doing, seconds, isCalm))
    },
    dispose: () => body.dispose(),
  }
}
export type MouseView = ReturnType<typeof createMouseView>

/** The one that may come to a guest room, for the rubbish there. */
export const createRoomMouse = (
  stage: Stage,
  room: string,
  material: Material,
): MouseView => {
  const seed = Object.keys(stage.world.guestRooms).indexOf(room) + 1
  const shape = stage.shared("mouse", makeMouseShape)
  return createMouseView(
    ...([stage, stage.config] as const),
    { ...{ shape, seed, material }, name: `${room}: mouse` },
    ({ mice }) => mice[room],
  )
}

export const createTrevor = (stage: Stage, material: Material): MouseView =>
  createMouseView(
    ...([stage, stage.config] as const),
    {
      ...{ seed: 0, material },
      name: "Trevor",
      shape: stage.shared("Trevor", makeTrevorShape),
    },
    ({ trevor }) => trevor,
  )
