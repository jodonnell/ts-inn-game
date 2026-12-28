import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { gunOf } from "@/src/outside/combat/sim/raid/kit"
import { shownAs } from "@/src/outside/town/session/places"
import { isArm } from "@/src/outside/town/sim/arming"
import { LOOT } from "@/src/outside/town/sim/gives"
import { LOOT_PICTURES } from "@/src/outside/town/ui/lootPictures"

it("has a picture of each thing that can be found, in the shape of its cells", () => {
  for (const what of LOOT) {
    expect(LOOT_PICTURES[what]).toContain("svg")
    const folder = isArm(what) ? "combat/ui/raid/arms" : "town/ui/loot"
    const svg = readFileSync(
      `src/outside/${folder}/${gunOf(what)?.kind ?? what}.svg`,
      "utf8",
    )
    const [, , width, height] = svg.match(/viewBox="([^"]+)"/)![1].split(" ")
    const shape = shownAs(what)
    expect(+width / +height, what).toBe(shape.width / shape.height)
  }
})
