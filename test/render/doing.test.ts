import { describe, expect, it } from "vitest"
import { carryingSide, deedOf } from "@/src/render/doing"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { Place } from "@/src/sim/world"

const tile = CONFIG.unitsPerTile
const at = (map: string, x: number, y: number): Place => ({
  ...{ map, x: x * tile, y: y * tile },
})
const started = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })
const [guest] = started.guests

/** A game in which these two stand at these places. */
const withPlayers = (ann: Place, bob: Place): GameState => ({
  ...started,
  players: [
    { id: "ann", place: ann },
    { id: "bob", place: bob },
  ],
})

const deed = (state: GameState, kind: "player" | "guest", id: string) =>
  deedOf(innWorld, state, { kind, id }, CONFIG)

describe("what someone is seen doing", () => {
  const apart = at("room-1", 12, 11)

  it("is standing about, facing nothing, if it is nothing else", () => {
    const state = withPlayers(guest.place, apart)
    for (const id of ["ann", "bob"]) {
      expect(deed(state, "player", id)).toEqual({
        ...{ pose: "stand", towards: null, holdsKey: false },
      })
    }
    expect(deed(state, "guest", guest.id).pose).toBe("stand")
  })

  it("is talking to each other, for both of the two who talk", () => {
    const beside = { ...guest.place, x: guest.place.x - tile }
    const state = tick(innWorld, withPlayers(beside, apart), {
      ann: { ...NO_INPUT, interactPressed: true },
    })
    expect(state.players[0].talk).toBeDefined()
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "talk", towards: guest.place },
    })
    expect(deed(state, "guest", guest.id)).toMatchObject({
      ...{ pose: "talk", towards: beside },
    })
    expect(deed(state, "player", "bob").pose).toBe("stand")
  })

  it("is working on what interact is held for, and facing it", () => {
    const leak = innWorld.maps["room-2"].fixtures.find(
      ({ type }) => type === "leak",
    )!
    const beside = {
      ...{ map: "room-2", x: leak.x - CONFIG.playerHalfSize - 1 },
      y: leak.y + leak.height / 2,
    }
    const hold = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    const before = withPlayers(beside, apart)
    const working = tick(innWorld, before, { ann: hold })
    const { pose, towards } = deed(working, "player", "ann")
    expect(pose).toBe("work")
    expect(towards!.x).toBeGreaterThan(beside.x)
    expect(towards!.y).toBe(beside.y)
    expect(deed(working, "player", "bob").pose).toBe("stand")

    const letGo = tick(innWorld, working, { ann: NO_INPUT })
    expect(deed(letGo, "player", "ann").pose).toBe("stand")
  })

  it("faces nothing new while working on what is underfoot", () => {
    const place = at("hallway", 10, 8)
    const mud = {
      ...{ id: "mud", map: "hallway", work: 0, width: 2400, height: 1200 },
      ...{ x: place.x - 1200, y: place.y - 600 },
    }
    const state = {
      ...started,
      mud: [mud],
      players: [{ id: "ann", place, workIn: 0 }],
    }
    expect(deed(state, "player", "ann")).toMatchObject({
      ...{ pose: "work", towards: null },
    })
  })

  it("is holding the key they have", () => {
    const state: GameState = {
      ...withPlayers(apart, apart),
      keys: {
        "room-1": { kind: "guest", id: guest.id },
        "room-2": { kind: "player", id: "bob" },
      },
    }
    expect(deed(state, "player", "ann").holdsKey).toBe(false)
    expect(deed(state, "player", "bob").holdsKey).toBe(true)
    expect(deed(state, "guest", guest.id).holdsKey).toBe(true)
  })
})

it("has a key in the hand that the body doesn't hide from the camera", () => {
  // The camera looks from the south-east: the body hides what is north-west.
  for (let turn = 0; turn < 64; turn += 1) {
    const heading = (turn / 64) * 2 * Math.PI
    const sign = carryingSide(heading) === "left" ? 1 : -1
    const towardsCamera =
      (sign * Math.cos(heading) - sign * Math.sin(heading)) * Math.SQRT1_2
    expect(towardsCamera).toBeGreaterThan(-0.2)
  }
})
