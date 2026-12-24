import { Group, type Material } from "three"
import type { Config } from "@/src/sim/config"
import { isLooseGoose } from "@/src/sim/goose"
import type { GameState, Goose as LooseGoose } from "@/src/sim/state"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"
import { createTrack, leftOf } from "./animalTrack"
import type { Frame } from "./frame"
import { createGoose, makeGooseShape } from "./goose"
import { createGooseActor, type GooseMood } from "./gooseMoves"

/*
 * The goose while it is about, where it is, and facing the way it goes or whom it
 * hisses at.
 */

const MOODS: Readonly<Record<LooseGoose["does"], GooseMood>> = {
  ...{ storms: "flee", honks: "honk", stalks: "calm", hisses: "hiss" },
  ...{ charges: "hiss", skids: "calm", gloats: "calm", bangs: "hiss" },
  ...{ struts: "honk", leaves: "flee" },
}

/** How often it bangs its head against a door, in seconds. */
export const BANG_EVERY = 0.5
/** And how far it leaps at it for that, in tiles. */
const BANG_FAR = 0.22

/** What it looks at: where it charges, the door in its way, or whom it is after. */
const aimOf = (
  world: World,
  { players, guests }: GameState,
  { to, door, after }: LooseGoose,
): Place | undefined => {
  if (to) return to
  if (door !== undefined) {
    const { doorway } =
      Object.values(world.rooms)
        .flatMap(({ doors }) => doors)
        .find(({ id }) => id === door) ?? {}
    return doorway && middleOf(doorway)
  }
  const among = after?.kind === "player" ? players : guests
  return among.find(({ id }) => id === after?.id)?.place
}

export const createGeese = (
  world: World,
  config: Config,
  makeMaterial: () => Material,
) => {
  const shape = makeGooseShape()
  const group = new Group()
  const { mesh, hold, dispose } = createGoose(shape, makeMaterial())
  mesh.name = "goose"
  mesh.castShadow = mesh.receiveShadow = true
  // So that the graphics card can take it in before it is in view.
  mesh.frustumCulled = false
  mesh.visible = false
  group.add(mesh)
  const follow = createTrack(config)
  const act = createGooseActor(1)
  const gooseIn = ({ goose }: GameState) =>
    isLooseGoose(goose) ? goose : undefined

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
      const goose = gooseIn(current)
      mesh.visible =
        goose !== undefined && shown.includes(roomAt(world, goose.place))
      if (!goose) return
      const { place, does } = goose
      const from = gooseIn(previous)?.place ?? place
      const aim = aimOf(world, current, goose)
      // As it backs off, it goes where it looks.
      const { x, z, heading, walked, pace } = follow(
        ...([frame, from, place, seconds, aim] as const),
      )
      const since = seconds - goose.since / config.stepsPerSecond
      const into = (since / BANG_EVERY) % 1
      const leap =
        does === "bangs" && !isCalm
          ? BANG_FAR * Math.sin(Math.PI * Math.min(1, 2 * into))
          : 0
      mesh.position.set(
        x + leap * Math.sin(heading),
        0,
        z + leap * Math.cos(heading),
      )
      mesh.rotation.y = heading
      const towards = aim ? leftOf(place, heading, aim) : null
      const mood = MOODS[does]
      hold(act({ mood, walked, pace, towards }, seconds, isCalm))
    },
    dispose() {
      dispose()
      shape.dispose()
    },
  }
}
