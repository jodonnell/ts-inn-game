import { inputOf, type Inputs } from "@/src/shared/sim/input"
import { timeOf, minutesIntoDay } from "@/src/sim/clock"
import { isOut } from "./people"
import type { Config } from "@/src/sim/config"
import { trayOf } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { greet } from "@/src/sim/kindWords"
import { moneyOf, withCost, withEarned } from "@/src/sim/money"
import { dayOf } from "@/src/sim/clock"
import { isReadyToGive } from "@/src/sim/freeRooms"
import { keysCarriedBy } from "@/src/sim/keys"
import type { RescuedId } from "@/src/outside/town/sim/place"
import type { Player } from "@/src/sim/state"
import type { WholeState } from "./state"
import { findRoom, type Place, type World } from "@/src/sim/world"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import {
  blueWith,
  BREAD,
  MEALS,
  WARE_ROWS,
  WARES,
  type MealId,
  type WareId,
} from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"
import { DAY } from "@/src/outside/town/sim/hours"
import {
  lineOf,
  TOLD_AT_DESK,
  type HeardId,
  type LineId,
} from "@/src/outside/town/sim/lines"
import { bakesAt, besideBeds, besideDoor } from "./places"
import { favorActOf, giveFavor, type SmallThing } from "./favors"
import { isAtGenerator, lacksFor, refuel } from "./generator"
import {
  breakfastActOf,
  doBreakfast,
  isAtLarder,
  type AtBreakfast,
} from "./breakfast"
import { doEventAct, eventActOf, type EventAct } from "./events/acts"
import {
  asTheyDo,
  isResident,
  lackOf,
  RESIDENTS,
  residentsIn,
  roomOf,
  servesNow,
  wareOf,
  sleeps,
  withResident,
  withRoomFor,
} from "./residents"
import type { Talk, Town } from "./state"
import { buyerFor } from "./selling"
import { giveStory, storyGiftOf, type StoryGift } from "./stories/acts"
import { mendsFor } from "./stories/keepsakes"
import { storyOf } from "./stories/residents"
import { regularTalkOf } from "./stories/visits"
import { storyHeard, storyLineOf } from "./stories/step"
import { canOpenShop, withShopOpen } from "./shopByDay"
import {
  hasAnyToSell,
  innHas,
  isAtChest,
  opened,
  packAtHome,
  putDown,
  takenOut,
} from "./storeroom"

/*
 * What E does at the inn that has to do with the town. It goes before what E does in the usual
 * game where somebody has news or a deal to offer, and after it for all else.
 */

export type Act =
  | Readonly<{ kind: "talk"; who: string; line: LineId }>
  | Readonly<{ kind: "goOn" }>
  /** What it costs is there, or not. */
  | Readonly<{ kind: "buy"; ware: WareId; can: boolean }>
  /** A can is poured into the generator, unless there is none, or no room for it. */
  | Readonly<{ kind: "refuel"; lacks: "fuel" | "room" | null }>
  | Readonly<{ kind: "give"; what: SmallThing }>
  /** Somebody who lives here has what they wanted: see stories/. */
  | Readonly<{ kind: "giveStory"; gift: StoryGift }>
  | Readonly<{ kind: "openChest" }>
  /** Food and water out of the backpack, at the larder. */
  | Readonly<{ kind: "putDown" }>
  | Readonly<{ kind: "takeBread" }>
  | Readonly<{ kind: "giveBread"; guest: string }>
  | Readonly<{ kind: "eat"; meal: MealId }>
  | Readonly<{ kind: "rest" }>
  | Readonly<{ kind: "breakfast"; does: AtBreakfast }>
  | Readonly<{ kind: "openShop" }>
  /** A blue heart of theirs is broken, and who mends it is here. */
  | Readonly<{ kind: "mend"; who: RescuedId; can: boolean }>
  /** The room whose key they carry is for somebody who lives here, or isn't ready for that. */
  | Readonly<{ kind: "giveRoom"; who: RescuedId; room: string; can: boolean }>
  /** This guest would buy what the player has, and what is in the chest. */
  | Readonly<{ kind: "sell"; guest: string }>
  /** What has to do with what the day brought: see events/. */
  | Readonly<{ kind: "event"; act: EventAct }>

const tiles = (many: number, { unitsPerTile }: Config) => many * unitsPerTile
/** How near one has to be, in tiles: to who speaks, and to a thing. */
const TALKS = 1.9
const REACH = 1.3
/** What there is a place for in the larder. */
const IN_LARDER: readonly LootId[] = ["food", "water"]
/** Who goes so far away has heard enough. */
const LEAVES = 3.2
/** Who has checked somebody out may stand further off, with the desk between them. */
const LEAVES_DESK = 5

const isBeside = (
  world: World,
  one: Place,
  other: Place,
  far: number,
  config: Config,
) =>
  farBetween(one, other) <= tiles(far, config) &&
  findRoom(world, one) === findRoom(world, other)

/** Where somebody is who has something to say. */
export const placeOfTalker = (
  { guests, town }: Pick<WholeState, "guests" | "town">,
  who: string,
): Place | null =>
  isResident(who)
    ? (town?.residents[who]?.place ?? null)
    : (guests.find(({ id }) => id === who)?.place ?? null)

/** What somebody would say to this player now, and whether it is news to them. */
export const lineFor = (
  world: World,
  state: WholeState,
  who: string,
  playerId: string,
  config: Config,
): Readonly<{ line: LineId; isNews: boolean }> | null => {
  const news = (line: LineId) => ({ line, isNews: true })
  const old = (line: LineId) => ({ line, isNews: false })
  const town = state.town!
  const { teller, residents, heard } = town
  if (who === teller) return news("tellerTells")
  const one = isResident(who) ? residents[who] : undefined
  if (!one || !isResident(who) || sleeps(world, state, who, config)) return null
  const { thanks, tells } = RESIDENTS[who]
  if (!one.thanked.includes(playerId)) return news(thanks)
  const { hears } = lineOf(tells)
  // Of nobody who is home already
  const isToTell =
    hears && !heard.includes(hears) && !Object.hasOwn(residents, hears)
  if (isToTell) return news(tells)
  const serves = servesNow(state, who, config)
  if (serves && town.people[playerId].blue === undefined)
    return news(serves.gives)
  // What they lack is said before what they wish for.
  const story = storyOf(who)
  const said =
    story && lackOf(state, who) === null ? storyLineOf(town, story) : null
  return said ?? old(asTheyDo(world, state, who, config))
}

/**
 * Whether E is for something else that is in reach, before somebody who lives here and stands at this
 * place: a door or a thing always, and a guest who is nearer.
 */
const isForOther = (
  world: World,
  state: WholeState,
  player: Player,
  at: Place,
  config: Config,
): boolean => {
  const { tap } = interactionsOf(world, state, player, config)
  if (!tap || tap.kind === "greet") return false
  // The door that they came in by, which E would shut from afar.
  if (tap.kind === "door" && tap.isFar) return false
  const guest = tap.kind === "talk" && placeOfTalker(state, tap.guest)
  return (
    !guest || farBetween(guest, player.place) < farBetween(at, player.place)
  )
}

/** Whom of those who live here the key is for that a player has in hand, and whether they can have its room. */
const roomFor = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): Extract<Act, { kind: "giveRoom" }> | null => {
  const { id, place } = player
  const rooms = keysCarriedBy(state.keys, id)
  if (rooms.length === 0) return null
  const near = residentsIn(state.town!).find(
    ([who, one]) =>
      roomOf(state, who) === undefined &&
      one.thanked.includes(id) &&
      isBeside(world, one.place, place, TALKS, config),
  )
  if (!near) return null
  const [who, one] = near
  if (isForOther(world, state, player, one.place, config)) return null
  const ready = rooms.find((each) => isReadyToGive(world, state, each))
  return {
    ...{ kind: "giveRoom", who, room: ready ?? rooms[0] },
    can: ready !== undefined,
  }
}

/** What it costs, and whether that is there. */
export const canBuy = (
  state: Pick<WholeState, "town"> & Parameters<typeof moneyOf>[0],
  ware: WareId,
): boolean => {
  const { price, needs } = WARES[ware]
  const { town } = state
  return (
    moneyOf(state) >= price &&
    town !== undefined &&
    innHas(town, "wood") >= needs.wood &&
    innHas(town, "metal") >= needs.metal
  )
}

/** Where each ware hangs that the inn could have next. */
export const waresAt = (
  world: World,
  config: Config,
  owns: readonly WareId[] = [],
): readonly Readonly<{ ware: WareId; place: Place }>[] => {
  const places = besideDoor(world, config)
  return WARE_ROWS.flatMap((row, i) => {
    const ware = row.find((each) => !owns.includes(each))
    return ware && places[i] ? [{ ware, place: places[i] }] : []
  })
}

/** Something good on the tray they have in hand, that they haven't had yet. */
const mealInHand = (state: WholeState, { id }: Player): MealId | null => {
  const tray = trayOf(state, id)?.[1]
  const had = state.town?.meals[id] ?? []
  if (!tray || tray.used) return null
  return (
    (Object.keys(MEALS) as MealId[]).find(
      (meal) => tray[meal] === "good" && !had.includes(meal),
    ) ?? null
  )
}

const canRest = (
  world: World,
  state: WholeState,
  { place }: Player,
  config: Config,
) => {
  const minute = minutesIntoDay(timeOf(state, config), config)
  return (
    minute >= config.bedtime.wakeAt + 20 &&
    minute < DAY.rests &&
    besideBeds(world).some((bed) => isBeside(world, bed, place, REACH, config))
  )
}

/** What the one beside them who lives here can do for a player at work: mend something, or make it. */
const workFor = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): Act | null => {
  const { id, place } = player
  const { owns, people } = state.town!
  const near = residentsIn(state.town!).find(
    ([who, one]) =>
      isBeside(world, one.place, place, TALKS, config) &&
      servesNow(state, who, config),
  )
  if (!near) return null
  const [who, one] = near
  if (isForOther(world, state, player, one.place, config)) return null
  const { blue } = people[id]
  if (blue !== undefined && blue < blueWith(owns))
    return { kind: "mend", who, can: moneyOf(state) >= mendsFor(state.town!) }
  const ware = wareOf(world, state, who, config)
  return ware ? { kind: "buy", ware, can: canBuy(state, ware) } : null
}

/** What E does for a player that has to do with the town, or null if it is as ever. */
export const actOf = (
  world: World,
  state: WholeState,
  player: Player,
  config: Config,
): Act | null => {
  const { town } = state
  if (
    !town ||
    isOut(state, player.id) ||
    player.inBed !== undefined ||
    player.talk ||
    player.page
  )
    return null
  const { id, place } = player
  if (town.looks?.[id]) return null
  if (town.talks[id]) return { kind: "goOn" }
  // What an event has them hear goes on before anything else, as any talk does.
  const event = eventActOf(world, state, player, config)
  if (event?.does === "goOn") return { kind: "event", act: event }
  // Then what a guest has asked for, before all else that they may want of one, or one of them
  const gives = favorActOf(world, state, player, config)
  if (gives) return { kind: "give", what: gives }
  const gift = storyGiftOf(world, state, player, config)
  if (gift) return { kind: "giveStory", gift }
  const regular = regularTalkOf(world, state, player, config)
  const at = regular && placeOfTalker(state, regular.who)
  if (at && !isForOther(world, state, player, at, config))
    return { kind: "talk", ...regular }
  if (event?.isNews) return { kind: "event", act: event }
  const room = roomFor(world, state, player, config)
  if (room?.can) return room
  const near = [...residentsIn(town).map(([id]) => id), town.teller]
    .filter((who) => who !== undefined)
    .map((who) => ({ who, at: placeOfTalker(state, who) }))
    .filter(({ at }) => at && isBeside(world, at, place, TALKS, config))
    .toSorted(
      (one, other) => farBetween(one.at!, place) - farBetween(other.at!, place),
    )
    .flatMap(({ who }) => {
      const said = lineFor(world, state, who, id, config)
      return said ? [{ who, ...said }] : []
    })
  const news = near.find(({ isNews }) => isNews)
  if (news) return { kind: "talk", who: news.who, line: news.line }
  const wanted = town.carries.includes(id)
    ? town.bread?.wanted.find(({ guest }) => {
        const at = placeOfTalker(state, guest)
        return at && isBeside(world, at, place, TALKS, config)
      })
    : undefined
  if (wanted) return { kind: "giveBread", guest: wanted.guest }
  if (
    packAtHome(town, id).some(({ what }) => IN_LARDER.includes(what)) &&
    isAtLarder(world, place, config)
  )
    return { kind: "putDown" }
  const does = breakfastActOf(world, state, player, config)
  if (does) return { kind: "breakfast", does }
  const bakery = bakesAt(world, config)
  if (
    (town.bread?.loaves ?? 0) > 0 &&
    !town.carries.includes(id) &&
    bakery &&
    isBeside(world, bakery, place, TALKS, config)
  )
    return { kind: "takeBread" }
  const ware = waresAt(world, config, town.owns)
    .filter((each) => isBeside(world, each.place, place, REACH, config))
    .toSorted(
      (one, other) =>
        farBetween(one.place, place) - farBetween(other.place, place),
    )[0]?.ware
  if (ware) return { kind: "buy", ware, can: canBuy(state, ware) }
  if (isAtGenerator(world, place, config))
    return { kind: "refuel", lacks: lacksFor(town, id) }
  if (room) return room
  const work = workFor(world, state, player, config)
  if (work) return work
  const { tap, hold } = interactionsOf(world, state, player, config)
  const [old] = near
  // It would shut the door that they came in by, from afar: only with nothing else to do.
  const isShutting = tap?.kind === "door" && tap.isFar === true
  // Whatever else there is to do comes first, but for a good day that is wished to somebody.
  const isBusy = hold || (tap && tap.kind !== "greet")
  const buyer =
    isBusy || !hasAnyToSell(town, id)
      ? null
      : buyerFor(world, state, player, config)
  const sells: Act | null = buyer ? { kind: "sell", guest: buyer } : null
  // A good day is wished to who has nothing else to say.
  const says = event?.does === "talk" ? event.who : old?.who
  const isGreeting = tap?.kind === "greet" && tap.guest === says
  if (isShutting && isAtChest(world, place, config))
    return { kind: "openChest" }
  if (tap && !isGreeting) return event ? null : sells
  if (event) return { kind: "event", act: event }
  if (old) return { kind: "talk", who: old.who, line: old.line }
  // Before a loose board too: that can be mended from beside the chest.
  if (isAtChest(world, place, config)) return { kind: "openChest" }
  const meal = mealInHand(state, player)
  if (meal) return { kind: "eat", meal }
  if (canRest(world, state, player, config)) return { kind: "rest" }
  return canOpenShop(world, state, player, config)
    ? { kind: "openShop" }
    : sells
}

export const hearing = (town: Town, hears: HeardId | undefined): Town =>
  hears === undefined || town.heard.includes(hears)
    ? town
    : { ...town, heard: [...town.heard, hears] }

/** The town with so many whole blue hearts for a player. */
const withBlue = (town: Town, id: string, blue: number): Town => ({
  ...town,
  people: { ...town.people, [id]: { ...town.people[id], blue } },
})

/** What comes of it once somebody begins to say this. */
const saying = (
  state: WholeState,
  town: Town,
  { who, line }: Pick<Talk, "who" | "line">,
  playerId: string,
): WholeState => {
  const next = hearing(town, lineOf(line).hears)
  const one = isResident(who) ? next.residents[who] : undefined
  if (one && isResident(who) && line === RESIDENTS[who].thanks)
    return {
      ...state,
      town: withResident(next, who, {
        ...{ ...one, thanked: [...one.thanked, playerId] },
      }),
    }
  if (isResident(who) && line === RESIDENTS[who].serves?.gives)
    return { ...state, town: withBlue(next, playerId, blueWith(next.owns)) }
  switch (line) {
    case "tellerTells": {
      const { teller: _, ...rest } = next
      void _
      return { ...state, town: rest }
    }
    default:
      return { ...state, town: next }
  }
}

const without = <T>(
  all: Readonly<Record<string, T>>,
  id: string,
): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(all).filter(([each]) => each !== id))

/** The state once a player has pressed E for this. */
export const doAct = (
  world: World,
  state: WholeState,
  playerId: string,
  act: Act,
  config: Config,
): WholeState => {
  const { town } = state
  if (!town) return state
  const day = dayOf(timeOf(state, config), config)
  switch (act.kind) {
    case "talk": {
      const { who, line } = act
      const said = saying(state, town, act, playerId)
      const talks = {
        ...said.town!.talks,
        [playerId]: { who, line, page: 0 },
      }
      return { ...said, town: { ...said.town!, talks } }
    }
    case "goOn": {
      const talk = town.talks[playerId]
      const isOver = talk.page + 1 >= lineOf(talk.line).pages
      const talks = isOver
        ? without(town.talks, playerId)
        : { ...town.talks, [playerId]: { ...talk, page: talk.page + 1 } }
      const next = { ...state, town: { ...town, talks } }
      if (!isOver) return next
      return { ...next, town: storyHeard(next, talk.line, playerId, config) }
    }
    case "buy": {
      if (!canBuy(state, act.ware)) return state
      const { price, needs } = WARES[act.ware]
      let left = town
      for (const each of ["wood", "metal"] as const)
        for (let i = 0; i < needs[each]; i += 1)
          left = takenOut(left, each) ?? left
      const owns = [...town.owns, act.ware]
      // Another blue heart comes whole. Who is out gets theirs as they come home: see leaving.ts.
      const more = blueWith(owns) - blueWith(town.owns)
      const people = Object.fromEntries(
        Object.entries(town.people).map(([id, each]) => [
          id,
          more > 0 && each.blue !== undefined && each.at === "inn"
            ? { ...each, blue: each.blue + more }
            : each,
        ]),
      )
      return {
        ...withCost(state, price),
        town: { ...left, owns, ...(more > 0 && { people }) },
      }
    }
    case "mend": {
      const { who, can } = act
      const { serves } = RESIDENTS[who]
      if (!can || !serves) return state
      const mended = withBlue(town, playerId, town.people[playerId].blue! + 1)
      const talk = { who, line: serves.mends, page: 0 }
      return {
        ...withCost(state, mendsFor(town)),
        town: { ...mended, talks: { ...town.talks, [playerId]: talk } },
      }
    }
    case "event":
      return doEventAct(world, state, playerId, act.act, config)
    case "refuel":
      return refuel(state, playerId, config)
    case "breakfast":
      return doBreakfast(state, playerId, act.does, config)
    case "give":
      return giveFavor(state, playerId)
    case "giveStory":
      return giveStory(state, playerId, act.gift, config)
    case "openChest":
      return opened(state, playerId)
    case "putDown":
      return { ...state, town: putDown(town, playerId, IN_LARDER) }
    case "sell": {
      const { guest } = act
      const tap = { kind: "greet", guest } as const
      const players = state.players.map((each) =>
        each.id === playerId ? greet(state, each, tap, config) : each,
      )
      return opened({ ...state, players }, playerId, guest)
    }
    case "takeBread": {
      const { bread } = town
      if (!bread || bread.loaves === 0) return state
      return {
        ...state,
        town: {
          ...town,
          bread: { ...bread, loaves: bread.loaves - 1 },
          carries: [...town.carries, playerId],
        },
      }
    }
    case "giveBread": {
      const { bread } = town
      const isWanted = bread?.wanted.some(({ guest }) => guest === act.guest)
      if (!bread || !isWanted) return state
      return {
        ...state,
        earned: withEarned(
          state,
          bread.coffee ? BREAD.withCoffee : BREAD.price,
          day,
        ),
        town: {
          ...town,
          carries: town.carries.filter((id) => id !== playerId),
          bread: {
            ...bread,
            wanted: bread.wanted.filter(({ guest }) => guest !== act.guest),
            had: [...bread.had, act.guest],
          },
        },
      }
    }
    case "eat": {
      const held = trayOf(state, playerId)
      if (!held) return state
      const [id, tray] = held
      const { [act.meal]: _, since: __, warm: ___, ...rest } = tray
      void [_, __, ___]
      const had = town.meals[playerId] ?? []
      return {
        ...state,
        trays: { ...state.trays, [id]: { ...rest, used: true } },
        town: {
          ...town,
          meals: { ...town.meals, [playerId]: [...had, act.meal] },
        },
      }
    }
    case "giveRoom": {
      const { who, room, can } = act
      if (!can) return state
      const line = RESIDENTS[who].says.getsRoom
      const talks = { ...town.talks, [playerId]: { who, line, page: 0 } }
      return withRoomFor({ ...state, town: { ...town, talks } }, who, room)
    }
    case "openShop":
      return withShopOpen(state, playerId, config)
    case "rest":
      return town.rests.includes(playerId)
        ? state
        : { ...state, town: { ...town, rests: [...town.rests, playerId] } }
  }
}

/** The talks that go on: not with who has left, or has been left, nor of who has left the game. */
export const talksOn = (
  world: World,
  state: WholeState,
  talks: Town["talks"],
  config: Config,
  inputs: Inputs,
): Town["talks"] => {
  const all = Object.entries(talks)
  const on = all.filter(([id, { who, line }]) => {
    if (inputOf(inputs, id).away === "forGood") return false
    const place = state.players.find((each) => each.id === id)?.place
    const at = placeOfTalker(state, who)
    const far = TOLD_AT_DESK.includes(line) ? LEAVES_DESK : LEAVES
    return place && at && isBeside(world, place, at, far, config)
  })
  return on.length === all.length ? talks : Object.fromEntries(on)
}
