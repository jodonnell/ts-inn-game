import type { CollisionWall } from "@/src/ecs/systems/movement"
import type { TeleportState } from "@/src/ecs/systems/teleport"
import type { InteractionPoint } from "@/src/game/fixtureInteraction"
import type { FixturePlacement, TeleportZone } from "@/src/maps/tiled"
import { createDisabledInteractionPoint } from "@/src/game/fixtures"

export type FixtureState = "dirty" | "cleaning" | "clean"

export type RoomFixture = FixturePlacement & {
  state: FixtureState
  progressMs: number
}

export type RoomNpc = {
  id: string
  name: string
  mapKey: string
  x: number
  y: number
  width: number
  height: number
}

export type GuestRoom = {
  id: string
  mapKey: string
  occupiedGuestId: string | null
  keyHolder: "rack" | "player"
}

export type RoomState = {
  openingGuest: {
    npc: RoomNpc
    status: "waiting"
    bellRang: boolean
    collisionWall?: CollisionWall
  }
  activeMapKey: string | null
  rooms: GuestRoom[]
  toggleRoomKey: (roomId: string) => boolean
  collisionWalls: CollisionWall[]
  interactionPoint: InteractionPoint
  fixtures: RoomFixture[]
  fixturesByMap: Map<string, RoomFixture[]>
  npcs: RoomNpc[]
  activeFixtureId: string | null
  activeNpcId: string | null
  teleportState: TeleportState
  replaceCollisionWalls: (walls: CollisionWall[]) => void
  replaceInteractionPoint: (point: InteractionPoint) => void
  replaceFixtures: (fixtures: RoomFixture[]) => void
  replaceNpcs: (npcs: RoomNpc[]) => void
  setActiveFixtureId: (fixtureId: string | null) => void
  setActiveNpcId: (npcId: string | null) => void
  replaceTeleportZones: (zones: TeleportZone[]) => void
}

const replaceArray = <T>(target: T[], items: T[]) => {
  const nextItems = [...items]
  target.length = 0
  target.push(...nextItems)
}

const copyInteractionPoint = (
  target: InteractionPoint,
  source: InteractionPoint,
) => {
  target.enabled = source.enabled
  target.x = source.x
  target.y = source.y
  target.radius = source.radius
  target.offsetY = source.offsetY
  target.bounds.x = source.bounds.x
  target.bounds.y = source.bounds.y
  target.bounds.width = source.bounds.width
  target.bounds.height = source.bounds.height
}

export const createRoomState = (): RoomState => {
  const collisionWalls: CollisionWall[] = []
  const interactionPoint = createDisabledInteractionPoint()
  const fixtures: RoomFixture[] = []
  const npcs: RoomNpc[] = []
  const teleportState: TeleportState = { zones: [] }
  const roomState: RoomState = {
    openingGuest: {
      npc: {
        id: "guest",
        name: "Soaked guest",
        mapKey: "hallway",
        x: 544,
        y: 256,
        width: 32,
        height: 32,
      },
      status: "waiting",
      bellRang: false,
    },
    activeMapKey: null,
    rooms: [
      {
        id: "room-1",
        mapKey: "room",
        occupiedGuestId: null,
        keyHolder: "rack",
      },
      {
        id: "room-2",
        mapKey: "room1",
        occupiedGuestId: null,
        keyHolder: "rack",
      },
    ],
    toggleRoomKey: (roomId) => {
      const room = roomState.rooms.find((room) => room.id === roomId)
      if (!room) return false
      if (room.keyHolder === "player") {
        room.keyHolder = "rack"
        return true
      }
      if (roomState.rooms.some((room) => room.keyHolder === "player"))
        return false
      room.keyHolder = "player"
      return true
    },
    collisionWalls,
    interactionPoint,
    fixtures,
    fixturesByMap: new Map(),
    npcs,
    activeFixtureId: null,
    activeNpcId: null,
    teleportState,
    replaceCollisionWalls: (walls) => {
      replaceArray(collisionWalls, walls)
    },
    replaceInteractionPoint: (point) => {
      copyInteractionPoint(interactionPoint, point)
    },
    replaceFixtures: (nextFixtures) => {
      replaceArray(fixtures, nextFixtures)
      if (
        !fixtures.some((fixture) => fixture.id === roomState.activeFixtureId)
      ) {
        roomState.activeFixtureId = null
      }
    },
    replaceNpcs: (nextNpcs) => {
      replaceArray(npcs, nextNpcs)
      if (!npcs.some((npc) => npc.id === roomState.activeNpcId)) {
        roomState.activeNpcId = null
      }
    },
    setActiveFixtureId: (fixtureId) => {
      roomState.activeFixtureId = fixtureId
    },
    setActiveNpcId: (npcId) => {
      roomState.activeNpcId = npcId
    },
    replaceTeleportZones: (zones) => {
      replaceArray(teleportState.zones, zones)
    },
  }

  return roomState
}
