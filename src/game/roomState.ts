import { getNpcCollisionWall } from "@/src/game/npcs"
import type { CollisionWall } from "@/src/ecs/systems/movement"
import type { TeleportState } from "@/src/ecs/systems/teleport"
import type { InteractionPoint } from "@/src/game/fixtureInteraction"
import type { FixturePlacement, TeleportZone } from "@/src/maps/tiled"
import { createDisabledInteractionPoint } from "@/src/game/fixtures"

export type FixtureState = "dirty" | "cleaning" | "clean" | "contained"

export type RoomFixture = FixturePlacement & {
  state: FixtureState
  progressMs: number
}

export type RoomNpc = {
  id: string
  name: string
  dialogKey?: string
  mapKey: string
  x: number
  y: number
  width: number
  height: number
}

export type GuestRoom = {
  navigation: {
    hallwayEntrance: { x: number; y: number }
    interiorEntrance: { x: number; y: number }
    guestDestination: { x: number; y: number }
  }
  id: string
  mapKey: string
  occupiedGuestId: string | null
  keyHolder: "rack" | "player" | "guest"
}

export type RoomState = {
  openingGuest: {
    npc: RoomNpc
    status:
      | "waiting"
      | "walking"
      | "staying"
      | "returning"
      | "complaining"
      | "departed"
    mudDistance?: number
    inspectionSeconds: number
    assignedRoomId?: string
    bellRang: boolean
  }
  payments: { guestId: string; roomId: string; amount: number }[]
  handKeyToGuest: () => boolean
  turnAwayOpeningGuest: () => boolean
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
  updateNpc: (npc: RoomNpc, present?: boolean) => void
  projectNpcs: (mapKey: string | null) => void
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
  const npcRegistry = new Map<string, RoomNpc>()
  let npcWalls = new Set<CollisionWall>()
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
      inspectionSeconds: 0,
    },
    payments: [],
    turnAwayOpeningGuest: () => {
      const guest = roomState.openingGuest
      if (guest.status !== "waiting") return false
      guest.status = "departed"
      guest.npc.dialogKey = "guestTurnedAway"
      return true
    },
    handKeyToGuest: () => {
      const guest = roomState.openingGuest
      const room = roomState.rooms.find((room) => room.keyHolder === "player")
      const reassigning = guest.status === "complaining"
      if (
        (guest.status !== "waiting" && !reassigning) ||
        !room ||
        room.occupiedGuestId
      )
        return false
      if (reassigning) {
        const previous = roomState.rooms.find(
          (candidate) => candidate.id === guest.assignedRoomId,
        )!
        previous.occupiedGuestId = null
        previous.keyHolder = "rack"
      }
      room.keyHolder = "guest"
      room.occupiedGuestId = guest.npc.id
      guest.assignedRoomId = room.id
      guest.status = "walking"
      guest.npc.dialogKey = reassigning ? "guestReassigned" : "guestAssigned"
      if (!reassigning)
        roomState.payments.push({
          guestId: guest.npc.id,
          roomId: room.id,
          amount: 50,
        })
      return true
    },
    activeMapKey: null,
    rooms: [
      {
        id: "room-1",
        mapKey: "room",
        navigation: {
          hallwayEntrance: { x: 128, y: 256 },
          interiorEntrance: { x: 288, y: 256 },
          guestDestination: { x: 288, y: 352 },
        },
        occupiedGuestId: null,
        keyHolder: "rack",
      },
      {
        id: "room-2",
        mapKey: "room1",
        navigation: {
          hallwayEntrance: { x: 384, y: 256 },
          interiorEntrance: { x: 288, y: 256 },
          guestDestination: { x: 288, y: 352 },
        },
        occupiedGuestId: null,
        keyHolder: "rack",
      },
    ],
    toggleRoomKey: (roomId) => {
      const room = roomState.rooms.find((room) => room.id === roomId)
      if (!room || room.keyHolder === "guest") return false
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
    updateNpc: (npc, present = true) => {
      if (present) npcRegistry.set(npc.id, npc)
      else npcRegistry.delete(npc.id)
    },
    projectNpcs: (mapKey) => {
      const baseWalls = collisionWalls.filter((wall) => !npcWalls.has(wall))
      const visible = [...npcRegistry.values()].filter(
        (npc) => npc.mapKey === mapKey,
      )
      npcWalls = new Set(visible.map(getNpcCollisionWall))
      roomState.replaceNpcs(visible)
      roomState.replaceCollisionWalls([...baseWalls, ...npcWalls])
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
