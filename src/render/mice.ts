import { Group, type Material } from "three"
import type { Config } from "@/src/sim/config"
import { isLoose } from "@/src/sim/mice"
import type { GameState, Mouse as LooseMouse } from "@/src/sim/state"
import { roomAt, type Place, type World } from "@/src/sim/world"
import type { Frame } from "./frame"
import { createMouse, makeMouseShape } from "./mouse"
import { createMouseActor, type MouseMood } from "./mouseMoves"
import { distance, placeBetween, turnTowards } from "./smoothing"
import { toSpace } from "./space"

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
      const drawn = { heading: 0, walked: 0, seconds: 0 }
      return [{ ...{ room, body, drawn }, act: createMouseActor(i + 1) }]
    },
  )
  const mouseIn = ({ mice }: GameState, room: string) => {
    const mouse = mice[room]
    return isLoose(mouse) ? mouse : undefined
  }
  /** How far to its left the nearest player is, if one is near. */
  const towardsPlayer = (
    { players }: GameState,
    place: Place,
    heading: number,
  ): number | null => {
    const [nearest] = players
      .map((player) => player.place)
      .toSorted((one, other) => distance(place, one) - distance(place, other))
    if (!nearest) return null
    if (distance(place, nearest) > LOOKS_WITHIN * config.unitsPerTile)
      return null
    const way = Math.atan2(nearest.x - place.x, nearest.y - place.y)
    const turns = (way - heading) / (2 * Math.PI)
    return (turns - Math.round(turns)) * 2 * Math.PI
  }

  return {
    group,
    show(
      { previous, current, alpha }: Frame,
      /** The rooms that are drawn. */
      shown: readonly string[],
      seconds: number,
      isCalm: boolean,
    ) {
      for (const { room, body, drawn, act } of mice) {
        const { mesh, hold } = body
        const mouse = mouseIn(current, room)
        mesh.visible =
          mouse !== undefined && shown.includes(roomAt(world, mouse.place))
        const passed = Math.max(0, seconds - drawn.seconds)
        drawn.seconds = seconds
        if (!mouse) continue
        const { place } = mouse
        const from = mouseIn(previous, room)?.place ?? place
        const far = distance(from, place) / config.unitsPerTile
        const pace =
          (far * config.stepsPerSecond) /
          Math.max(1, current.step - previous.step)
        if (far > 0) {
          const way = Math.atan2(place.x - from.x, place.y - from.y)
          drawn.heading = turnTowards(drawn.heading, way, passed)
        }
        const { heading } = drawn
        drawn.walked += pace * passed
        const { x, z } = toSpace(placeBetween(from, place, alpha), 0, config)
        mesh.position.set(x, 0, z)
        mesh.rotation.y = heading
        const towards = towardsPlayer(current, place, heading)
        const { walked } = drawn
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
