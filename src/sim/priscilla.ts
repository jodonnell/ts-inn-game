import { ringIn } from "./ring"
import { isBothered, isKeptByMouse } from "./mice"
import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import type { LineId } from "./dialogue"
import { BOX } from "./boxOnDesk"
import { givenAway, KEEPSAKES, keepsakeIdOf } from "./keepsakes"
import { heldOf } from "./loose"
import { shared, withChanged, withChanges } from "./shared"
import { withoutSaid } from "./speech"
import { isInTalk } from "./standing"
import type { GameState, Guest, Loose, Priscilla } from "./state"
import { isStayingOn } from "./stays"
import { isStuckIn } from "./walking"
import { distance, middleOf, roomAt, type Place, type World } from "./world"

/*
 * Priscilla Oake, 81, has come here to die, as she does every year, and is in excellent
 * health. On some days she is the first who comes in (see arrivals.ts), or if nobody does,
 * another guest takes after her: in the evening she walks out of her room and lays
 * her belongings in a row in the hallway, for anybody to have. A few other guests come out
 * one after another and carry one home each. Players can put things out of their sight.
 *
 * In the morning she stands by her door, as surprised as anybody, and wants all of it back
 * by ten. Players hand it over to her. Either way it is over then.
 *
 * Whoever is about this has the plan to potter: they walk to a place (`pottersTo`), see to
 * it there, and go home. If anything comes between, they are simply done with it.
 */

/** What they say who take one, by turns. */
export const TAKES_ONE = [
  ...(["ifSheInsists", "saidToTakeOne", "wouldHaveWantedIt"] as const),
] as const satisfies readonly LineId[]

/** What is said about it. */
export const OF_KEEPSAKES = [
  ...(["givesAllAway", "helpYourselves"] as const),
  ...(["wantsItBack", "missesHerThings", "hasOneBack"] as const),
  ...(["hasAllBack", "leavesTheRest"] as const),
  ...TAKES_ONE,
] as const satisfies readonly LineId[]

type Settled = Guest & Readonly<{ room: string }>

const hasRoom = (guest: Guest): guest is Settled => guest.room !== null

/** Whether a guest is up in their room with nothing else to see to. */
const isIdle = (
  { players, mice, phone, ring }: GameState,
  guest: Guest,
): guest is Settled =>
  guest.plan === "stay" &&
  hasRoom(guest) &&
  (guest.doing === "reading" || guest.doing === "working") &&
  !guest.abed &&
  !guest.wants &&
  !guest.hungover &&
  !guest.shift &&
  guest.seat === undefined &&
  ringIn({ ring })?.by !== guest.id &&
  !isKeptByMouse(mice, guest) &&
  phone.rings?.by !== guest.id &&
  !isInTalk(players, guest.id)

/** In front of the door of a room, in the hallway. */
export const outsideOf = ({ guestRooms }: World, room: string): Place =>
  guestRooms[room].hallwayEntrance

/**
 * Where she lays each of her belongings: in a row along the middle of the hallway from her
 * door on, to the side with more room.
 */
export const spotsBy = (
  world: World,
  { doors }: Pick<GameState, "doors">,
  room: string,
  config: Config,
): readonly Place[] => {
  const door = outsideOf(world, room)
  const hallway = roomAt(world, door)
  const { y } = middleOf(world.rooms[hallway].floors[0])
  const isFree = (spot: Place) =>
    roomAt(world, spot) === hallway && !isStuckIn(world, doors, spot, config)
  const [left, right] = [-1, 1].map((way) => {
    const all = KEEPSAKES.map((_, i) => ({
      ...{ x: door.x + way * i * config.keepsakes.apart, y },
    }))
    const end = all.findIndex((spot) => !isFree(spot))
    return end < 0 ? all : all.slice(0, end)
  })
  return left.length > right.length ? left : right
}

const isAt = ({ place }: Guest, to: Place) =>
  place.x === to.x && place.y === to.y

/** Lying with its middle at a place, as near as whole units go. */
const lyingAt = ({ x, y }: Place, { keepsakes: { size } }: Config): Loose => ({
  kind: "floor",
  x: x - Math.floor(size.width / 2),
  y: y - Math.floor(size.height / 2),
})

/** Somebody who has seen to it, and goes home. */
const goingHome = ({ pottersTo: _, ...guest }: Guest): Guest => {
  void _
  return { ...guest, plan: "goUp", doing: "toBed" }
}

const withoutErrand = ({ pottersTo: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

/** Somebody who has something to see to, a step on with leaving their room for it. */
const setOff = (state: GameState, guest: Guest): Guest => {
  if (!guest.pottersTo || guest.plan === "potter") return guest
  const isStill =
    guest.plan === "stay" &&
    !guest.abed &&
    !guest.wants &&
    !isBothered(guest.doing) &&
    !isInTalk(state.players, guest.id)
  return isStill ? headOut(guest, "potter") : withoutErrand(guest)
}

/** Who she is: rather one who stays for longer, as she wants to be there in the morning. */
const whoIsShe = (
  world: World,
  state: GameState,
  today: number,
  config: Config,
) => {
  const idle = state.guests
    .filter((guest) => isIdle(state, guest))
    .filter(({ room }) => {
      const { closesOn = Infinity } = world.guestRooms[room]
      return Object.hasOwn(state.stormHit, room) || closesOn > today + 2
    })
  const isHer = ({ look, room }: Guest) =>
    room !== null && look === config.keepsakes.look
  // Nobody else is while she is there, but if she has found no room.
  if (state.guests.some(isHer)) return idle.find(isHer)
  return idle.find(({ checksOut }) => checksOut > today + 1) ?? idle[0]
}

/** The state once she has begun, or the same if nobody can be her. */
const begin = (world: World, state: GameState, config: Config): GameState => {
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  const her = whoIsShe(world, state, today, config)
  if (!her) return state
  const [first] = spotsBy(world, state, her.room, config)
  if (!first) return state
  return {
    ...state,
    priscilla: { guest: her.id, since: Math.floor(now), lays: 0, took: [] },
    guests: withChanged(state.guests, her.id, (guest) => ({
      ...guest,
      // She has them back first.
      checksOut: Math.max(guest.checksOut, today + 2),
      // However late she went to bed
      alarm: (today + 1) * MINUTES_PER_DAY + config.keepsakes.wantsFrom,
      pottersTo: first,
    })),
  }
}

/** The state in which she begins, or is to as soon as somebody can be her. */
export const startPriscilla = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.priscilla) return state
  const begun = begin(world, state, config)
  if (begun !== state) return begun
  const priscillaWaits =
    Math.floor(timeOf(state, config)) + config.keepsakes.waits
  return { ...state, priscillaWaits }
}

/** The state in which one who was to begin may have, or waits for that no more. */
const wait = (world: World, state: GameState, config: Config): GameState => {
  if (state.priscillaWaits === undefined) return state
  const { priscillaWaits, ...others } = state
  if (timeOf(state, config) >= priscillaWaits) return others
  const begun = begin(world, others, config)
  return begun === others ? state : begun
}

const doneLaying = ({ lays: _, ...priscilla }: Priscilla): Priscilla => {
  void _
  return priscilla
}

/** The state after a step in which she lays out her belongings. */
const layOut = (world: World, state: GameState, config: Config): GameState => {
  const { priscilla, step } = state
  if (priscilla?.lays === undefined) return state
  const { lays, guest: id } = priscilla
  const her = state.guests.find((guest) => guest.id === id)
  const { room, pottersTo } = her ?? {}
  if (!her || !room || !pottersTo)
    return { ...state, priscilla: doneLaying(priscilla) }
  if (her.plan !== "potter" || her.through || !isAt(her, pottersTo))
    return state
  const next = spotsBy(world, state, room, config)[lays + 1]
  const kind = KEEPSAKES[lays]
  const line =
    lays === 0 ? "givesAllAway" : next ? undefined : ("helpYourselves" as const)
  const speaks: Guest = line ? { ...her, says: { line, since: step } } : her
  return {
    ...state,
    priscilla: next ? { ...priscilla, lays: lays + 1 } : doneLaying(priscilla),
    keepsakes: {
      ...state.keepsakes,
      [keepsakeIdOf(kind)]: lyingAt(her.place, config),
    },
    guests: withChanged(state.guests, id, () =>
      next ? { ...speaks, pottersTo: next } : goingHome(speaks),
    ),
  }
}

/** What lies in the hallway outside a room, with where one has to stand to pick it up. */
const lyingOutside = (
  world: World,
  { keepsakes }: GameState,
  room: string,
  { keepsakes: { size } }: Config,
): readonly Readonly<{ id: string; at: Place }>[] => {
  const hallway = roomAt(world, outsideOf(world, room))
  return Object.entries(givenAway(keepsakes)).flatMap(([id, thing]) => {
    if (thing.kind !== "floor") return []
    const at = {
      x: thing.x + Math.floor(size.width / 2),
      y: thing.y + Math.floor(size.height / 2),
    }
    return roomAt(world, at) === hallway ? [{ id, at }] : []
  })
}

/** The state with another guest on their way to help themselves, if it is time for one. */
const sendTaker = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { priscilla, guests } = state
  if (!priscilla || priscilla.lays !== undefined) return state
  const { takers, takenAfter, takenEvery, takenUntil } = config.keepsakes
  const { took, since } = priscilla
  const passed = timeOf(state, config) - since
  if (
    took.length >= takers ||
    passed < takenAfter + took.length * takenEvery ||
    passed >= takenUntil ||
    guests.some(({ pottersTo }) => pottersTo)
  )
    return state
  for (const guest of guests) {
    if (guest.id === priscilla.guest || took.includes(guest.id)) continue
    if (!isIdle(state, guest)) continue
    const door = outsideOf(world, guest.room)
    const [nearest] = lyingOutside(world, state, guest.room, config).toSorted(
      (one, other) => distance(one.at, door) - distance(other.at, door),
    )
    if (!nearest) continue
    return {
      ...state,
      priscilla: { ...priscilla, took: [...took, guest.id] },
      guests: withChanged(guests, guest.id, (each) => ({
        ...each,
        pottersTo: nearest.at,
      })),
    }
  }
  return state
}

/** The state after a step in which others see to what they came for, or put it down. */
const takeHome = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { priscilla, step } = state
  if (!priscilla) return state
  return state.guests.reduce((now, guest) => {
    const { id, plan, pottersTo } = guest
    const [held] = heldOf(now.keepsakes, id) ?? []
    if (held !== undefined) {
      const isOnTheirWay = plan === "goUp" || guest.through !== undefined
      return isOnTheirWay
        ? now
        : {
            ...now,
            keepsakes: {
              ...now.keepsakes,
              [held]: lyingAt(guest.place, config),
            },
          }
    }
    const isThere =
      id !== priscilla.guest &&
      plan === "potter" &&
      pottersTo !== undefined &&
      !guest.through &&
      isAt(guest, pottersTo) &&
      guest.room !== null
    if (!isThere) return now
    const found = lyingOutside(world, now, guest.room!, config).find(({ at }) =>
      isAt(guest, at),
    )
    const home = goingHome(guest)
    // Somebody was quicker.
    if (!found)
      return { ...now, guests: withChanged(now.guests, id, () => home) }
    const line = TAKES_ONE[priscilla.took.indexOf(id) % TAKES_ONE.length]
    return {
      ...now,
      keepsakes: { ...now.keepsakes, [found.id]: { kind: "carried", by: id } },
      guests: withChanged(now.guests, id, () => ({
        ...home,
        says: { line, since: step },
      })),
    }
  }, state)
}

/** The state without any of it, given what has come of it for her, if she is there. */
const isOver = (
  { priscilla, ...state }: GameState,
  end: Guest["keepsakes"],
  config: Config,
): GameState => {
  const { keepsakes } = state
  const line = end === "back" ? "hasAllBack" : "leavesTheRest"
  const { checksOut } =
    state.guests.find(({ id }) => id === priscilla?.guest) ?? {}
  const wakes = config.wakeToCheckOut.from
  return {
    ...state,
    keepsakes: Object.hasOwn(keepsakes, BOX) ? { [BOX]: keepsakes[BOX] } : {},
    guests: state.guests.map((guest) => {
      const her = guest.pottersTo ? leaveIt(guest) : guest
      return end === undefined || guest.id !== priscilla?.guest
        ? her
        : {
            ...{ ...her, keepsakes: end, says: { line, since: state.step } },
            // Hers has rung.
            alarm: checksOut! * MINUTES_PER_DAY + wakes,
          }
    }),
  }
}

/** Somebody for whom there is nothing more to see to. */
const leaveIt = (guest: Guest): Guest =>
  guest.plan === "potter" ? goingHome(guest) : withoutErrand(guest)

/** The state after a step of the morning, in which she waits to have it all back. */
const askBack = (world: World, state: GameState, config: Config): GameState => {
  const { priscilla, keepsakes, step } = state
  if (!priscilla) return state
  const { guest: id, since, lays, wants, asked } = priscilla
  const her = state.guests.find((guest) => guest.id === id)
  const isGone = !her || !isStayingOn(her) || her.room === null
  const isAllBack =
    lays === undefined && Object.keys(givenAway(keepsakes)).length === 0
  if (isGone || (isAllBack && !wants)) return isOver(state, undefined, config)
  const { wantsFrom, wantsUntil, nagsEvery } = config.keepsakes
  const minute =
    timeOf(state, config) - (dayOf(since, config) + 1) * MINUTES_PER_DAY
  if (!wants)
    return minute < wantsFrom
      ? state
      : { ...state, priscilla: { ...priscilla, wants: true } }
  if (isAllBack) return isOver(state, "back", config)
  if (minute >= wantsUntil) return isOver(state, "lost", config)
  const withHer = (changed: Guest, about = priscilla): GameState => ({
    ...{ ...state, priscilla: about },
    guests: withChanged(state.guests, id, () => changed),
  })
  const door = outsideOf(world, her.room!)
  if (!her.pottersTo)
    return her.plan === "stay" &&
      !her.abed &&
      !her.wants &&
      !isBothered(her.doing)
      ? withHer({ ...her, pottersTo: door })
      : state
  if (her.plan !== "potter" || !isAt(her, door)) return state
  if (!asked)
    return withHer(
      { ...her, says: { line: "wantsItBack", since: step } },
      { ...priscilla, asked: true },
    )
  return her.says || step % nagsEvery !== 0
    ? state
    : withHer({ ...her, says: { line: "missesHerThings", since: step } })
}

/** The state at the end of a step, with what she and others have done about it. */
export const stepPriscilla = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const silent = withChanges(state, {
    guests: shared(
      state.guests,
      state.guests.map((guest) =>
        withoutSaid(guest, OF_KEEPSAKES, state.step, config),
      ),
    ),
  })
  const begun = wait(world, silent, config)
  if (!begun.priscilla) return begun
  const guests = begun.guests.map((guest) => setOff(begun, guest))
  const off = withChanges(begun, { guests: shared(state.guests, guests) })
  const laid = layOut(world, off, config)
  const taken = takeHome(world, sendTaker(world, laid, config), config)
  return askBack(world, taken, config)
}
