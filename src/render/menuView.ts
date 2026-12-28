import type { BufferGeometry, Mesh, Vector3Like } from "three"
import { hasOnMenu } from "@/src/sim/menu"
import { placesOnPass } from "@/src/sim/pass"
import { FILLINGS } from "@/src/sim/recipes"
import { stepsToPress } from "@/src/sim/kitchen"
import type { Kitchen } from "@/src/sim/state"
import type { Furniture } from "@/src/sim/world"
import { areaOf } from "./areas"
import type { Frame } from "./frame"
import { createGriddleView } from "./griddle"
import {
  type OnCounter,
  BOUGHT,
  ON_PLATE,
  juiceShape,
  lever,
  middleOnTop,
  UNDER_PRESS,
} from "./meals"
import { createSoupView } from "./soup"
import { bowlOf } from "./sandwiches"
import { createWarmerView } from "./warmer"
import type { Stage } from "./stage"

/*
 * The counter along the front of the kitchen, with what is bought for the menu on it, and
 * what is being made there. It shows by itself how far it is.
 */

/** The piece of the counter that each stands on. */
const STANDS_ON: Readonly<Record<OnCounter, Furniture["kind"]>> = {
  juice: "juicer",
  pancakes: "griddle",
  soup: "pot",
  warmer: "pass",
}
/** How far down the lever of the press goes, in tiles. */
const DOWN = 0.07

/** One in which nothing is made, as long as there is none. */
const NOT_YET: Kitchen = { opensOn: Infinity }

/** The skillet, from the middle of its underside, and how high its floor is over that. */
type Skillet = Readonly<{ skillet: BufferGeometry; floor: number }>

export const createMenuView = (
  stage: Stage,
  room: string,
  { skillet: shape, floor }: Skillet,
) => {
  const { world, config, roomOf, materialOf, meshOf } = stage
  const own = materialOf(room)
  const { group } = roomOf(room)
  const add = (shape: BufferGeometry, name: string, at: Vector3Like) => {
    const mesh = meshOf(shape, name, own)
    mesh.position.copy(at)
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  const pieceOf = (kind: Furniture["kind"]) =>
    world.rooms[room].furniture.find((each) => each.kind === kind)!
  const topOfPiece = (kind: Furniture["kind"]) =>
    middleOnTop(areaOf(pieceOf(kind), config))
  const topOf = (id: OnCounter) => topOfPiece(STANDS_ON[id])
  const NAMES: Readonly<Record<OnCounter, string>> = {
    juice: "press for juice",
    pancakes: "hot plate",
    soup: "ring for the pot",
    warmer: "warming lamp",
  }
  const lampPiece = pieceOf("pass")
  const middleOfLamp = lampPiece.x + lampPiece.width / 2
  const places = placesOnPass(world, config).map(
    ({ x }) => (x - middleOfLamp) / config.unitsPerTile,
  )
  const lamp = createWarmerView(stage, room, topOf("warmer"), places)
  const bought = (Object.keys(BOUGHT) as OnCounter[]).map(
    (id): readonly [OnCounter, Mesh] => [
      id,
      add(BOUGHT[id](places), NAMES[id], topOf(id)),
    ],
  )

  const bowls = FILLINGS.map((filling) =>
    add(bowlOf(filling), `bowl of ${filling}`, topOfPiece(filling)),
  )

  const press = topOf("juice")
  const arm = add(lever(), "lever of the press", press)
  const juice = add(juiceShape(), "juice in the glass", {
    x: press.x + UNDER_PRESS.x,
    y: press.y + UNDER_PRESS.y,
    z: press.z + UNDER_PRESS.z,
  })
  const showJuice = (kitchen: Kitchen) => {
    const { pressed = 0 } = kitchen
    const isDone = kitchen.juice !== undefined
    arm.visible = hasOnMenu(kitchen, "juice")
    arm.position.y = press.y - (pressed > 0 ? DOWN : 0)
    juice.visible = arm.visible && (isDone || pressed > 0)
    juice.scale.y = isDone ? 1 : Math.max(0.01, pressed / stepsToPress(config))
  }

  const plate = topOf("pancakes")
  const onPlate = {
    x: plate.x + ON_PLATE.x,
    y: plate.y + ON_PLATE.y,
    z: plate.z + ON_PLATE.z,
  }
  const skillet = add(shape, "skillet on its plate", onPlate)
  const griddle = createGriddleView(stage, room, {
    ...{ ...onPlate, y: onPlate.y + floor },
  })

  const soup = createSoupView(stage, room, topOf("soup"))

  return {
    show(frame: Frame, isCalm: boolean) {
      const { trays } = frame.current
      const kitchen = frame.current.kitchen ?? NOT_YET
      for (const [id, mesh] of bought) mesh.visible = hasOnMenu(kitchen, id)
      for (const bowl of bowls) bowl.visible = hasOnMenu(kitchen, "sandwiches")
      showJuice(kitchen)
      skillet.visible =
        hasOnMenu(kitchen, "pancakes") && !Object.hasOwn(trays, "skillet")
      griddle.show(frame, isCalm)
      soup.show(frame, isCalm)
      lamp.show(frame.current, middleOfLamp)
    },
    dispose() {
      griddle.dispose()
      soup.dispose()
      lamp.dispose()
    },
  }
}
