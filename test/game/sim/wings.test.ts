import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { sleeps } from "@/src/game/sim/residents"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { eventsHudOf } from "@/src/game/ui/eventsHud"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { findRoom } from "@/src/sim/world"
import { after, pressing } from "./days"
import { grown, inWing } from "./grown"

/* What a game with a town adds to the inn goes on in a wing of it too, once that is open. */

describe("an open wing", () => {
  const evening = grown(20 * 60)
  const world = worldOf(innWorld, evening)
  const there = inWing(evening)

  it("is there for whoever presses E in it, and for what is said over it", () => {
    const pressed = after(there, 1, { ann: pressing })
    expect(stateOf(pressed, innWorld)).not.toBeNull()
    expect(homeHudOf(innWorld, there, "ann")).not.toBeNull()
    const events = { ...there.town!.events }
    const town = { ...there.town!, events }
    expect(eventsHudOf(innWorld, { ...there, town }, "ann")).not.toBeNull()
  })

  it("has who has a room in it sleep there", () => {
    const night = after(grown(23 * 60), 2500)
    expect(night.livedIn).toBeDefined()
    expect(sleeps(world, night, "armorer", CONFIG)).toBe(true)
    const [room] = Object.keys(night.livedIn!)
    expect(findRoom(world, night.town!.residents.armorer!.place)).toBe(room)
  })
})
