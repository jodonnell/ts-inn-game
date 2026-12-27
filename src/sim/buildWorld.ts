import { CONFIG, type Config } from "./config"
import { boardsIn, websIn } from "./disrepair"
import { coffeeIn, seatsIn, spotsIn } from "./seats"
import { isStuck } from "./walking"
import {
  type Point,
  type Rect,
  type MarkerRef,
  type Door,
  type Scenery,
  type Litter,
  type FixturePlan,
  type RoomPlan,
  type InnPlan,
  box,
  type Fixture,
  type RoomMap,
  type World,
  type Furniture,
  type Descent,
  type Stairs,
  type StairsPlan,
  isOverlapping,
  placeOf,
} from "./world"

/*
 * Builds the world from the plan of the inn, and says what is wrong with a plan.
 */

const toUnits = (tiles: number, config: Config) =>
  Math.round(tiles * config.unitsPerTile)

const pointToUnits = ({ x, y }: Point, config: Config): Point => ({
  x: toUnits(x, config),
  y: toUnits(y, config),
})

const rectToUnits = (rect: Rect, config: Config): Rect => ({
  ...pointToUnits(rect, config),
  width: toUnits(rect.width, config),
  height: toUnits(rect.height, config),
})

/** Something in a room, moved by where the room's corner is in the inn. */
const moveBy =
  ({ x, y }: Point) =>
  <T extends Point>(thing: T): T => ({
    ...thing,
    x: thing.x + x,
    y: thing.y + y,
  })

const mapValues = <T, U>(
  record: Record<string, T>,
  convert: (value: T, key: string) => U,
): Record<string, U> =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, convert(value, key)]),
  )

const buildFixture = (
  { seconds, ...fixture }: FixturePlan,
  config: Config,
): Fixture => ({
  ...fixture,
  ...rectToUnits(fixture, config),
  workSteps: Math.round(seconds * config.stepsPerSecond),
})

export const NO_SCENERY: Scenery = {
  ...{ rugs: [], standing: [], hanging: [], onTop: [] },
}

const buildScenery = (
  { rugs, standing, hanging, onTop }: Scenery,
  move: ReturnType<typeof moveBy>,
  config: Config,
): Scenery => ({
  rugs: rugs.map((rug) => move({ ...rug, ...rectToUnits(rug, config) })),
  standing: standing.map((piece) =>
    move({ ...piece, ...rectToUnits(piece, config) }),
  ),
  hanging: hanging.map((piece) =>
    move({
      ...piece,
      ...pointToUnits(piece, config),
      width: toUnits(piece.width, config),
    }),
  ),
  onTop: onTop.map((piece) =>
    move({ ...piece, ...pointToUnits(piece, config) }),
  ),
})

const idBetween = (room: string, other: string) =>
  [room, other].toSorted().join("/")

/** The id of a door, from the room it is in and the one it leads to. */
export const doorIdOf = (room: string, { to }: Pick<Door, "to">) =>
  idBetween(room, to.room)

/** The gap a tile deep in the wall that a door is in, behind it. */
const gapBehind = (
  { x, y, width, height, facing = "south" }: Door,
  { unitsPerTile: tile }: Config,
): Rect =>
  ({
    south: { x, y: y - tile, width, height: tile },
    north: { x, y: y + height, width, height: tile },
    east: { x: x - tile, y, width: tile, height },
    west: { x: x + width, y, width: tile, height },
  })[facing]

const isSameRect = (one: Rect, other: Rect) =>
  one.x === other.x &&
  one.y === other.y &&
  one.width === other.width &&
  one.height === other.height

/** Each door with its id, and its doorway if it meets the door it leads to. */
const withDoorways = (
  rooms: Record<string, RoomMap>,
  config: Config,
): Record<string, RoomMap> =>
  mapValues(rooms, (room, name) => ({
    ...room,
    doors: room.doors.map((door) => {
      const gap = gapBehind(door, config)
      const partner = rooms[door.to.room]?.doors.find(
        ({ to }) => to.room === name,
      )
      const meets = partner && isSameRect(gap, gapBehind(partner, config))
      return {
        ...door,
        id: doorIdOf(name, door),
        ...(meets && { doorway: gap }),
      }
    }),
  }))

/** How wide the banister of a staircase is, in tiles */
const BANISTER = 0.1

/** The rail along the open side of steps down in a room, and of their landing. */
const railOf = (
  { landing, steps }: Descent,
  { unitsPerTile: tile }: Config,
): Furniture => {
  const thin = Math.round(BANISTER * tile)
  const end = steps.x + steps.width
  return {
    ...box(landing.x, steps.y + steps.height - thin, end - landing.x, thin),
    kind: "stairs",
  }
}

/** What is in the way at stairs: their banisters, and all of the half that is walked elsewhere. */
const besideStairs = (
  { steps, leads }: Stairs,
  { unitsPerTile: tile }: Config,
): Furniture[] => {
  const { x, y, width, height } = steps
  const thin = Math.round(BANISTER * tile)
  // Clear of who takes their last step before the middle
  const far = Math.floor(width / 2) - tile
  return [
    box(x, y, width, thin),
    box(x, y + height - thin, width, thin),
    box(leads === "up" ? x : x + width - far, y, far, height),
  ].map((area) => ({ ...area, kind: "stairs" }))
}

/** The rooms with the stairs between them, each in both of its rooms. */
const withStairs = (
  rooms: Record<string, RoomMap>,
  plans: readonly StairsPlan[],
  config: Config,
): Record<string, RoomMap> =>
  plans.reduce((now, { lower, upper, rise }) => {
    const below = moveBy(now[lower.room])(rectToUnits(lower.steps, config))
    const above = {
      ...below,
      ...moveBy(now[upper.room])(pointToUnits(upper.at, config)),
    }
    const add = (
      room: string,
      steps: Rect,
      other: Rect,
      to: Pick<Stairs, "to" | "leads">,
    ) => {
      const stairs: Stairs = {
        ...{ ...to, id: idBetween(room, to.to), steps },
        apart: { x: other.x - steps.x, y: other.y - steps.y },
        rise: toUnits(rise, config),
      }
      const { furniture, stairs: others = [] } = now[room]
      return {
        ...now[room],
        furniture: [...furniture, ...besideStairs(stairs, config)],
        stairs: [...others, stairs],
      }
    }
    return {
      ...now,
      [lower.room]: add(lower.room, below, above, {
        ...{ to: upper.room, leads: "up" },
      }),
      [upper.room]: add(upper.room, above, below, {
        ...{ to: lower.room, leads: "down" },
      }),
    }
  }, rooms)

const buildRoom = (plan: RoomPlan, config: Config): RoomMap => {
  const corner = pointToUnits(plan.at, config)
  const move = moveBy(corner)
  const rect = <T extends Rect>(thing: T): T =>
    move({ ...thing, ...rectToUnits(thing, config) })
  const point = <T extends Point>(thing: T): T =>
    move({ ...thing, ...pointToUnits(thing, config) })
  const bin = plan.bin && rect(plan.bin)
  const dumpster = plan.dumpster && rect(plan.dumpster)
  const can = plan.can && rect(plan.can)
  const rail = plan.rail && rect(plan.rail)
  const descent = plan.descent && {
    landing: rect(plan.descent.landing),
    steps: rect(plan.descent.steps),
    rise: toUnits(plan.descent.rise, config),
  }
  const lying = (thing: Litter): Litter => ({
    ...rect(thing),
    ...(thing.landsAt && { landsAt: thing.landsAt.map(point) }),
  })
  return {
    ...corner,
    width: toUnits(plan.width, config),
    height: toUnits(plan.height, config),
    walls: plan.walls.map(rect),
    furniture: [
      ...plan.furniture.map(rect),
      ...(bin
        ? [
            {
              ...box(bin.x, bin.y, bin.width, bin.height),
              kind: "bin" as const,
            },
          ]
        : []),
      ...(dumpster ? [{ ...dumpster, kind: "dumpster" as const }] : []),
      ...(can ? [{ ...can, kind: "can" as const }] : []),
      ...(rail ? [{ ...rail, kind: "rail" as const }] : []),
      ...(descent ? [railOf(descent, config)] : []),
    ],
    ...(plan.junk && { junk: plan.junk.map(rect) }),
    floors: plan.floors.map(rect),
    windows: plan.windows.map((window) => ({
      ...point(window),
      width: toUnits(window.width, config),
    })),
    lamps: plan.lamps.map(point),
    scenery: buildScenery(plan.scenery ?? NO_SCENERY, move, config),
    markers: mapValues(plan.markers, (marker) => point(marker)),
    doors: plan.doors.map((door) => ({ ...rect(door), id: "" })),
    ...(plan.frontDoor && { frontDoor: rect(plan.frontDoor) }),
    ...(plan.stuckDoor && { stuckDoor: rect(plan.stuckDoor) }),
    ...(descent && { descent }),
    fixtures: plan.fixtures.map((fixture) =>
      move(buildFixture(fixture, config)),
    ),
    litter: (plan.litter ?? []).map(lying),
    ...(plan.strewn && { strewn: plan.strewn }),
    ...(bin && { bin }),
    ...(dumpster && { dumpster }),
    ...(can && { can }),
    ...(rail && { rail }),
  }
}

const isInside = (rect: Rect, room: RoomMap) =>
  rect.x >= room.x &&
  rect.y >= room.y &&
  rect.x + rect.width <= room.x + room.width &&
  rect.y + rect.height <= room.y + room.height

/** What is wrong with the rooms that the types can't rule out. */
const findProblems = (
  rooms: Record<string, RoomMap>,
  {
    playerStarts,
    desk,
    wayOut,
    smokingSpot,
    goods = [],
    counter,
    luggage,
    phone,
    fuseBox,
    vacancy,
    kitchen,
    bar,
    passage,
    cellar,
    guestRooms,
  }: InnPlan,
  config: Config,
): string[] => {
  const problems: string[] = []
  const checkSize = (name: string, size: { width: number; height: number }) => {
    const isRight = size.width > 0 && size.height > 0
    if (!isRight) problems.push(`${name}: its size must be above zero`)
    return isRight
  }
  const checkRoomExists = (name: string, room: string) => {
    const exists = Object.hasOwn(rooms, room)
    if (!exists) problems.push(`${name}: there is no room "${room}"`)
    return exists
  }
  const checkMarker = (name: string, { room, marker }: MarkerRef) => {
    if (!checkRoomExists(name, room)) return
    if (!Object.hasOwn(rooms[room].markers, marker)) {
      problems.push(`${name}: room "${room}" has no marker "${marker}"`)
    }
  }

  const roomOf = new Map<string, string>()
  const checkId = (name: string, id: string, key: string) => {
    const usedIn = roomOf.get(id)
    if (usedIn !== undefined) {
      problems.push(`${name}: its id is already used in room "${usedIn}"`)
    }
    roomOf.set(id, key)
  }
  const placed: [string, RoomMap][] = []
  for (const [key, room] of Object.entries(rooms)) {
    const roomName = `Room "${key}"`
    const roomHasSize = checkSize(roomName, room)
    if (roomHasSize) {
      // Two rooms may share a wall, but nobody may stand in both.
      for (const [other, before] of placed) {
        const isOn = (rect: Rect, list: readonly Rect[]) =>
          list.some((each) => isOverlapping(rect, each))
        room.walls.forEach((wall, index) => {
          if (isOn(wall, before.floors)) {
            problems.push(
              `${roomName}, wall ${index + 1}: it is on the floor of room "${other}"`,
            )
          }
        })
        room.floors.forEach((floor, index) => {
          const name = `${roomName}, floor ${index + 1}`
          if (isOn(floor, before.walls)) {
            problems.push(`${name}: it is on a wall of room "${other}"`)
          }
          if (isOn(floor, before.floors)) {
            problems.push(`${name}: it is on the floor of room "${other}"`)
          }
        })
      }
      placed.push([key, room])
    }
    const checkInside = (name: string, rect: Rect) => {
      // In a room with no size, everything would be outside.
      const inside = !roomHasSize || isInside(rect, room)
      if (!inside) problems.push(`${name}: it is outside the room`)
      return inside
    }
    room.walls.forEach((wall, index) =>
      checkSize(`${roomName}, wall ${index + 1}`, wall),
    )
    // Its bins are checked as such, below.
    room.furniture.forEach((piece, index) => {
      if (!["bin", "dumpster", "can", "rail"].includes(piece.kind)) {
        checkSize(`${roomName}, furniture ${index + 1}`, piece)
      }
    })
    room.junk?.forEach((piece) => {
      const name = `${roomName}, junk "${piece.id}"`
      checkSize(name, piece)
      checkInside(name, piece)
      checkId(name, piece.id, key)
    })
    room.floors.forEach((floor, index) =>
      checkSize(`${roomName}, floor ${index + 1}`, floor),
    )
    for (const [marker, point] of Object.entries(room.markers)) {
      const name = `${roomName}, marker "${marker}"`
      if (
        checkInside(name, { ...point, width: 0, height: 0 }) &&
        isStuck(point, room, config)
      ) {
        problems.push(`${name}: a player there would be stuck`)
      }
    }
    room.doors.forEach((door, index) => {
      const name = `${roomName}, door ${index + 1}`
      checkSize(name, door)
      checkInside(name, door)
      checkMarker(name, door.to)
    })
    for (const fixture of room.fixtures) {
      const name = `${roomName}, fixture "${fixture.id}"`
      checkSize(name, fixture)
      checkInside(name, fixture)
      if (!(fixture.workSteps > 0)) {
        problems.push(`${name}: its work must take at least one step`)
      }
      checkId(name, fixture.id, key)
    }
    if (room.bin) {
      const name = `${roomName}, bin`
      const { startsWith } = room.bin
      if (checkSize(name, room.bin)) checkInside(name, room.bin)
      if (!Number.isInteger(startsWith) || startsWith < 0) {
        problems.push(`${name}: it must start with a whole number in it`)
      } else if (startsWith > config.binHolds) {
        problems.push(
          `${name}: it can't start with more than ${config.binHolds} in it`,
        )
      }
    }
    if (room.dumpster) {
      const name = `${roomName}, big bin`
      if (checkSize(name, room.dumpster)) checkInside(name, room.dumpster)
    }
    if (room.can) {
      const name = `${roomName}, can for bags`
      if (checkSize(name, room.can)) checkInside(name, room.can)
    }
    if (room.rail) {
      const name = `${roomName}, towel rail`
      if (checkSize(name, room.rail)) checkInside(name, room.rail)
    }
    for (const thing of room.litter) {
      const name = `${roomName}, litter "${thing.id}"`
      checkSize(name, thing)
      checkInside(name, thing)
      thing.landsAt?.forEach((at, index) =>
        checkInside(`${name}, place ${index + 1}`, { ...thing, ...at }),
      )
      checkId(name, thing.id, key)
    }
  }

  if (playerStarts.length === 0) {
    problems.push("There is no place for players to start")
  }
  playerStarts.forEach((start, index) =>
    checkMarker(`Player start ${index + 1}`, start),
  )
  checkMarker("Desk", desk)
  if (wayOut) checkMarker("Way out", wayOut)
  if (smokingSpot) checkMarker("Smoking spot", smokingSpot)
  goods.forEach((good, index) => checkMarker(`Good thing ${index + 1}`, good))
  if (counter) {
    checkRoomExists("Counter", counter.room)
    checkSize("Counter, behind it", counter.behind)
    checkSize("Counter, in front of it", counter.front)
  }
  if (luggage) {
    checkRoomExists("Luggage", luggage.room)
    checkSize("Luggage", luggage.area)
  }
  if (phone) {
    checkRoomExists("Phone", phone.room)
    checkSize("Phone", phone)
  }
  if (fuseBox) {
    checkRoomExists("Fuse box", fuseBox.room)
    checkSize("Fuse box", fuseBox)
  }
  if (vacancy) {
    checkRoomExists("Sign", vacancy.sign.room)
    checkSize("Sign", vacancy.sign)
    checkRoomExists("Switch of the sign", vacancy.switch.room)
    checkSize("Switch of the sign", vacancy.switch)
  }
  if (kitchen !== undefined) checkRoomExists("Kitchen", kitchen)
  if (bar !== undefined) checkRoomExists("Bar", bar)
  if (passage !== undefined) checkRoomExists("Passage", passage)
  if (cellar !== undefined) checkRoomExists("Cellar", cellar)

  for (const [name, room] of Object.entries(guestRooms)) {
    const roomName = `Guest room "${name}"`
    const { interiorEntrance, guestDestination, atDesk, keySlot } = room
    checkMarker(`${roomName}, hallway entrance`, room.hallwayEntrance)
    checkMarker(`${roomName}, interior entrance`, {
      room: name,
      marker: interiorEntrance,
    })
    checkMarker(`${roomName}, guest destination`, {
      room: name,
      marker: guestDestination,
    })
    if (atDesk !== undefined)
      checkMarker(`${roomName}, at the desk`, { room: name, marker: atDesk })
    checkRoomExists(`${roomName}, key slot`, keySlot.room)
    checkSize(`${roomName}, key slot`, rectToUnits(keySlot, config))
    room.sleepers?.forEach(({ cameOn, checksOut }, index) => {
      if (!Number.isInteger(cameOn) || cameOn >= 0) {
        problems.push(
          `${roomName}, sleeper ${index + 1}: the day they came must be a whole number below zero`,
        )
      }
      if (!Number.isInteger(checksOut) || checksOut < 0) {
        problems.push(
          `${roomName}, sleeper ${index + 1}: their day to check out must be a whole number, and not below zero`,
        )
      }
    })
    if (room.mouse && !Object.hasOwn(guestRooms, room.mouse.before)) {
      problems.push(
        `${roomName}, mouse: there is no guest room "${room.mouse.before}"`,
      )
    }
    const bathroom = `${roomName}, bathroom`
    if (
      room.bathroom !== undefined &&
      checkRoomExists(bathroom, room.bathroom)
    ) {
      if (!rooms[room.bathroom].rail) {
        problems.push(`${bathroom}: room "${room.bathroom}" has no towel rail`)
      }
    }
  }
  return problems
}

/**
 * Throws an error listing everything wrong with the plan, a line each. An inn that has
 * grown is given with what it was before: that is as worn as it was, and the rest is new.
 */
export const buildWorld = (
  plan: InnPlan,
  config: Config = CONFIG,
  before?: World,
): World => {
  const apart = withDoorways(
    mapValues(plan.rooms, (room) => buildRoom(room, config)),
    config,
  )
  const rooms = withStairs(apart, plan.stairs ?? [], config)
  const problems = findProblems(rooms, plan, config)
  if (problems.length > 0) throw new Error(problems.join("\n"))
  const hooksIn = (name: string) => [
    ...Object.values(plan.guestRooms)
      .filter(({ keySlot }) => keySlot.room === name && !keySlot.facing)
      .map(({ keySlot }) => moveBy(rooms[name])(rectToUnits(keySlot, config))),
    ...[plan.phone, plan.fuseBox].flatMap((thing) =>
      thing?.room === name
        ? [moveBy(rooms[name])(rectToUnits(thing, config))]
        : [],
    ),
  ]
  const worn = mapValues(rooms, (room, name): RoomMap => {
    const { ranDownAs } = plan.rooms[name]
    const once = ranDownAs ? buildRoom(ranDownAs, config) : room
    const { webs = [], boards = [] } = before
      ? (before.rooms[name] ?? {})
      : {
          webs: websIn(name, once, hooksIn(name), config),
          boards: boardsIn(name, once, hooksIn(name), config),
        }
    return {
      ...room,
      furniture: room.furniture.filter(({ kind }) => kind !== "cart"),
      ...(webs.length > 0 && { webs }),
      ...(boards.length > 0 && { boards }),
    }
  })
  const { counter, phone, fuseBox, smokingSpot, luggage, kitchen } = plan
  const { vacancy, cellar, passage, bar } = plan
  const moveTo = (room: string) => moveBy(rooms[room])
  const inRoom = (room: string, rect: Rect) =>
    moveTo(room)(rectToUnits(rect, config))
  const lobby = rooms[plan.desk.room]
  const coffee = coffeeIn(lobby, config)
  const cart = lobby.furniture.find(({ kind }) => kind === "cart")
  const seats = seatsIn(lobby, config)
  const atDesk = counter && [counter.front, counter.behind]
  const areas = (atDesk ?? []).map((area) => inRoom(plan.desk.room, area))
  // From each door in the back wall straight to the row at the desk
  const waysDown = lobby.doors.flatMap((door) =>
    door.facing === undefined && areas[0]
      ? [{ ...door, height: Math.max(0, areas[0].y - door.y) }]
      : [],
  )
  const spots = spotsIn(
    lobby,
    [...areas, ...waysDown],
    [
      ...seats.map(({ beside }) => beside),
      ...(coffee ? [coffee.beside] : []),
      placeOf(rooms, plan.desk),
    ],
    config,
  )
  return {
    rooms: worn,
    ...(plan.wings && {
      wings: mapValues(plan.wings, (wing) => ({
        ...wing,
        ...(wing.site && {
          site: { ...wing.site, ...inRoom(wing.site.room, wing.site) },
        }),
      })),
    }),
    playerStarts: plan.playerStarts.map((start) => placeOf(rooms, start)),
    desk: placeOf(rooms, plan.desk),
    ...(plan.wayOut && { wayOut: placeOf(rooms, plan.wayOut) }),
    ...(smokingSpot && { smokingSpot: placeOf(rooms, smokingSpot) }),
    ...(cart && { cart: box(cart.x, cart.y, cart.width, cart.height) }),
    ...(luggage && {
      luggage: {
        area: inRoom(luggage.room, luggage.area),
        beside: moveTo(luggage.room)({
          x: toUnits(luggage.beside.x, config),
          y: toUnits(luggage.beside.y, config),
        }),
      },
    }),
    ...(plan.goods && {
      goods: plan.goods.map((good) => placeOf(rooms, good)),
    }),
    ...(counter && {
      counter: {
        room: counter.room,
        behind: inRoom(counter.room, counter.behind),
        front: inRoom(counter.room, counter.front),
      },
    }),
    ...(phone && { phone: inRoom(phone.room, phone) }),
    ...(fuseBox && { fuseBox: inRoom(fuseBox.room, fuseBox) }),
    ...(vacancy && {
      vacancy: {
        sign: inRoom(vacancy.sign.room, vacancy.sign),
        switch: inRoom(vacancy.switch.room, vacancy.switch),
      },
    }),
    ...(kitchen !== undefined && { kitchen }),
    ...(bar !== undefined && { bar }),
    ...(passage !== undefined && { passage }),
    ...(cellar !== undefined && { cellar }),
    ...{ seats, spots },
    ...(bar !== undefined && { barSeats: seatsIn(rooms[bar], config) }),
    ...(coffee && { coffee }),
    guestRooms: mapValues(plan.guestRooms, (room, name) => ({
      hallwayEntrance: placeOf(rooms, room.hallwayEntrance),
      interiorEntrance: placeOf(rooms, {
        room: name,
        marker: room.interiorEntrance,
      }),
      guestDestination: placeOf(rooms, {
        room: name,
        marker: room.guestDestination,
      }),
      ...(room.atDesk !== undefined && {
        atDesk: placeOf(rooms, { room: name, marker: room.atDesk }),
      }),
      keySlot: { ...room.keySlot, ...inRoom(room.keySlot.room, room.keySlot) },
      ...(room.bathroom !== undefined && { bathroom: room.bathroom }),
      ...(room.sleepers && { sleepers: room.sleepers }),
      ...(room.mouse && { mouse: room.mouse }),
      ...(room.reservedOn !== undefined && { reservedOn: room.reservedOn }),
      ...(room.closesOn !== undefined && { closesOn: room.closesOn }),
    })),
  }
}
