import { beforeAll, describe, expect, it } from "vitest"
import { BoxGeometry, Mesh, MeshBasicMaterial, type SkinnedMesh } from "three"
import { createCigarette } from "@/src/render/cigarette"
import { createCrowd, type Crowd } from "@/src/render/crowd"
import { JOINTS } from "@/src/shared/render/figures"
import { swayAt } from "@/src/render/swaying"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import {
  createGame,
  type GameState,
  type Guest,
  type Player,
} from "@/src/sim/state"

const { playerSpeed, running } = CONFIG
const start = innWorld.rooms.hallway.markers["room-2-door"]
const base = createGame(innWorld, { seed: 1, players: [] })

const makeCrowd = () => {
  const part = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial())
  return createCrowd(
    { world: innWorld },
    {
      material: () => new MeshBasicMaterial(),
      tools: () => ({
        parts: {
          mop: { foot: part(), handle: part() },
          plunger: { foot: part(), handle: part() },
          duster: { foot: part(), handle: part() },
          hammer: { foot: part(), handle: part() },
          sledge: { foot: part(), handle: part() },
          log: { foot: part(), handle: part() },
          poker: { foot: part(), handle: part() },
          knife: { foot: part(), handle: part() },
        },
        drops: [],
      }),
      phone: part,
      laptop: () => ({ open: part(), shut: part() }),
      notebook: part,
      cup: part,
      towel: part,
      cigarette: () => createCigarette(part(), [part()]),
    },
    CONFIG,
  )
}

describe("how far someone leans into it as they go", () => {
  let crowd: Crowd
  beforeAll(() => {
    crowd = makeCrowd()
  })

  /** After going so far in each step for a second, by states so many apart. */
  const leanAt = (
    id: string,
    speed: number,
    apart = 1,
    /** Of a guest instead of a player, who is like this */
    guest?: Partial<Guest>,
    /** What a player has bought */
    owns: Player["owns"] = [],
  ) => {
    const stateAt = (step: number): GameState => {
      const place = { ...start, x: start.x + speed * step }
      const walks = { ...base.guests[0], id, place, plan: "goOut", ...guest }
      return {
        ...{ ...base, step },
        guests: guest ? [walks as Guest] : [],
        players: guest ? [] : [{ id, place, owns }],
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

  it("is still a walker's in running shoes, and a runner's when they run", () => {
    const { percentFaster } = CONFIG.shop.runningShoes
    const faster = (speed: number) => speed * (1 + percentFaster / 100)
    const shoes = [undefined, ["runningShoes"]] as const
    const walks = leanAt("shod", faster(playerSpeed), 1, ...shoes)
    const runs = leanAt("shod runner", faster(running.speed), 1, ...shoes)
    expect(walks).toBeGreaterThan(leanAt("walker", playerSpeed))
    expect(runs).toBeGreaterThan(leanAt("runner", running.speed))
    expect(runs).toBeGreaterThan(1.3 * walks)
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

it("tells where those on their feet are drawn, and who of them walks", () => {
  const crowd = makeCrowd()
  const stateAt = (step: number): GameState => ({
    ...{ ...base, step, guests: [] },
    players: [
      { id: "ann", place: { ...start, x: start.x + playerSpeed * step } },
      { id: "bob", place: start },
    ],
  })
  for (let step = 1; step <= 5; step += 1) {
    const [previous, current] = [stateAt(step - 1), stateAt(step)]
    crowd.show({ previous, current, alpha: 1 }, "ann", ["hallway"], false)
  }
  const feet = crowd.feet()
  expect(feet).toHaveLength(2)
  for (const [id, isWalking] of [
    ["ann", true],
    ["bob", false],
  ] as const) {
    const { x, z } = crowd.group.getObjectByName(id)!.position
    expect(feet).toContainEqual({ x, z, isWalking })
  }
  // Nobody of those who are not in view
  const state = stateAt(5)
  const frame = { previous: state, current: state, alpha: 1 }
  crowd.show(frame, "ann", ["lobby"], false)
  expect(crowd.feet()).toEqual([])
  crowd.dispose()
})

describe("who comes home from a party", () => {
  const { unitsPerTile, singing } = CONFIG
  const lobbyDoor = innWorld.rooms.hallway.markers["lobby-door"]
  const drunk: Partial<Guest> = {
    ...{ plan: "comeBack", purpose: "party", hungover: true },
    tipsy: { voice: "loudly" },
  }
  /** How they are drawn in each step along the hallway, from the lobby's door. */
  const walk = (guest: Partial<Guest>, isCalm = false) => {
    const crowd = makeCrowd()
    const stateAt = (step: number): GameState => {
      const place = { ...lobbyDoor, x: lobbyDoor.x - singing.speed * step }
      const walks = { ...base.guests[0], ...guest, id: "pat", place }
      return { ...base, step, players: [], guests: [walks as Guest] }
    }
    const drawn = Array.from({ length: 400 }, (_, i) => {
      const [previous, current] = [stateAt(i), stateAt(i + 1)]
      crowd.show({ previous, current, alpha: 1 }, "ann", ["hallway"], isCalm)
      const mesh = crowd.group.getObjectByName("pat") as SkinnedMesh
      const boneOf = (joint: (typeof JOINTS)[number]) =>
        mesh.skeleton.bones[JOINTS.indexOf(joint)]
      return {
        aside: mesh.position.z - lobbyDoor.y / unitsPerTile,
        roll: boneOf("body").rotation.z,
        gape: boneOf("gape").scale.y,
      }
    })
    crowd.dispose()
    return drawn
  }
  const most = (each: readonly number[]) => Math.max(...each.map(Math.abs))
  const asidesOf = (drawn: ReturnType<typeof walk>) =>
    drawn.map(({ aside }) => aside)

  it("sways from side to side, gently, and leans over with it", () => {
    const drawn = walk(drunk)
    const asides = asidesOf(drawn)
    expect(Math.max(...asides)).toBeGreaterThan(0.15)
    expect(Math.min(...asides)).toBeLessThan(-0.15)
    expect(most(asides)).toBeLessThan(0.5)
    // With no jumps: never faster to the side than ahead
    const steps = asides.slice(1).map((each, i) => each - asides[i])
    expect(most(steps)).toBeLessThan(singing.speed / unitsPerTile)
    expect(most(drawn.map(({ roll }) => roll))).toBeGreaterThan(
      1.5 * most(walk({ plan: "comeBack" }).map(({ roll }) => roll)),
    )
  })

  it("goes straight and upright through a door, wherever they are in their sway", () => {
    for (let walked = 0; walked < 12; walked += 0.5)
      for (const each of Object.values(swayAt(walked, 0.5)))
        expect(each).toBeCloseTo(0)
    // So nothing jumps as they are in their room, and sway no more.
    const [first] = asidesOf(walk(drunk))
    expect(Math.abs(first)).toBeLessThan(0.05)
  })

  it("sways on once asked to be quiet, but not who is sober, or with reduced motion", () => {
    expect(
      most(asidesOf(walk({ ...drunk, tipsy: { hushed: 0 } }))),
    ).toBeGreaterThan(0.15)
    for (const drawn of [walk({ plan: "comeBack" }), walk(drunk, true)])
      expect(most(asidesOf(drawn))).toBeLessThan(1e-6)
  })

  it("has their mouth wide open as they sing, and only agape as they don't", () => {
    const says = { line: "sings", since: 0 } as const
    const gapeOf = (guest: Partial<Guest>) =>
      Math.max(
        ...walk(guest)
          .slice(0, 40)
          .map(({ gape }) => gape),
      )
    expect(gapeOf({ ...drunk, says })).toBeGreaterThan(gapeOf(drunk) + 0.15)
  })
})
