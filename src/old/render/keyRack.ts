import { Container, Graphics, Text } from "pixi.js"
import { Position } from "@/src/old/ecs/components"
import type { GameWorld } from "@/src/old/ecs/world"
import { KEY_RACK } from "@/src/old/game/keys"
import type { RoomState } from "@/src/old/game/roomState"

const createKey = () =>
  new Graphics()
    .circle(0, 0, 4)
    .stroke({ width: 2, color: 0xeec65d })
    .rect(-1, 4, 2, 9)
    .fill(0xeec65d)
    .rect(0, 9, 4, 2)
    .fill(0xeec65d)

const createLabel = (text: string) =>
  new Text({
    text,
    style: { fill: 0xffffff, fontSize: 10 },
  })

export const createKeyRackStore = (container: Container) => {
  const rack = new Container()
  rack.addChild(new Graphics().rect(536, 158, 72, 34).fill(0x68452f))
  const labels = KEY_RACK.slots.map((slot) => {
    const label = createLabel(slot.label)
    label.position.set(slot.x + 5, 159)
    rack.addChild(label)
    rack.addChild(new Graphics().circle(slot.x + 8, slot.y, 2).fill(0xb8b2a7))
    return label
  })
  const keys = KEY_RACK.slots.map((slot) => {
    const key = createKey()
    key.position.set(slot.x + 8, slot.y + 2)
    rack.addChild(key)
    return key
  })
  const carried = new Container()
  carried.addChild(createKey())
  const carriedLabel = createLabel("")
  carriedLabel.position.set(6, 0)
  carried.addChild(carriedLabel)
  container.addChild(rack, carried)
  return { rack, keys, labels, carried, carriedLabel }
}

export const createKeyRackSystem =
  (
    player: number,
    state: RoomState,
    store: ReturnType<typeof createKeyRackStore>,
  ) =>
  (_world: GameWorld, _dt: number) => {
    void _world
    void _dt
    store.rack.visible = state.activeMapKey === KEY_RACK.mapKey
    KEY_RACK.slots.forEach((slot, index) => {
      store.keys[index].visible =
        state.rooms.find((room) => room.id === slot.roomId)?.keyHolder ===
        "rack"
    })
    const held = state.rooms.find((room) => room.keyHolder === "player")
    store.carried.visible = !!held
    store.carried.position.set(Position.x[player] + 14, Position.y[player] - 24)
    store.carriedLabel.text =
      KEY_RACK.slots.find((slot) => slot.roomId === held?.id)?.label ?? ""
  }
