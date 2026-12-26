import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { strangerAt, waitingSpotIn } from "@/src/sim/stranger"
import { isStuck } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"

const LOBBY = roomAt(world, world.desk)
const STREET = roomAt(world, world.wayOut!)
const COMES = 100
const at = (step: number, leaves?: number) =>
  strangerAt(world, { comes: COMES, leaves }, step, CONFIG)
/** The first step in which they stand and wait. */
const isThere = (() => {
  let step = COMES
  while (at(step)?.does !== "waits") step += 1
  return step
})()

describe("somebody who comes in and is no guest", () => {
  it("has a place to wait in the lobby, where one can stand, off the way in", () => {
    const spot = waitingSpotIn(world, CONFIG)!
    expect(roomAt(world, spot)).toBe(LOBBY)
    expect(isStuck(spot, world.rooms[LOBBY], CONFIG)).toBe(false)
    expect(spot).not.toEqual(world.desk)
  })

  it("comes along the street and through the front door, and waits there", () => {
    expect(at(COMES - 1)).toBeNull()
    expect(at(COMES)).toMatchObject({ place: world.wayOut, does: "comes" })
    const rooms = Array.from({ length: isThere - COMES + 1 }, (_, i) =>
      roomAt(world, at(COMES + i)!.place),
    )
    const turned = rooms.indexOf(LOBBY)
    expect(rooms.slice(0, turned).every((room) => room === STREET)).toBe(true)
    expect(rooms.slice(turned).every((room) => room === LOBBY)).toBe(true)
    expect(at(isThere + 1000)?.place).toEqual(waitingSpotIn(world, CONFIG))
  })

  it("walks no faster than guests, but for the step through the door", () => {
    for (let step = COMES; step < isThere; step += 1) {
      const [from, to] = [at(step)!.place, at(step + 1)!.place]
      if (roomAt(world, from) !== roomAt(world, to)) continue
      const far = Math.hypot(to.x - from.x, to.y - from.y)
      expect(far).toBeLessThanOrEqual(CONFIG.guestSpeed + 2)
    }
  })

  it("goes the same way back, and is gone", () => {
    const leaves = isThere + 50
    expect(at(leaves - 1, leaves)?.does).toBe("waits")
    expect(at(leaves + 1, leaves)?.does).toBe("leaves")
    const takes = isThere - COMES
    expect(at(leaves + takes - 1, leaves)?.does).toBe("leaves")
    expect(at(leaves + takes, leaves)?.does).toBe("isGone")
  })

  it("is at the door only as they pass through it", () => {
    const passes = Array.from(
      { length: isThere - COMES },
      (_, i) => at(COMES + i)!.isAtDoor,
    )
    expect(passes[0]).toBe(false)
    expect(passes).toContain(true)
    expect(at(isThere)?.isAtDoor).toBe(false)
  })
})
