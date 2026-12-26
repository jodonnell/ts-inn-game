import { ringingClocks } from "@/src/sim/alarmClocks"
import type { Config } from "@/src/sim/config"
import { bucketsIn, bucketUnder } from "@/src/sim/buckets"
import { BOX } from "@/src/sim/boxOnDesk"
import { heldOf } from "@/src/sim/loose"
import { eggArea, deskOf } from "@/src/sim/eggs"
import type { TapTarget } from "@/src/sim/interaction"
import { givenAway } from "@/src/sim/keepsakes"
import { drippingIn } from "@/src/sim/leaks"
import { numberIdOf } from "@/src/sim/numbers"
import { keyOfMark, OLD_KEYS } from "@/src/sim/oldKeys"
import { childAt } from "@/src/sim/mothersBox"
import { waiterAt } from "@/src/sim/otherLobby"
import { basinWithRing } from "@/src/sim/ring"
import { ownerDoes, ownerAt, roomOfShoe } from "@/src/sim/shoe"
import { bodyOf } from "@/src/sim/standing"
import type { GameState, Player } from "@/src/sim/state"
import { hidingPlacesFor, missingIn } from "@/src/sim/vanished"
import { ringOf, theTwo, waitingForSeat } from "@/src/sim/weddingParty"
import {
  findRoom,
  isInStreet,
  middleOf,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import type { Spot } from "./ways"

/*
 * What the players of the count do for the events of later days, but for those that only
 * have something to hold E for, which any job is. Each is a kind of press, and where there
 * is something for it now. Nothing is done for what isn't here: see LEFT_ALONE.
 */

/** What an event asks of players, by the taps that see to it. */
export type Help = Readonly<{
  taps: readonly TapTarget["kind"][]
  /** Where that can be done now. There is nothing to do if it is empty. */
  spots: (
    world: World,
    state: GameState,
    me: Player,
    config: Config,
  ) => readonly Spot[]
  /** It can't wait. */
  isUrgent?: true
  /** It takes empty hands. */
  isOpenHanded?: true
  /** Who runs up to it spoils it. */
  isQuiet?: true
  /** They have it in hand, or are in the middle of it, and needn't notice it first. */
  isOwn?: true
  /** They only go there, and press nothing. */
  waits?: true
}>

/** The events for which these players do nothing that they wouldn't on any day. */
export const LEFT_ALONE = [
  ...["bees", "skunk", "hen: she is only robbed of her eggs", "trevor"],
  ...["wont-leave", "not-speaking", "thief", "inspector", "valuer"],
  ...["seance: the teeth", "bat: only its lamp is put out"],
] as const

const spotIn = (world: World, at: Rect): Spot[] => {
  const room = findRoom(world, middleOf(at))
  return room === undefined ? [] : [{ room, at }]
}
/** Somebody to stand beside, or what lies here. */
const by = (world: World, place: Place | null | undefined, config: Config) =>
  place ? spotIn(world, bodyOf({ place }, config)) : []

const doorsTo = (world: World, isOne: (id: string, to: string) => boolean) =>
  Object.entries(world.rooms).flatMap(([room, { doors }]): Spot[] =>
    doors
      .filter(({ id, to }) => isOne(id, to.room))
      .map((at) => ({ room, at })),
  )

/** Everything of a kind that is loose, and lies where somebody gets at it. */
const lying = (
  world: World,
  all: Readonly<Record<string, unknown>>,
  ids: readonly string[],
  size: Readonly<{ width: number; height: number }>,
): Spot[] =>
  ids.flatMap((id) => {
    const at = all[id] as Place & Readonly<{ kind: string }>
    return at?.kind === "floor"
      ? spotIn(world, { ...size, x: at.x, y: at.y })
      : []
  })

/** Those that matter most first. */
export const HELPS: readonly Help[] = [
  {
    // Up for a moment only
    taps: ["catchRing"],
    isOwn: true,
    isUrgent: true,
    spots: (world, state) => {
      const at = basinWithRing(world, state)
      const isUp =
        typeof state.ring === "object" && state.ring?.up !== undefined
      return at && isUp ? [{ room: at.bathroom, at: at.basin }] : []
    },
  },
  {
    taps: ["silence"],
    isUrgent: true,
    spots: (world, state, _, config) =>
      ringingClocks(world, state, config).flatMap((at) => spotIn(world, at)),
  },
  {
    taps: ["showToSeat"],
    isUrgent: true,
    spots: (world, state, _, config) =>
      waitingForSeat(world, state, config).flatMap(({ place }) =>
        by(world, place, config),
      ),
  },
  {
    taps: ["takeRing", "giveRing"],
    isOwn: true,
    isUrgent: true,
    spots: (world, state, me, config) => {
      const ring = ringOf(world, state, config)
      if (!ring) return []
      if (ring.by === undefined) return by(world, ring.place, config)
      if (ring.by !== me.id) return []
      return theTwo(world, config).flatMap(({ place }) =>
        by(world, place, config),
      )
    },
  },
  {
    taps: ["hush"],
    spots: (world, { guests }, _, config) =>
      guests
        .filter(({ tipsy }) => tipsy?.voice !== undefined)
        .filter(({ place }) => !isInStreet(world, place))
        .flatMap(({ place }) => by(world, place, config)),
  },
  {
    taps: ["coax"],
    spots: (world, { choir }, _, config) =>
      (choir?.singers ?? []).flatMap(({ place }) => by(world, place, config)),
  },
  {
    taps: ["soothe"],
    spots: (world, { guests }, _, config) =>
      guests
        .filter(({ plan }) => plan === "protest")
        .flatMap(({ place }) => by(world, place, config)),
  },
  {
    taps: ["calm"],
    spots: (world, { guests }, _, config) =>
      guests
        .filter(({ doing }) => doing === "panics" || doing === "trembles")
        .flatMap(({ place }) => by(world, place, config)),
  },
  {
    taps: ["search"],
    isUrgent: true,
    isOpenHanded: true,
    spots: (world, state) => {
      const guest = missingIn(state)
      if (!guest) return []
      const { searched = [] } = guest.hides!
      return hidingPlacesFor(world, state, guest)
        .filter(({ id }) => !searched.includes(id))
        .map(({ room, x, y, width, height }) => ({
          ...{ room, at: { x, y, width, height } },
        }))
    },
  },
  {
    taps: ["hideFriend"],
    isUrgent: true,
    spots: (world, { party }, _, config) =>
      party && !party.ends
        ? party.friends
            .filter(({ spot, up, through }) => !through && (up || !spot))
            .flatMap(({ place }) => by(world, place, config))
        : [],
  },
  {
    taps: ["pullFuses"],
    isUrgent: true,
    spots: (world, { party, power }) =>
      party && !party.ends && !power && world.fuseBox
        ? spotIn(world, world.fuseBox)
        : [],
  },
  {
    taps: ["keepTalking"],
    isUrgent: true,
    spots: (world, { party, guests }, _, config) =>
      party && !party.ends && party.comes
        ? guests
            .filter(({ id }) => id === party.guest)
            .flatMap(({ place }) => by(world, place, config))
        : [],
  },
  {
    taps: ["catch"],
    spots: (world, { toddler }, _, config) =>
      toddler && (toddler.does === "runs" || toddler.does === "giggles")
        ? by(world, toddler.place, config)
        : [],
  },
  {
    // Home with them
    taps: [],
    isOwn: true,
    isUrgent: true,
    waits: true,
    spots: (world, { toddler }, me) =>
      toddler?.does === "held" && toddler.by === me.id
        ? spotIn(world, {
            ...world.guestRooms[toddler.home].guestDestination,
            ...{ width: 0, height: 0 },
          })
        : [],
  },
  {
    taps: ["takeBob"],
    spots: (world, { strayBob: bob }, _, config) =>
      bob && ["waits", "goes", "lies"].includes(bob.does)
        ? by(world, bob.place, config)
        : [],
  },
  {
    taps: ["knockForBob"],
    isOwn: true,
    spots: (world, { strayBob: bob, guests }, me) => {
      const wife = guests.find(({ id }) => id === bob?.wife)
      return bob?.by === me.id && bob.does === "follows" && wife
        ? doorsTo(world, (_, to) => to === wife.room)
        : []
    },
  },
  {
    taps: ["askAtDoor"],
    isOpenHanded: true,
    spots: (world, { lockedIn, guests }) => {
      const guest = guests.find(({ id }) => id === lockedIn?.guest)
      return lockedIn && !guest?.says
        ? doorsTo(world, (id) => id === lockedIn.door)
        : []
    },
  },
  {
    taps: ["tryKey"],
    isOwn: true,
    isUrgent: true,
    spots: (world, { lockedIn, oldKeys }, me) =>
      lockedIn && heldOf(oldKeys, me.id)
        ? doorsTo(world, (id) => id === lockedIn.door)
        : [],
  },
  {
    taps: ["pickUp"],
    isOpenHanded: true,
    spots: (world, { lockedIn, oldKeys }, _, config) =>
      lockedIn
        ? lying(
            ...([world, oldKeys] as const),
            OLD_KEYS.filter((id) => id === keyOfMark(lockedIn.mark)),
            config.lockedIn.keySize,
          )
        : [],
  },
  {
    taps: ["giveShoe"],
    isOwn: true,
    isUrgent: true,
    spots: (world, state, me, config) => {
      const { shoe, litter } = state
      const at = shoe && litter[shoe.id]
      return at?.kind === "carried" && at.by === me.id
        ? by(world, ownerAt(world, state, config), config)
        : []
    },
  },
  {
    taps: ["takeShoe"],
    isUrgent: true,
    isOpenHanded: true,
    spots: (world, state, _, config) => {
      const { shoe, litter } = state
      const room = shoe && roomOfShoe(world, shoe.id)
      // Not before they are there, or it would only be in hand
      return shoe &&
        room &&
        litter[shoe.id].kind === "putAway" &&
        ownerDoes(world, state, config) === "waits"
        ? world.rooms[room].furniture
            .filter(({ kind }) => kind === "wardrobe")
            .map((at) => ({ room, at }))
        : []
    },
  },
  {
    taps: ["giveBox"],
    isOwn: true,
    isUrgent: true,
    spots: (world, state, me, config) => {
      const at = state.keepsakes[BOX]
      return at?.kind === "carried" && at.by === me.id
        ? by(world, childAt(world, state, config)?.place, config)
        : []
    },
  },
  {
    // For who has come for it
    taps: ["pickUp"],
    isUrgent: true,
    isOpenHanded: true,
    spots: (world, state, _, config) =>
      childAt(world, state, config)
        ? lying(world, state.keepsakes, [BOX], { width: 1600, height: 1600 })
        : [],
  },
  {
    taps: ["calmWaiting"],
    spots: (world, state, _, config) =>
      state.otherLobby && !state.otherLobby.asked
        ? by(world, waiterAt(world, state, config)?.place, config)
        : [],
  },
  {
    taps: ["giveKeepsake"],
    isOwn: true,
    spots: (world, { priscilla, keepsakes, guests }, me, config) =>
      priscilla?.wants && heldOf(givenAway(keepsakes), me.id)
        ? guests
            .filter(({ id }) => id === priscilla.guest)
            .flatMap(({ place }) => by(world, place, config))
        : [],
  },
  {
    taps: ["pickUp"],
    isOpenHanded: true,
    spots: (world, { priscilla, keepsakes }) => {
      const all = givenAway(keepsakes)
      return priscilla?.wants
        ? lying(world, all, Object.keys(all), { width: 1600, height: 1600 })
        : []
    },
  },
  {
    taps: ["tellTime"],
    spots: (world, { guests }, _, config) =>
      guests
        .filter(({ hourOff }) => hourOff === "about")
        .flatMap(({ place }) => by(world, place, config)),
  },
  {
    taps: ["scare", "water"],
    isQuiet: true,
    spots: (world, { guests }, _, config) =>
      guests
        .filter(({ hiccups, plan }) => hiccups && plan === "sit")
        .flatMap(({ place }) => by(world, place, config)),
  },
  {
    taps: ["hushFight"],
    spots: (world, { snowFight }, _, config) =>
      (snowFight?.fighters ?? [])
        .flatMap(({ place }) => by(world, place, config))
        .filter(({ at }) => !isInStreet(world, middleOf(at))),
  },
  {
    taps: ["lamp"],
    spots: (world, { bat }) => {
      const room = bat && findRoom(world, bat.flies.place)
      return room &&
        !bat.dark.includes(room) &&
        !isInStreet(world, bat.flies.place)
        ? world.rooms[room].lamps.map(({ x, y }) => ({
            ...{ room, at: { x, y, width: 0, height: 0 } },
          }))
        : []
    },
  },
  {
    // A walk is all he wants.
    taps: ["callDog"],
    spots: (world, { dog }, _, config) =>
      dog && (dog.does === "roams" || dog.barks) && !dog.leader
        ? by(world, dog.place, config)
        : [],
  },
  {
    taps: ["letDogGo"],
    isOwn: true,
    isUrgent: true,
    spots: (world, { dog }, me) =>
      dog?.leader === me.id && world.wayOut
        ? spotIn(world, { ...world.wayOut, width: 0, height: 0 })
        : [],
  },
  {
    taps: ["setBucket"],
    isOwn: true,
    isUrgent: true,
    spots: (world, state, me, config) => {
      const [, held] = heldOf(state.buckets, me.id) ?? []
      return held && held.water < config.leaks.holds
        ? toCatch(world, state, config)
        : []
    },
  },
  {
    taps: ["emptyBucket"],
    isOwn: true,
    isUrgent: true,
    spots: (world, state, me) => {
      const [, held] = heldOf(state.buckets, me.id) ?? []
      return held && held.water > 0 && world.wayOut
        ? spotIn(world, { ...world.wayOut, width: 0, height: 0 })
        : []
    },
  },
  {
    taps: ["pickUp"],
    isUrgent: true,
    isOpenHanded: true,
    spots: (world, state, _, config) => {
      const leaks = toCatch(world, state, config)
      if (leaks.length === 0) return []
      const under = drippingIn(world, state, config).map((spot) =>
        bucketUnder(state, spot, config),
      )
      return Object.keys(world.rooms).flatMap((room) =>
        bucketsIn(world, state, room, config)
          // One that stands idle, or is full
          .filter(
            ({ id }) =>
              !under.includes(id) ||
              state.buckets[id].water >= config.leaks.holds,
          )
          .map((at) => ({ room, at })),
      )
    },
  },
  {
    taps: ["hangNumber"],
    isOwn: true,
    isUrgent: true,
    spots: (world, { numbers }, me) => {
      const [id] = heldOf(numbers, me.id) ?? []
      return id === undefined
        ? []
        : doorsTo(world, (_, to) => numberIdOf(to) === id)
    },
  },
  {
    taps: ["pickUp"],
    isOpenHanded: true,
    spots: (world, { numbers }, _, config) =>
      lying(world, numbers, Object.keys(numbers), config.numbers.size),
  },
  {
    taps: ["takeEgg"],
    spots: (world, { hen }, _, config) =>
      (hen?.eggs ?? []).flatMap((egg) => spotIn(world, eggArea(egg, config))),
  },
  {
    taps: ["leaveEggs"],
    isOwn: true,
    spots: (world, _, { eggs = 0 }) => {
      const desk = eggs > 0 && deskOf(world)
      return desk ? spotIn(world, desk) : []
    },
  },
  {
    taps: ["apologize"],
    spots: (world, { guests }, _, config) =>
      guests
        .filter(({ strangerCameIn }) => strangerCameIn)
        .flatMap(({ place }) => by(world, place, config)),
  },
]

/** The leaks that drip on the floor or a bed. */
const toCatch = (world: World, state: GameState, config: Config): Spot[] =>
  drippingIn(world, state, config)
    .filter((spot) => {
      const under = bucketUnder(state, spot, config)
      return (
        under === undefined || state.buckets[under].water >= config.leaks.holds
      )
    })
    .map(({ room, x, y }) => ({ room, at: { x, y, width: 0, height: 0 } }))

/** All that they could press for what goes on now, what matters most first. */
export const helpsNow = (
  world: World,
  state: GameState,
  me: Player,
  config: Config,
): readonly (Help & Readonly<{ name: string; now: readonly Spot[] }>)[] =>
  HELPS.flatMap((help, i) => {
    const now = help.spots(world, state, me, config)
    return now.length > 0
      ? [{ ...help, name: `${help.taps[0] ?? "home"} ${i}`, now }]
      : []
  })
