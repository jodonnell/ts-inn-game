import { type Material } from "three"
import { roomsInView } from "@/src/sim/doors"
import { isLoose } from "@/src/sim/mice"
import type { GameState, Mouse as LooseMouse } from "@/src/sim/state"
import { roomAt, type Place } from "@/src/sim/world"
import { createTrack, leftOf } from "./animalTrack"
import type { Frame } from "./frame"
import { createMouse, makeMouseShape } from "./mouse"
import { createMouseActor, type MouseMood } from "./mouseMoves"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import { distance } from "./smoothing"
import type { Stage } from "./stage"

/*
 * The mice that are about, each where it is and facing the way it runs.
 */

/** From this near it looks at a player, in tiles. */
const LOOKS_WITHIN = 7

/** One that has got away stands still for a moment, and sits up only once it is calm. */
const moodOf = ({ way, flees }: LooseMouse): MouseMood => {
  if (way) return flees ? "flee" : "scurry"
  return flees ? "freeze" : "sit"
}

/** The one that may come to a guest room, for the rubbish there. */
export const createRoomMouse = (
  stage: Stage,
  room: string,
  material: Material,
) => {
  const { world, config } = stage
  const body = createMouse(stage.shared("mouse", makeMouseShape), material)
  makeReady(body.mesh, `${room}: mouse`, SHADED)
  const mouseIn = ({ mice }: GameState) => {
    const mouse = mice[room]
    return isLoose(mouse) ? mouse : undefined
  }
  const follow = createTrack(stage, config)
  const act = createMouseActor(Object.keys(world.guestRooms).indexOf(room) + 1)
  /** How far to its left the nearest player that it can see is, if one is near. */
  const towardsPlayer = (
    { players, doors }: GameState,
    place: Place,
    heading: number,
  ): number | null => {
    const seen = roomsInView(world, doors, roomAt(world, place))
    const [nearest] = players
      .filter(
        (player) => !player.away && seen.includes(roomAt(world, player.place)),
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
        mouse !== undefined && shown.includes(roomAt(world, mouse.place))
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
