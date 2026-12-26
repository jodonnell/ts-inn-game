import type { Material } from "three"
import { cigaretteShapes, CLOUDS, createCigarette } from "./cigarette"
import { cupInHand } from "./coffee"
import type { MakeProps } from "./figurePool"
import { notebook, openLaptop, phoneInHand, shutLaptop } from "./ornaments"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { towelAround } from "./showers"
import type { createShine } from "./shine"
import type { Stage } from "./stage"
import { toolShapes } from "./toolShapes"
import { toolMeshes } from "./tools"

/*
 * What people hold and use: their tools, phones, laptops, cups and cigarettes.
 */

export const createProps = (
  { meshOf }: Stage,
  shine: ReturnType<typeof createShine>,
) => {
  const shapesOfTools = toolShapes()
  const phoneShapes = phoneInHand()
  const laptopShapes = openLaptop()
  const shutShape = shutLaptop()
  const notebookShape = notebook()
  const cupShape = cupInHand()
  const emptyShape = cupInHand(true)
  /** A laptop with its screen on. */
  const makeLaptop = (name: string, own?: Material) => {
    const laptop = meshOf(laptopShapes.laptop, name, own)
    const { screen } = laptopShapes
    laptop.add(readyMesh(screen, shine.handScreen, "laptop screen"))
    return laptop
  }
  const towelShape = towelAround()
  const smoked = cigaretteShapes()

  /** What each person is made with. */
  const inHand: Omit<MakeProps, "material"> = {
    tools: () => toolMeshes(shapesOfTools, meshOf),
    phone() {
      const phone = meshOf(phoneShapes.phone, "phone")
      const { screen } = phoneShapes
      phone.add(readyMesh(screen, shine.handScreen, "phone screen"))
      return phone
    },
    laptop: () => ({
      open: makeLaptop("laptop, open"),
      shut: meshOf(shutShape, "laptop, shut"),
    }),
    notebook: () => meshOf(notebookShape, "notebook"),
    cup: () => meshOf(cupShape, "cup"),
    towel: () => meshOf(towelShape, "towel"),
    cigarette: () =>
      createCigarette(
        meshOf(smoked.stick, "cigarette"),
        Array.from({ length: CLOUDS }, () => meshOf(smoked.cloud, "smoke")),
      ),
  }
  return { inHand, makeLaptop, cup: cupShape, emptyCup: emptyShape }
}
