import type { BufferGeometry, Mesh, Vector3Like } from "three"
import { hasOnMenu, MENU } from "@/src/sim/menu"
import { stepsToPress } from "@/src/sim/kitchen"
import type { Kitchen, MenuId } from "@/src/sim/state"
import type { Furniture } from "@/src/sim/world"
import { areaOf } from "./areas"
import type { Frame } from "./frame"
import { BOUGHT, juiceShape, lever, middleOnTop, UNDER_PRESS } from "./meals"
import type { Stage } from "./stage"

/*
 * The counter along the front of the kitchen, with what is bought for the menu on it, and
 * what is being made there. It shows by itself how far it is.
 */

/** The piece of the counter that each stands on. */
const STANDS_ON: Readonly<Record<MenuId, Furniture["kind"]>> = {
  juice: "juicer",
}
/** How far down the lever of the press goes, in tiles. */
const DOWN = 0.07

export const createMenuView = (stage: Stage, room: string) => {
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
  const topOf = (id: MenuId) => {
    const piece = world.rooms[room].furniture.find(
      ({ kind }) => kind === STANDS_ON[id],
    )!
    return middleOnTop(areaOf(piece, config))
  }
  const NAMES: Readonly<Record<MenuId, string>> = { juice: "press for juice" }
  const bought = MENU.map((id): readonly [MenuId, Mesh] => [
    id,
    add(BOUGHT[id](), NAMES[id], topOf(id)),
  ])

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

  return {
    show({ current: { kitchen } }: Frame) {
      if (!kitchen) return
      for (const [id, mesh] of bought) mesh.visible = hasOnMenu(kitchen, id)
      showJuice(kitchen)
    },
  }
}
