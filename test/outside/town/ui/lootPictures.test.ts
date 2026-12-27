import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { shapeOf } from "@/src/outside/town/session/places"
import { LOOT } from "@/src/outside/town/sim/gives"
import { LOOT_PICTURES } from "@/src/outside/town/ui/lootPictures"

it("has a picture of each thing that can be found, in the shape of its cells", () => {
  for (const what of LOOT) {
    expect(LOOT_PICTURES[what]).toContain("svg")
    const svg = readFileSync(`src/outside/town/ui/loot/${what}.svg`, "utf8")
    const [, , width, height] = svg.match(/viewBox="([^"]+)"/)![1].split(" ")
    const shape = shapeOf(what)
    expect(+width / +height, what).toBe(shape.width / shape.height)
  }
})
