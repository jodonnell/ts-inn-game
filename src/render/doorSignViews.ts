import { Box3, type BufferGeometry, type Material, type Object3D } from "three"
import { hasItsNumber, numberOn } from "@/src/sim/numbers"
import type { Ordered } from "./dishDrawings"
import type { GameState } from "@/src/sim/state"
import type { OpensOn } from "./buildingSite"
import {
  DOOR_CARDS,
  dishCardOf,
  dishFor,
  doorCardOf,
  type DishCard,
  type DoorCard,
} from "./doorCards"
import {
  blockedToiletSign,
  breakfastSign,
  cobwebSign,
  doNotDisturbSign,
  doorName,
  doorSigns,
  fullBinSign,
  lowDoorSign,
  hangingNumber,
  OVER_DOOR,
  inShowerSign,
  makeUpRoomSign,
  reservedCard,
  wantedShoeSign,
  wantsCoffeeSign,
  wantsLuggageSign,
  wantsSheetsSign,
  wantsTowelSign,
} from "./doorSigns"
import type { Hooks } from "./keyViews"
import type { Stage } from "./stage"
import { doorPlaces } from "./walls"

/*
 * What is on the doors of guest rooms: their numbers and names, and the cards that hang
 * there, of which each door shows one at most.
 */

/** What the cards on the doors of guest rooms say, in the player's language. */
export type DoorCards = Readonly<{
  /** Of a guest who has settled in, */
  doNotDisturb: string
  /** and of one who is out for a while, until their room is made up. */
  makeUpRoom: string
  /** And that of a room that is kept for somebody, as the sign at its key says too. */
  reserved: string
  /** And the notes where a wing is built */
  opens: OpensOn
}>

/** Puts signs on the doors, and shows the card on each as it is now. */
export const createDoorSignViews = (
  { world, config, roomOf, materialOf, meshOf }: Stage,
  hooks: Hooks,
  doorCards: DoorCards,
) => {
  /** The cards on the door of each guest room, of which one shows at most. */
  const cards: Readonly<{
    room: string
    card: DoorCard | DishCard
    mesh: Object3D
  }>[] = []
  /** Those with a dish are made as they are first needed, as there are many of them. */
  const hangDish = new Map<string, (what: Ordered) => void>()
  /** Hangs all of them on the leaf of a door, which they turn with. */
  const hangCards = (
    leaf: Object3D,
    door: Readonly<{ room: string; middle: number; wall: number }>,
    own: Material,
  ) => {
    const { x, z } = leaf.position
    const { doNotDisturb, makeUpRoom, reserved } = doorCards
    const shapes: Readonly<Record<DoorCard, BufferGeometry>> = {
      "do not disturb": doNotDisturbSign(door, doNotDisturb),
      "in the shower": inShowerSign(door),
      "wants a towel": wantsTowelSign(door),
      "toilet is blocked": blockedToiletSign(door),
      "wants a coffee": wantsCoffeeSign(door),
      "waits for luggage": wantsLuggageSign(door),
      "bin is full": fullBinSign(door),
      "cobweb over the bed": cobwebSign(door),
      "wants clean sheets": wantsSheetsSign(door),
      reserved: reservedCard(door, reserved),
      "shoe is wanted": wantedShoeSign(door),
      "make up room": makeUpRoomSign(door, makeUpRoom),
    }
    const hang = (card: DoorCard | DishCard, shape: BufferGeometry) => {
      const mesh = meshOf(shape.translate(-x, 0, -z), card, own)
      leaf.add(mesh)
      cards.push({ room: door.room, card, mesh })
    }
    for (const card of DOOR_CARDS) hang(card, shapes[card])
    const { room } = door
    hangDish.set(room, (what) => {
      const card = dishCardOf(what)
      if (!cards.some((each) => each.room === room && each.card === card))
        hang(card, breakfastSign(door, what))
    })
  }
  /** The numbers of doors as they mostly are, which stay together while all are right. */
  const usual: Object3D[] = []
  /** Every number on every door, for when some are off or wrong. */
  const single: Readonly<{ room: string; own: string; mesh: Object3D }>[] = []
  const shapes = hooks.map((hook) => ({
    ...{ own: hook.room, shape: hangingNumber(hook) },
  }))
  /** Hangs one of each on a door, of which one shows at most. */
  const hangNumbers = (
    parent: Object3D,
    room: string,
    [x, y, z]: readonly [number, number, number],
    material: Material,
  ) => {
    for (const { own, shape } of shapes) {
      const mesh = meshOf(shape, `number of ${own} on ${room}`, material)
      mesh.position.set(x, y, z)
      mesh.visible = false
      parent.add(mesh)
      single.push({ room, own, mesh })
    }
  }
  for (const [map, inside] of Object.entries(world.rooms)) {
    // In the same order, the front door among them
    const places = doorPlaces(inside, config)
    const signed = inside.doors.flatMap(({ to, id }, i) => {
      const hook = hooks.find(({ room }) => room === to.room)
      const { facing, middle, wall } = places[i]
      return hook ? [{ ...hook, middle, wall, id, facing }] : []
    })
    const room = roomOf(map)
    // A door in a wall at the front stands in a low wall: its number is on its frame, to be
    // read while it is open too, and its cards are on the side of its leaf that is seen.
    for (const door of signed.filter(({ facing }) => facing === "north")) {
      const leaf = room.leafOf(door.id)
      const own = materialOf(map)
      hangCards(leaf, { ...door, wall: leaf.position.z }, own)
      const { frame } = room.standingDoors.find(({ id }) => id === door.id)!
      const wall = new Box3().setFromObject(frame).max.z
      const signs = meshOf(lowDoorSign({ ...door, wall }), "door signs", own)
      frame.add(signs)
      usual.push(signs)
      const at = [door.middle, OVER_DOOR.height, wall] as const
      hangNumbers(frame, door.room, at, own)
    }
    const doors = signed.filter(({ facing }) => facing === "south")
    if (doors.length === 0) continue
    // Each with the wall it is on
    const walls = new Set(doors.map(({ id }) => room.sideOf(id)))
    for (const wall of walls) {
      const onIt = doors.filter(({ id }) => room.sideOf(id) === wall)
      const signs = meshOf(doorSigns(onIt), "door signs", materialOf(map))
      wall.add(signs)
      usual.push(signs)
      const { height, out } = OVER_DOOR
      for (const { room: name, middle, wall: z } of onIt)
        hangNumbers(wall, name, [middle, height, z + out], materialOf(map))
    }
    for (const door of doors) {
      // On the leaf, which turns on its hinge
      const leaf = room.leafOf(door.id)
      hangCards(leaf, door, materialOf(map))
      if (!door.name) continue
      const { x, z } = leaf.position
      const sign = doorName(door, door.name).translate(-x, 0, -z)
      leaf.add(meshOf(sign, "name sign", materialOf(map)))
    }
  }

  /** For one of the players. */
  return (state: GameState, playerId: string) => {
    const areRight = hooks.every(({ room }) => hasItsNumber(state, room))
    for (const signs of usual) signs.visible = areRight
    for (const { room, own, mesh } of single)
      mesh.visible = !areRight && numberOn(state, room) === own
    for (const [room, hang] of hangDish) {
      const what = dishFor(state, room, playerId)
      if (what) hang(what)
    }
    for (const { room, card, mesh } of cards)
      mesh.visible = doorCardOf(world, state, room, playerId) === card
  }
}
