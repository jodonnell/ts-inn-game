import { JANE, wifeOf } from "@/src/sim/bob"
import { hasBetterBed, priceOfNight } from "@/src/sim/betterBeds"
import { CALLER, priceFor } from "@/src/sim/booked"
import type { Config } from "@/src/sim/config"
import {
  DIALOGUE,
  type ChoiceId,
  type LineId,
  type SaidId,
} from "@/src/sim/dialogue"
import { doorTowards, shutDoorBetween } from "@/src/sim/doors"
import { envyOf } from "@/src/sim/envy"
import { billOf } from "@/src/sim/checkingOut"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { FIXED_OFFERS, OFFERS, toldTo, type Told } from "@/src/sim/talking"
import { endingAt, VISITOR } from "@/src/sim/ending"
import { watchedAt } from "@/src/sim/lookingOut"
import { sighOf } from "@/src/sim/morningAfter"
import { isOutsider } from "@/src/sim/outsiders"
import { OWNER, roomOfShoe } from "@/src/sim/shoe"
import { withStaff } from "@/src/sim/stories/staff"
import { BOARD, boardAt } from "@/src/sim/stories/board"
import { CASE } from "@/src/sim/stories/suitcase"
import { CARD, cardAt } from "@/src/sim/stories/card"
import { visitorAt } from "@/src/sim/visitor"
import { saidByVisitor } from "@/src/sim/visit"
import {
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "@/src/sim/world"
import type { AboutGuest, OtherRoom } from "../words"
import {
  CHEF_THERE,
  LYLE_THERE,
  INSPECTOR_THERE,
  PARROT_THERE,
  SALLY_THERE,
  talkerOf,
  VALUER_THERE,
  VISITOR_THERE,
  areaOf,
  numberOf,
  type IsSeen,
  type Person,
} from "./places"
import { heardAt } from "@/src/sim/hearing"
import { sayingAtNap } from "@/src/sim/naps"
import { isSaidBy } from "@/src/sim/speech"
import { spotOf } from "@/src/sim/upgradeSpots"

/** What a guest tells a player, and all there is to say about it. */
export type ToldHud = Told &
  Readonly<{
    about: AboutGuest
    other: OtherRoom | null
    /** What the answers name that always offer the same room, if it isn't as usual. */
    prices?: Partial<Record<ChoiceId, number>>
    /** The phone that the guest is on, unless they are there. */
    phone?: Rect
    /** Where they stand, if they are no guest. */
    at?: Place
  }>

/** What the words of somebody say of them who has no room and no bill of their own. */
const ABOUT_NOBODY: AboutGuest = { bill: 0, wrong: null, room: "" }

/** The number of the room that a guest has, or else of the one they have come for. */
const roomOf = (
  world: World,
  { room, reserves, bids, claims }: Guest,
): string => {
  const about = room ?? reserves ?? bids ?? claims?.room
  return about === undefined ? "" : numberOf(world, about)
}

/** What a guest's words say of them. */
const aboutOf = (world: World, guest: Guest, config: Config): AboutGuest => ({
  bill: billOf(guest, config),
  wrong: guest.wrong,
  room: roomOf(world, guest),
})

/** What the words of who phones from outside say of them: what they would pay, and where. */
const aboutCaller = (
  world: World,
  state: GameState,
  config: Config,
): AboutGuest | undefined => {
  const { who, room } = state.bookings.call ?? {}
  return who && room !== undefined
    ? {
        ...{ bill: priceFor(state, who, room, config), wrong: null },
        room: numberOf(world, room),
      }
    : undefined
}

/** What the words of a guest who talks to a player say of them, also on the phone. */
const aboutTalker = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): AboutGuest => {
  const envied = envyOf(state, guest.room)
  return {
    ...aboutOf(world, guest, config),
    ...(guest.toTell === "idaKnowsRoom" &&
      state.stories?.ida && { room: numberOf(world, state.stories.ida.room) }),
    ...(envied && { envied: numberOf(world, envied) }),
  }
}

/** Who a player talks to who is no guest: they left a shoe in a room, or something else. */
const aboutOutsider = (
  world: World,
  { shoe, strayBob, guests }: GameState,
  id: string | undefined,
): AboutGuest | undefined => {
  if (id === undefined || !isOutsider(id)) return undefined
  const hers = id === JANE && wifeOf({ strayBob, guests })?.room
  if (hers) return { ...ABOUT_NOBODY, room: numberOf(world, hers) }
  if (id !== OWNER) return ABOUT_NOBODY
  const room = shoe && roomOfShoe(world, shoe.id)
  return room ? { ...ABOUT_NOBODY, room: numberOf(world, room) } : undefined
}

/** The phone at the front desk, if a line comes out of it. */
const phoneOf = ({ phone }: World, line: LineId) =>
  phone && DIALOGUE[line].isByPhone ? { phone: areaOf(phone) } : {}

/**
 * What someone says over their head, since the step it began: a line of a
 * guest, or the answer a player gave, or something kind they said.
 */
export type SaidHud = Readonly<{
  by: Person | typeof VISITOR_THERE | typeof PARROT_THERE
  since: number
  /** Where they stand who say it, if they are nobody of the inn. */
  at?: Place
  /** It is heard from wherever one is, as the picture has gone there. */
  isLoud?: true
  /** The shut door that it is heard through, if it is shouted behind one. */
  door?: Rect
  /** The phone that it comes out of, if who says it is on the phone. */
  phone?: Rect
}> &
  (
    | Readonly<{ line: LineId; about: AboutGuest }>
    | Readonly<{ choice: SaidId; other: OtherRoom | null; price?: number }>
  )

/** A room that is offered to a guest, by its name. */
const offered = (
  world: World,
  state: GameState,
  room: string | null | undefined,
  config: Config,
): OtherRoom | null =>
  room
    ? { room: numberOf(world, room), price: priceOfNight(state, room, config) }
    : null

/** What a night costs that an answer offers which always names the same room, if more. */
const dearer = (
  state: GameState,
  choice: SaidId,
  config: Config,
): number | undefined => {
  const offers: Partial<Record<SaidId, string>> = FIXED_OFFERS
  const room = offers[choice]
  return room !== undefined && hasBetterBed(state, room)
    ? priceOfNight(state, room, config)
    : undefined
}

/** Where the words of a talk are that are nobody's among the guests and the staff. */
const placeOfWords = (
  world: World,
  state: GameState,
  id: string | undefined,
  config: Config,
): Place | undefined => {
  if (id === VISITOR) return visitorAt(world, state, config)?.place
  if (id === BOARD) return boardAt(world)
  return id === CARD || id === CASE ? cardAt(world) : undefined
}

export const toldFor = (
  world: World,
  state: GameState,
  viewer: Player,
  config: Config,
): ToldHud | null => {
  const told = toldTo(world, state, viewer.id, config)
  const at = placeOfWords(world, state, viewer.talk?.guest, config)
  if (told && at) return { ...told, about: ABOUT_NOBODY, other: null, at }
  const owner = aboutOutsider(world, state, viewer.talk?.guest)
  if (told && owner)
    return { ...told, ...phoneOf(world, told.line), about: owner, other: null }
  const guest = withStaff(state).guests.find(
    ({ id }) => id === viewer.talk?.guest,
  )
  const about =
    viewer.talk?.guest === CALLER
      ? aboutCaller(world, state, config)
      : guest && aboutTalker(world, state, guest, config)
  if (!told || !about) return null
  const rooms = told.choices.map((id) => OFFERS[id]?.(world, state))
  const prices = told.choices.flatMap((id) => {
    const price = dearer(state, id, config)
    return price === undefined ? [] : [[id, price] as const]
  })
  return {
    ...told,
    ...phoneOf(world, told.line),
    about,
    other: offered(world, state, rooms.find(Boolean), config),
    ...(prices.length > 0 && { prices: Object.fromEntries(prices) }),
  }
}

const lineOf = ({ line, since }: NonNullable<Player["talk"]>) => ({
  line,
  since,
})

/**
 * What a player and the guest they talk to say, over their heads, for whoever
 * is in a room in view. On the phone, what the guest says is over that. A guest's reply
 * to an answer is said from when it begins, once the answer has been said. A room
 * that was offered is still the one named if somebody else gets it meanwhile.
 */
export const saidBy = (
  world: World,
  state: GameState,
  { id, place, talk, said: answered, inBed }: Player,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  const at = placeOfWords(world, state, talk?.guest, config)
  const guest = withStaff(state).guests.find((each) => each.id === talk?.guest)
  const isCaller = talk?.guest === CALLER
  const about = at
    ? ABOUT_NOBODY
    : isCaller
      ? aboutCaller(world, state, config)
      : guest
        ? aboutTalker(world, state, guest, config)
        : aboutOutsider(world, state, talk?.guest)
  const onPhone = talk && phoneOf(world, talk.line)
  const from = onPhone?.phone ? middleOf(onPhone.phone) : (at ?? guest?.place)
  const theirs: SaidHud[] =
    talk && talk.since <= state.step && about && from && isSeen(from)
      ? [
          {
            by: at ? VISITOR_THERE : talkerOf(talk.guest),
            ...{ ...lineOf(talk), ...onPhone, ...(at && { at }), about },
          },
        ]
      : []
  const sigh = talk || inBed !== undefined ? null : sighOf(world, state, config)
  const sighs = sigh !== null && sigh.says <= state.step
  const said =
    answered ??
    (sighs ? { choice: "neverAgain" as const, since: sigh.says } : undefined)
  if (!said || !isSeen(place)) return theirs
  const { choice, since } = said
  const room = answered?.room
  const other = offered(world, state, room, config)
  const price = dearer(state, choice, config)
  return [
    ...theirs,
    {
      ...{ by: { kind: "player", id }, choice, since, other },
      ...(price !== undefined && { price }),
    },
  ]
}

/** Where the door or the stairs of a room are that are first on the way to another. */
const firstDoorTo = (world: World, here: string, there: string) => {
  const first = doorTowards(world, here, [there])
  const { doors, stairs = [] } = world.rooms[here]
  const door = doors.find(({ id }) => id === first)
  return door ? areaOf(door) : stairs.find(({ id }) => id === first)?.steps
}

/** Somebody who speaks to nobody in particular, and what of. */
type Calling = Readonly<{
  by: Person
  place: Place
  says: Guest["says"]
  about: AboutGuest
}>

/**
 * What somebody says with nobody talking to them, until it has been said: in a
 * room in view, or shouted or sung so that the viewer hears it through a shut door.
 */
const heardFrom = (
  world: World,
  state: GameState,
  { by, place, says, about }: Calling,
  viewer: Player,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  if (!says || isSaidBy(says, state.step, config)) return []
  const { line, since, room } = says
  const said: SaidHud = {
    ...{ by, line, since },
    about: {
      ...about,
      ...(room !== undefined && { room: numberOf(world, room) }),
    },
  }
  const [here, there] = [viewer.place, place].map((at) => roomAt(world, at))
  if (isSeen(place)) return [said]
  const { doors } = state
  const { sung, isShouted } = DIALOGUE[says.line]
  // These come from further away, by the first door on the way.
  const shut = shutDoorBetween(world, doors, here, there)
  const door =
    sung || isShouted === "everywhere"
      ? firstDoorTo(world, here, there)
      : shut && areaOf(shut)
  const heard = heardAt(world, doors, viewer.place, place, config, says.line)
  return door && heard > 0 ? [{ ...said, door }] : []
}

/** What a guest says so. */
export const calledBy = (
  world: World,
  state: GameState,
  guest: Guest,
  viewer: Player,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  const { id, says, place } = guest
  const by = { kind: "guest", id } as const
  const about = aboutOf(world, guest, config)
  const calling = { by, place, says, about }
  return heardFrom(world, state, calling, viewer, isSeen, config)
}

/** What those from the bus say so: see bus.ts. */
export const calledFromBus = (
  world: World,
  state: GameState,
  viewer: Player,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] =>
  (state.bus?.riders ?? []).flatMap(({ id, place, says }) => {
    const by = { kind: "rider", id } as const
    const calling = { by, place, says, about: ABOUT_NOBODY }
    return heardFrom(world, state, calling, viewer, isSeen, config)
  })

/** So many tiles along the hallway are in the picture, to both sides. */
const CRIES_WITHIN = 9

/** What guests cry at the children, for all who look on, and nothing else. */
export const criedIn = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  const watched = watchedAt(world, state, 0, false, config)
  /** Whether that is in the picture, once it has gone down the hallway. */
  const isShown = ({ x }: Place) =>
    !watched || Math.abs(x - watched.x) < CRIES_WITHIN * config.unitsPerTile
  return state.guests.flatMap(({ id, says, place, ...guest }) => {
    const isCry =
      says &&
      endingAt(state, 0, config)?.part === "children" &&
      isShown(place) &&
      isSeen(place)
    if (!isCry) return []
    const about = aboutOf(world, { ...guest, id, place }, config)
    return [{ by: { kind: "guest", id }, ...says, about, isLoud: true }]
  })
}

/**
 * What Sally grumbles to a player, she and Lyle say to each other, or the chef or who cleans a wing says, for whoever is in a
 * room in view.
 */
export const grumbledBy = (
  { maid, handyman, cleaners = {}, chef, step }: GameState,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] =>
  [
    { by: SALLY_THERE, here: maid.here },
    { by: LYLE_THERE, here: handyman?.here },
    { by: CHEF_THERE, here: chef?.here },
    ...Object.entries(cleaners).map(([id, { here }]) => ({
      by: { kind: "cleaner" as const, id },
      here,
    })),
  ].flatMap(({ by, here }) => {
    const { place, says } = here ?? {}
    if (!place || !says || step < says.since || isSaidBy(says, step, config))
      return []
    // They speak of no room or bill of their own.
    const about = ABOUT_NOBODY
    return isSeen(place) ? [{ by, ...says, about }] : []
  })

/** What the parrot repeats, for whoever is in a room in view. */
export const repeatedBy = (
  world: World,
  { parrot, step }: GameState,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  const says = parrot?.says
  const perch = spotOf(world, "parrot", config)
  if (!says || !perch || isSaidBy(says, step, config)) return []
  const at = middleOf(perch.area)
  return isSeen(at)
    ? [{ by: PARROT_THERE, ...says, at, about: ABOUT_NOBODY }]
    : []
}

/**
 * What the bank's valuer says, for whoever is in a room in view, or over the door towards
 * him if he says it all over the inn.
 */
export const saidByValuer = (
  world: World,
  { valuer, step }: GameState,
  viewer: Player,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  const { place, says } = valuer?.here ?? {}
  if (!place || !says || step < says.since || isSaidBy(says, step, config))
    return []
  const said = { by: VALUER_THERE, ...says, about: ABOUT_NOBODY }
  if (isSeen(place)) return [said]
  if (DIALOGUE[says.line].isShouted !== "everywhere") return []
  const [here, there] = [viewer.place, place].map((at) => roomAt(world, at))
  const door = firstDoorTo(world, here, there)
  return door ? [{ ...said, door }] : []
}

/** What the health inspector says, for the same. A fine is their bill. */
export const inspectorSays = (
  { inspector, inspections, step }: GameState,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  const { place, says, isFromBank } = inspector ?? {}
  if (
    isFromBank ||
    !place ||
    !says ||
    step < says.since ||
    isSaidBy(says, step, config)
  )
    return []
  const about = { ...ABOUT_NOBODY, bill: inspections.at(-1)?.fine ?? 0 }
  return isSeen(place) ? [{ by: INSPECTOR_THERE, ...says, about }] : []
}

/** What those say who nap in the lobby, for whoever is in a room in view. */
export const nappersSay = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] =>
  sayingAtNap(world, state, config)
    .filter(({ place }) => isSeen(place))
    .map(({ who, place, line, since }) => ({
      by: { kind: "guest", id: `napper-${who}` },
      ...{ line, since, at: place, about: ABOUT_NOBODY },
    }))

/** What the one says who has reserved a room, for whoever is in a room in view. */
export const askedFor = (
  world: World,
  state: GameState,
  isSeen: IsSeen,
  config: Config,
): SaidHud[] => {
  const at = visitorAt(world, state, config)?.place
  const says = saidByVisitor(world, state, config)
  if (!at || !says || isSaidBy(says, state.step, config)) return []
  const about = ABOUT_NOBODY
  return isSeen(at) ? [{ by: VISITOR_THERE, ...says, at, about }] : []
}
