import { Group, type Material } from "three"
import type { Config } from "@/src/sim/config"
import { roomsInView } from "@/src/sim/doors"
import { isLoose } from "@/src/sim/mice"
import type { GameState, Mouse as LooseMouse } from "@/src/sim/state"
import { roomAt, type Place, type World } from "@/src/sim/world"
import { createTrack, leftOf } from "./animalTrack"
import type { Frame } from "./frame"
import { createMouse, makeMouseShape } from "./mouse"
import { createMouseActor, type MouseMood } from "./mouseMoves"
import { distance } from "./smoothing"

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

export const createMice = (
  world: World,
  config: Config,
  /** For one mouse each. */
  makeMaterial: () => Material,
) => {
  const shape = makeMouseShape()
  const group = new Group()
  const mice = Object.entries(world.guestRooms).flatMap(
    ([room, { mouse }], i) => {
      if (!mouse) return []
      const body = createMouse(shape, makeMaterial())
      const { mesh } = body
      mesh.name = `${room}: mouse`
      mesh.castShadow = mesh.receiveShadow = true
      // So that the graphics card can take it in before it is in view.
      mesh.frustumCulled = false
      group.add(mesh)
      const follow = createTrack(config)
      return [{ ...{ room, body, follow }, act: createMouseActor(i + 1) }]
    },
  )
  const mouseIn = ({ mice }: GameState, room: string) => {
    const mouse = mice[room]
    return isLoose(mouse) ? mouse : undefined
  }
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
    group,
    show(
      frame: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      const { previous, current } = frame
      for (const { room, body, follow, act } of mice) {
        const { mesh, hold } = body
        const mouse = mouseIn(current, room)
        mesh.visible =
          mouse !== undefined && shown.includes(roomAt(world, mouse.place))
        if (!mouse) continue
        const { place } = mouse
        const from = mouseIn(previous, room)?.place ?? place
        const { x, z, heading, walked, pace } = follow(
          ...([frame, from, place, seconds] as const),
        )
        mesh.position.set(x, 0, z)
        mesh.rotation.y = heading
        const towards = towardsPlayer(current, place, heading)
        const doing = { mood: moodOf(mouse), walked, pace, heading, towards }
        hold(act(doing, seconds, isCalm))
      }
    },
    dispose() {
      for (const { body } of mice) body.dispose()
      shape.dispose()
    },
  }
}
