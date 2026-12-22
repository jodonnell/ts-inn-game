import { beforeAll, describe, expect, it } from "vitest"
import { BoxGeometry, Mesh, MeshBasicMaterial, type SkinnedMesh } from "three"
import { createCrowd, type Crowd } from "@/src/render/crowd"
import { JOINTS } from "@/src/render/figures"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"

const { playerSpeed, running } = CONFIG
const start = innWorld.rooms.hallway.markers["room-2-door"]
const base = createGame(innWorld, { seed: 1, players: [] })

describe("how far someone leans into it as they go", () => {
  let crowd: Crowd
  beforeAll(() => {
    const part = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial())
    crowd = createCrowd(
      innWorld,
      {
        material: () => new MeshBasicMaterial(),
        tools: () => ({ mop: part(), handle: part() }),
        phone: part,
      },
      CONFIG,
    )
  })

  /** After going so far in each step for a second, by states so many apart. */
  const leanAt = (
    id: string,
    speed: number,
    apart = 1,
    /** Of a guest instead of a player, who is like this */
    guest?: Partial<Guest>,
  ) => {
    const stateAt = (step: number): GameState => {
      const place = { ...start, x: start.x + speed * step }
      const walks = { ...base.guests[0], id, place, plan: "goOut", ...guest }
      return {
        ...{ ...base, step },
        guests: guest ? [walks as Guest] : [],
        players: guest ? [] : [{ id, place }],
      }
    }
    for (let step = apart; step <= 20; step += apart) {
      const [previous, current] = [stateAt(step - apart), stateAt(step)]
      crowd.show({ previous, current, alpha: 1 }, id, ["hallway"], false)
    }
    const { skeleton } = crowd.group.getObjectByName(id) as SkinnedMesh
    return skeleton.bones[JOINTS.indexOf("body")].rotation.x
  }

  it("is more for a runner than for a walker", () => {
    expect(leanAt("runner", running.speed)).toBeGreaterThan(
      1.3 * leanAt("walker", playerSpeed),
    )
  })

  it("is as slow as they walk for a guest with a hangover", () => {
    const { guestSpeed, hangover } = CONFIG
    const usual = leanAt("well", guestSpeed, 1, {})
    const slow = leanAt("ill", hangover.speed, 1, { hungover: true })
    expect(slow / usual).toBeCloseTo(hangover.speed / guestSpeed, 1)
  })

  it("is a walker's still when a state in between never came", () => {
    expect(leanAt("late", playerSpeed, 2)).toBeCloseTo(
      leanAt("walker", playerSpeed),
      1,
    )
  })
})
