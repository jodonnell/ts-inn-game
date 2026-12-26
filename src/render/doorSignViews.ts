import {
  Box3,
  type BufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
} from "three"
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

/** Puts signs on the doors of a room, as seen from there, and shows the card on each as it is now. */
export function* createDoorSignViews(
  stage: Stage,
  map: string,
  /** Of all rooms whose keys there are, now and as it was built. */
  hooksNow: () => Hooks,
  doorCards: DoorCards,
  spares: Object3D,
) {
  const { config, roomOf, materialOf, meshOf } = stage
  const hooks = hooksNow()
  /** The number of a room, which can hang on the door of any. */
  const numberOf = (room: string) =>
    stage.shared(`number of ${room}`, () =>
      hangingNumber(hooksNow().find((hook) => hook.room === room)!),
    )
  // For the graphics card to take in, whichever door it comes to hang on
  if (Object.hasOwn(stage.world.guestRooms, map))
    spares.add(meshOf(numberOf(map), "spare"))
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
  /** The number on each door by itself, for when some are off or wrong. */
  const single: Readonly<{ room: string; mesh: Mesh }>[] = []
  /** Hangs one on a door, which can be that of any room. */
  const hangNumber = (
    parent: Object3D,
    room: string,
    [x, y, z]: readonly [number, number, number],
    material: Material,
  ) => {
    const name = `number of ${room} on ${room}`
    const mesh = meshOf(numberOf(room), name, material)
    mesh.position.set(x, y, z)
    mesh.visible = false
    parent.add(mesh)
    single.push({ room, mesh })
  }
  const inside = stage.world.rooms[map]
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
    yield
    const at = [door.middle, OVER_DOOR.height, wall] as const
    hangNumber(frame, door.room, at, own)
    yield
  }
  const doors = signed.filter(({ facing }) => facing === "south")
  // Each with the wall it is on
  const walls = new Set(doors.map(({ id }) => room.sideOf(id)))
  for (const wall of walls) {
    const onIt = doors.filter(({ id }) => room.sideOf(id) === wall)
    const signs = meshOf(doorSigns(onIt), "door signs", materialOf(map))
    wall.add(signs)
    usual.push(signs)
    yield
    const { height, out } = OVER_DOOR
    for (const { room: name, middle, wall: z } of onIt) {
      hangNumber(wall, name, [middle, height, z + out], materialOf(map))
      yield
    }
  }
  for (const door of doors) {
    // On the leaf, which turns on its hinge
    const leaf = room.leafOf(door.id)
    hangCards(leaf, door, materialOf(map))
    yield
    if (!door.name) continue
    const { x, z } = leaf.position
    const sign = doorName(door, door.name).translate(-x, 0, -z)
    leaf.add(meshOf(sign, "name sign", materialOf(map)))
  }

  /** For one of the players. */
  return (state: GameState, playerId: string) => {
    const areRight = hooksNow().every(({ room }) => hasItsNumber(state, room))
    for (const signs of usual) signs.visible = areRight
    for (const { room, mesh } of single) {
      const own = areRight ? null : numberOn(state, room)
      mesh.visible = own !== null
      if (own === null) continue
      mesh.geometry = numberOf(own)
      mesh.name = `number of ${own} on ${room}`
    }
    for (const [room, hang] of hangDish) {
      const what = dishFor(state, room, playerId)
      if (what) hang(what)
    }
    for (const { room, card, mesh } of cards)
      mesh.visible = doorCardOf(stage.world, state, room, playerId) === card
  }
}
