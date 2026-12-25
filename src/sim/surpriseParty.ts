import { isUpset } from "./beds"
import { dayOf, minutesAt, timeOf } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import type { LineId, SaidId } from "./dialogue"
import { powerBack } from "./outage"
import { isOut } from "./outings"
import { cutPower, isPowerOut, isPulled } from "./power"
import { distanceSquared, isInReach, nearestInReach } from "./reach"
import { hasTimeFor, isFree } from "./routine"
import { seatWith, type Seat } from "./seats"
import { lineSteps } from "./speech"
import { bodyOf, isTalkedTo } from "./standing"
import type { Friend, GameState, Guest, Party, Player } from "./state"
import { walkToGoal } from "./strolling"
import { isStuck } from "./walking"
import { insideFrontDoor } from "./ways"
import { isInStreet, middleOf, roomAt, type Place, type World } from "./world"

/*
 * Friends of a guest come in to surprise them in the lobby, while the guest is up in
 * their room. Players tell each of them to hide, pull the fuses in the hallway for it to
 * be dark, and stall the guest on their way down for as long as it takes. In the light
 * nobody stays down for long. As the guest comes into the lobby it is seen what has come of it: all is
 * ready, or it is ruined. Either way the light is back, and the friends leave
 * after a while. They do too if the guest never comes.
 *
 * The friends are no guests of the inn, and only drawn and heard like them: see
 * `withFriends`. All of it is in `party` in the state, which is null at any other time.
 */

/** What a tap does for it. */
export type PartyTap =
  | Readonly<{ kind: "hideFriend"; friend: string }>
  | Readonly<{ kind: "pullFuses" }>
  | Readonly<{ kind: "keepTalking"; guest: string }>

/** What the friends say first, one after the other. */
const PLAN = ["itsABirthday", "needsToHide", "lightsMustGo"] as const
/** What a player says to stall the guest, and what comes of it, by turns. */
export const STALLS = [
  { says: "seenTheCarpet", answer: "likesCarpet" },
  { says: "seenTheCabinets", answer: "likesCabinets" },
  { says: "seenTheWall", answer: "seesAWall" },
] as const satisfies readonly Readonly<{ says: SaidId; answer: LineId }>[]
/** What the friends say as it is over, by how it went. */
const AT_END = {
  well: ["surprise", "surprise", "forYourTrouble"],
  badly: ["surpriseAnyway"],
  off: ["wrongWeek"],
} as const satisfies Record<string, readonly LineId[]>
/** All that is said of it, for who lists what can be. */
export const PARTY_LINES: readonly LineId[] = [
  ...PLAN,
  ...STALLS.map(({ answer }) => answer),
  ...Object.values(AT_END).flat(),
  ...([
    "whereDoIHide",
    "cantStayDown",
    "lightsAreOn",
    "stopBreathing",
  ] as const),
  ...(["goesDown", "isSurprised", "sawItAll"] as const),
]
/** Between two of the friends who speak one after the other, in steps. */
const PAUSE = 10

type Around = Pick<GameState, "guests" | "party" | "power" | "step">

const guestOfParty = ({ guests, party }: Around): Guest | undefined =>
  guests.find(({ id }) => id === party?.guest)

/** Whether the guest is on their way down, and hasn't seen anything yet. */
const isComing = (guest: Guest | undefined): guest is Guest =>
  guest?.plan === "goSit" || guest?.plan === "getCoffee"

/** Whether somebody keeps them talking now. */
const isStalled = ({ held }: Party, step: number, { surpriseParty }: Config) =>
  held !== undefined && step < held.since + surpriseParty.stalls.steps

/** Whether a guest stands still for that. */
export const isHeldUpBy = (
  { party, step }: Pick<GameState, "party" | "step">,
  id: string,
  config: Config,
): boolean => party?.guest === id && isStalled(party, step, config)

/** What a tap from here would do for the party, if there is one to come. */
export const partyTapOf = (
  world: World,
  state: Around & Pick<GameState, "players">,
  from: Place,
  config: Config,
): PartyTap | null => {
  const { party, step } = state
  if (!party || party.ends) return null
  const room = roomAt(world, from)
  const standing = party.friends.flatMap(({ id, place, spot, up, through }) =>
    roomAt(world, place) === room && !through && (up || !spot)
      ? [{ ...bodyOf({ place }, config), id }]
      : [],
  )
  const friend = nearestInReach(from, standing, config)
  if (friend) return { kind: "hideFriend", friend: friend.id }
  const guest = guestOfParty(state)
  if (
    isComing(guest) &&
    !guest.through &&
    roomAt(world, guest.place) === room &&
    (party.held?.times ?? 0) < config.surpriseParty.stalls.most &&
    !isStalled(party, step, config) &&
    isInReach(from, bodyOf(guest, config), config)
  )
    return { kind: "keepTalking", guest: guest.id }
  const { fuseBox } = world
  return fuseBox &&
    !isPowerOut(state) &&
    roomAt(world, middleOf(fuseBox)) === room &&
    isInReach(from, fuseBox, config)
    ? { kind: "pullFuses" }
    : null
}

/** A player who stalls the guest, from the step after this one on. */
export const saysToStall = (
  player: Player,
  { party, step }: Pick<GameState, "party" | "step">,
): Player => ({
  ...player,
  said: {
    choice: STALLS[(party?.held?.times ?? 0) % STALLS.length].says,
    since: step + 1,
  },
})

/** The nearest place to hide for a friend that nobody else has. */
const spotFor = (
  { seats }: World,
  { guests, party }: Pick<GameState, "guests" | "party">,
  { id, place }: Friend,
): Seat | undefined => {
  const others = party?.friends.filter((each) => each.id !== id) ?? []
  const isLeft = (seat: Seat) => !others.some(({ spot }) => spot === seat.id)
  const isTaken = (seat: Seat) => guests.some((each) => each.seat === seat.id)
  const left = seats
    .filter(isLeft)
    .toSorted(
      (one, other) =>
        distanceSquared(place, one.beside) -
        distanceSquared(place, other.beside),
    )
  return left.find((seat) => !isTaken(seat)) ?? left[0]
}

const withFriend = (
  party: Party,
  id: string,
  change: (friend: Friend) => Friend,
): Party => ({
  ...party,
  friends: party.friends.map((each) => (each.id === id ? change(each) : each)),
})

type Changed = Pick<GameState, "guests" | "party" | "power">

/** The state after such a tap, from this step on. */
export const tapParty = <T extends Changed>(
  world: World,
  state: T,
  tap: PartyTap,
  since: number,
): T => {
  const { party } = state
  if (!party || party.ends) return state
  switch (tap.kind) {
    case "pullFuses": {
      const { power } = cutPower({ step: since, power: state.power }, true)
      return { ...state, power }
    }
    case "keepTalking": {
      // Two who say so in the same step have said it once.
      if (party.held?.since === since) return state
      const times = (party.held?.times ?? 0) + 1
      return { ...state, party: { ...party, held: { since, times } } }
    }
    case "hideFriend":
      return {
        ...state,
        party: withFriend(party, tap.friend, (friend) => {
          const { up, spot = spotFor(world, state, friend)?.id } = friend
          const { up: _, ...down } = friend
          void _
          if (spot === undefined) return friend
          return { ...down, spot, ...(up && { hid: since }) }
        }),
      }
  }
}

/** The looks of so many people that no guest has, if there are enough. */
const looksFor = (
  guests: readonly Guest[],
  { arrivals: { looks }, surpriseParty: { friends } }: Config,
): readonly number[] => {
  const all = Array.from({ length: looks - 1 }, (_, i) => i + 1)
  const has = (each: number) => guests.some(({ look }) => look === each)
  return [...all.filter((each) => !has(each)), ...all.filter(has)].slice(
    0,
    friends,
  )
}

/** Seats that nobody has, with time for the guest to sit there from a minute on. */
const seatsFrom = (
  world: World,
  { guests, party }: Pick<GameState, "guests" | "party">,
  guest: Guest,
  minute: number,
  config: Config,
) =>
  world.seats.filter(
    ({ id, ...seat }) =>
      !guests.some((each) => each.seat === id) &&
      !party?.friends.some(({ spot }) => spot === id) &&
      hasTimeFor(world, guest, { id, ...seat }, minute, config),
  )

/** Whether it can be the birthday of a guest: they are up in their room, and free. */
const canBeSurprised = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): boolean => {
  const { plan, doing, shift, hungover, seat } = guest
  const now = timeOf(state, config)
  const { prepSteps } = config.surpriseParty
  const later = minutesAt(prepSteps, config) - config.startMinute
  return (
    plan === "stay" &&
    (doing === "reading" || doing === "working") &&
    !shift &&
    !hungover &&
    seat === undefined &&
    isFree(state, guest, now, config) &&
    seatsFrom(world, state, guest, now + later, config).length > 0
  )
}

/**
 * The state with friends at the end of the street, for one of the guests, or as it is if
 * nobody can be surprised now.
 */
export const startParty = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, guests, party } = state
  const { wayOut } = world
  const all = guests.filter((each) =>
    canBeSurprised(world, state, each, config),
  )
  if (party || !wayOut || !world.fuseBox || all.length === 0) return state
  const guest = all[dayOf(timeOf(state, config), config) % all.length].id
  const friends = looksFor(guests, config).map((look, i) => ({
    ...{ id: `friend-${i + 1}`, look, place: wayOut },
  }))
  return { ...state, party: { guest, since: step, friends } }
}

/** The state from when on friends are to come, as soon as a guest can be surprised. */
export const awaitParty = (
  _: World,
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  partyWaits: Math.floor(timeOf(state, config)) + config.troubles.party.waits,
})

/** The state while they may still come, and not once it is too late for that. */
const stepWait = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { partyWaits } = state
  if (partyWaits === null) return state
  if (timeOf(state, config) >= partyWaits) return { ...state, partyWaits: null }
  const begun = startParty(world, state, config)
  return begun.party ? { ...begun, partyWaits: null } : state
}

/** Where a friend stands who isn't hidden: side by side, right inside the front door. */
const waitsAt = (world: World, which: number, config: Config): Place => {
  const inside = insideFrontDoor(world) ?? world.desk
  const { unitsPerTile, surpriseParty } = config
  const across = which - (surpriseParty.friends - 1) / 2
  const spot = {
    x: inside.x + Math.round(across * unitsPerTile),
    y: inside.y + unitsPerTile,
  }
  const room = world.rooms[roomAt(world, inside)]
  return isStuck(spot, room, config) ? inside : spot
}

/** A friend as a guest, for who draws one or has them walk. */
const asGuest = ({ id, look, place, says, through }: Friend): Guest => ({
  ...{ id, look, place, room: null, plan: "leave" },
  ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
  tired: { level: 0, at: 0, rises: 0, falls: 0, isFalling: false },
  restless: { level: 0, at: 0, rises: 0 },
  ...{ cameOn: 0, checksOut: 1, asked: false, moved: false, wrong: null },
  ...{ looked: 0, wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
  ...(says && { says }),
  ...(through && { through }),
})

const seen = new WeakMap<GameState, GameState>()

/** A state as it is drawn and heard, with the friends among the guests. */
export const withFriends = (state: GameState): GameState => {
  const { party, guests } = state
  if (!party) return state
  const known = seen.get(state)
  if (known) return known
  const all = { ...state, guests: [...guests, ...party.friends.map(asGuest)] }
  seen.set(state, all)
  return all
}

/** Whether they crouch in their hiding place, by their id. */
export const isHiding = ({ party }: Pick<GameState, "party">, id: string) =>
  party?.ends === undefined &&
  party?.friends.some((each) => each.id === id && each.hid !== undefined) ===
    true

/** Whether they have come to where they cheer, or are still at it. */
export const isCheering = ({ party }: Pick<GameState, "party">, id: string) =>
  party?.ends?.went === "well" && party.friends.some((each) => each.id === id)

type Walked = Readonly<{
  friends: readonly Friend[]
  doors: GameState["doors"]
}>

/** The friends a step further to where each is to be. Who is off down the street is gone. */
const walkFriends = (
  world: World,
  state: GameState,
  party: Party,
  config: Config,
): Walked => {
  const { step } = state
  const { ends } = party
  const { lasts, speed, latestSteps } = config.surpriseParty
  const isOff = ends !== undefined && step >= ends.at + lasts
  // However they were held up on their way
  if (isOff && step >= ends.at + latestSteps)
    return { friends: [], doors: state.doors }
  const pace = { ...config, guestSpeed: speed }
  return party.friends.reduce<Walked>(
    ({ friends, doors }, friend, i) => {
      const { hid, up, spot, through: _, ...rest } = friend
      void _
      const around = {
        ...{ ...state, doors },
        guests: [...state.guests, ...party.friends.map(asGuest)],
      }
      const own = seatWith(world, spot)?.beside
      const goal = isOff
        ? world.wayOut!
        : (own ?? (ends ? friend.place : waitsAt(world, i, config)))
      const walked = walkToGoal(world, around, friend, goal, pace)
      const { place, through } = walked
      const isThere = !through && place.x === goal.x && place.y === goal.y
      if (isOff && isThere) return { friends, doors: walked.doors }
      const now: Friend = {
        ...{ ...rest, place },
        ...(spot !== undefined && { spot }),
        ...(through && { through }),
        ...(up && { up }),
        ...(own && isThere && !up && !ends && { hid: hid ?? step }),
      }
      return { friends: [...friends, now], doors: walked.doors }
    },
    { friends: [], doors: state.doors },
  )
}

const saying = (party: Party, which: number, line: LineId, since: number) => {
  const friend = party.friends[which % party.friends.length] as
    Friend | undefined
  return friend
    ? withFriend(party, friend.id, (each) => ({
        ...each,
        says: { line, since },
      }))
    : party
}

/** The friends by a step of waiting: they tell what is up, and later what is still missing. */
const chat = (state: GameState, party: Party, config: Config): Party => {
  const { step } = state
  const { told, friends } = party
  if (told === undefined) return party
  let at = told
  for (const [which, line] of PLAN.entries()) {
    if (step === at) return saying(party, which, line, step)
    at += lineSteps(line, config) + PAUSE
  }
  const { nagEvery } = config.surpriseParty
  if (step < at || (step - at) % nagEvery !== 0) return party
  const turn = (step - at) / nagEvery
  const standing = friends.findIndex(({ spot, up }) => !spot || up)
  if (standing >= 0) return saying(party, standing, "whereDoIHide", step)
  return saying(
    party,
    turn,
    isPowerOut(state) ? "stopBreathing" : "lightsAreOn",
    step,
  )
}

/** Who has been down for too long gets up again, as long as there is light. */
const getUp = (state: GameState, party: Party, config: Config): Party => {
  const { from, apart } = config.surpriseParty.giggles
  if (isPowerOut(state)) return party
  const { step } = state
  return {
    ...party,
    friends: party.friends.map((friend, i) => {
      const { hid, ...up } = friend
      return hid === undefined || step < hid + from + i * apart
        ? friend
        : { ...up, up: true, says: { line: "cantStayDown", since: step } }
    }),
  }
}

/** The state once it is seen how it went, or that nobody comes. The light is back. */
const end = (
  world: World,
  state: GameState,
  party: Party,
  went: NonNullable<Party["ends"]>["went"],
  config: Config,
): GameState => {
  const { step } = state
  const lobby = roomAt(world, world.desk)
  const { held: _, ...before } = party
  void _
  const over = party.friends.reduce<Party>(
    (now, __, i) => {
      const line = (AT_END[went] as readonly LineId[]).at(i)
      return line ? saying(now, i, line, step) : now
    },
    { ...before, ends: { at: step, went } },
  )
  const guests = state.guests.map((guest): Guest => {
    const isTheirs = guest.id === party.guest
    if (went === "badly" && isTheirs) {
      const says = { line: "sawItAll", since: step } as const
      return { ...guest, partySpoiled: true, says }
    }
    const isThere =
      !isOut(guest) && roomAt(world, guest.place) === lobby && went === "well"
    if (!isThere) return guest
    const says = { line: "isSurprised", since: step } as const
    return { ...guest, goodParty: true, ...(isTheirs && { says }) }
  })
  return {
    ...{ ...state, guests, party: over },
    tips: state.tips + (went === "well" ? config.surpriseParty.tip : 0),
    // Whoever cut it, a friend sees to it that they are seen, but not to a storm.
    ...(isPulled(state) && powerBack(state, config)),
  }
}

/** The guest, who sets off once it is time, and says what they think of being stalled. */
const stepBirthday = (
  world: World,
  state: GameState,
  party: Party,
  config: Config,
): GameState => {
  const { step, guests } = state
  const guest = guestOfParty(state)
  const withGuest = (change: Partial<Guest>, now = party): GameState => ({
    ...{ ...state, party: now },
    guests: guests.map((each) =>
      each === guest ? { ...each, ...change } : each,
    ),
  })
  const { held } = party
  if (held && step === held.since + config.replySteps) {
    const { answer } = STALLS[(held.times - 1) % STALLS.length]
    return withGuest({ says: { line: answer, since: step } })
  }
  if (isComing(guest) && !party.comes)
    return withGuest(
      { says: { line: "goesDown", since: step } },
      { ...party, comes: true },
    )
  const now = timeOf(state, config)
  if (
    guest?.plan !== "stay" ||
    guest.seat !== undefined ||
    party.comes ||
    step < party.since + config.surpriseParty.prepSteps ||
    isUpset(guest.doing) ||
    !isFree(state, guest, now, config)
  )
    return { ...state, party }
  // They get up for it, and once they stand it is seen what they do: see sitting.ts.
  const [seat] = seatsFrom(world, { guests, party }, guest, now, config)
  if (!seat) return { ...state, party }
  const goes: Guest = { ...headOut(guest, "goSit"), seat: seat.id }
  return {
    ...{ ...state, party },
    guests: guests.map((each) => (each === guest ? goes : each)),
  }
}

/** The state at the end of a step of it, if there is one. */
export const stepParty = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!state.party) return stepWait(world, state, config)
  const { step } = state
  const walked = walkFriends(world, state, state.party, config)
  const { doors, friends } = walked
  if (friends.length === 0) return { ...state, doors, party: null }
  const [first] = friends
  const isIn = !first.through && !isInStreet(world, first.place)
  const party = {
    ...{ ...state.party, friends },
    ...(state.party.told === undefined && isIn && { told: step }),
  }
  const now = { ...state, doors, party }
  if (party.ends) return now
  const guest = guestOfParty(state)
  const isSeen =
    isComing(guest) &&
    !guest.through &&
    roomAt(world, guest.place) === roomAt(world, world.desk)
  if (isSeen) {
    const isReady =
      isPowerOut(state) && friends.every(({ hid }) => hid !== undefined)
    return end(world, now, party, isReady ? "well" : "badly", config)
  }
  if (!guest || step >= party.since + config.surpriseParty.latestSteps)
    return end(world, now, party, "off", config)
  if (isTalkedTo(state.players, guest.id)) return now
  const waits = getUp(state, chat(state, party, config), config)
  return stepBirthday(world, now, waits, config)
}
