import { describe, expect, it } from "vitest"
import { Container } from "pixi.js"
import {
  createKeyRackStore,
  createKeyRackSystem,
} from "@/src/old/render/keyRack"
import { createRoomState } from "@/src/old/game/roomState"
import { createGameWorld } from "@/src/old/ecs/world"
import { spawnPlayer } from "@/src/old/ecs/entities/player"

describe("key rack", () => {
  it("shows numbered hooks, removes the taken key, and displays it beside the player across maps", () => {
    const container = new Container()
    const store = createKeyRackStore(container)
    const state = createRoomState()
    const world = createGameWorld()
    const player = spawnPlayer(world, { x: 552, y: 208 })
    const render = createKeyRackSystem(player, state, store)
    state.activeMapKey = "hallway"
    render(world, 0)
    expect(store.keys.every((key) => key.getBounds().maxY <= 192)).toBe(true)
    expect(store.labels.every((label) => label.y < 176)).toBe(true)
    expect(store.rack.visible).toBe(true)
    expect(store.keys.map((key) => key.visible)).toEqual([true, true])
    expect(store.labels.map((label) => label.text)).toEqual(["1", "2"])
    expect(store.carried.visible).toBe(false)
    state.toggleRoomKey("room-1")
    render(world, 0)
    expect(store.keys.map((key) => key.visible)).toEqual([false, true])
    expect(store.carried).toMatchObject({ visible: true, x: 566, y: 184 })
    expect(store.carriedLabel.text).toBe("1")
    state.activeMapKey = "room"
    render(world, 0)
    expect(store.rack.visible).toBe(false)
    expect(store.carried.visible).toBe(true)
    state.activeMapKey = "hallway"
    state.toggleRoomKey("room-1")
    render(world, 0)
    expect(store.keys.map((key) => key.visible)).toEqual([true, true])
    expect(store.carried.visible).toBe(false)
  })
})
