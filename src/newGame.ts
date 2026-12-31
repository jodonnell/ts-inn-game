import type { Broker } from "@/src/shared/net/broker"
import { createPeerTransport } from "@/src/shared/net/peers"
import { createWindowTransport } from "@/src/shared/net/windows"
import { createGameView } from "./render/gameView"
import type { DoorCards } from "./render/innScene"
import { paintAhead } from "@/src/shared/render/patterns"
import { createControls, type Controls } from "./session/controls"
import { createGate, type Gate } from "@/src/shared/session/gate"
import { createGamepad } from "@/src/shared/session/gamepad"
import { HOME_LOOK } from "./game/render/home"
import { LOOKS } from "./game/render/looks"
import { createKeyboard } from "@/src/shared/session/keyboard"
import type { Game as GameOf } from "@/src/shared/session/localGame"
import {
  createMemory,
  type Memory,
  type MusicSetting,
} from "@/src/shared/session/memory"
import { createMenu } from "./session/menu"
import { createMouse } from "@/src/shared/session/mouse"
import type { FriendNews } from "@/src/shared/session/room"
import { PLAYERS, startSeat, type Seat } from "@/src/shared/session/seat"
import {
  createStreetControls,
  type StreetControls,
} from "@/src/outside/town/session/streetControls"
import { createZoom } from "./session/zoom"
import { startRefuge } from "./refugeGame"
import { startSpotter } from "./spotterGame"
import { showPoses } from "./showPoses"
import { isBellRung } from "./sim/bell"
import { firstBarNight } from "./sim/barTryOut"
import { CONFIG } from "./sim/config"
import { chefMorning } from "./sim/chefMorning"
import { garbageMorning } from "./sim/garbageMorning"
import { laterDay } from "./sim/laterDay"
import { MENU_TRIALS, tryMenu } from "./sim/tryMenu"
import { LATER_EVENTS } from "./sim/laterEvents"
import { needsRainOn } from "./sim/pickEvents"
import { gameRules } from "./game/session/rules"
import { innWorld } from "./sim/rooms"
import type { WholeState } from "./game/sim/state"
import { nightInYard, strollInTown } from "./game/sim/tryOut"
import {
  afternoonInTown,
  firstTripInTown,
  nightInTown,
} from "@/src/game/sim/begin"
import { AIR_TRIALS, airInTown } from "@/src/game/sim/airTryOut"
import { FEVER_LATE, lateFever } from "@/src/game/sim/feverTryOut"
import { eventInTown, TOWN_TRIALS } from "@/src/game/sim/events/tryOut"
import { RESIDENT_TRIALS } from "@/src/game/sim/tryResidents"
import { STORE_TRIALS } from "@/src/game/sim/tryStores"
import { SCRUBBER_TRIALS } from "@/src/game/sim/tryScrubber"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { DINNER_TRIALS } from "@/src/game/sim/tryDinner"
import { storeOf } from "@/src/game/sim/storeroom"
import { innOf, streetOf } from "@/src/game/session/apart"
import { withHousemates } from "@/src/game/sim/residents"
import { isOut } from "@/src/game/sim/people"
import {
  asOfMorning,
  atNight,
  minuteOutside,
  openingInTown,
} from "@/src/game/sim/opening"
import { nowOf, strikesOut, withWeather } from "@/src/game/sim/weather"
import { createEventsView } from "@/src/game/render/events"
import { createKeepsakesView } from "@/src/game/render/keepsakes"
import { createFeverView } from "@/src/game/render/fever"
import { benchOf } from "@/src/game/ui/benchHud"
import { stovePanelOf } from "@/src/game/ui/stoveHud"
import { createEventAudio } from "@/src/game/ui/eventAudio"
import { createGeneratorView } from "@/src/game/render/generator"
import { createBreakfastView, withBurdens } from "@/src/game/render/breakfast"
import { createLanternView } from "@/src/game/render/lantern"
import { createDoorstep } from "@/src/game/render/doorstep"
import { createNightLight } from "@/src/game/render/nightLight"
import { createLarderView } from "@/src/game/render/larder"
import { createKeyGuide } from "@/src/game/render/keyGuide"
import { createOpeningGuide } from "@/src/game/render/openingGuide"
import { createOpeningThings } from "@/src/game/render/openingThings"
import {
  asSeenOutside,
  createOpeningLights,
  isSeenOutside,
  lookAtSign,
} from "@/src/game/render/titlePicture"
import { createScrubberView } from "@/src/game/render/scrubber"
import { createBarrelView } from "@/src/game/render/barrel"
import { createStoreShelvesView } from "@/src/game/render/storeShelves"
import { createTrophyView } from "@/src/game/render/trophy"
import { createSkipping, type Skipping } from "@/src/game/session/skipping"
import { mountUi } from "@/src/game/ui"
import { createAirAudio } from "@/src/game/ui/airAudio"
import { createBarrelAudio } from "@/src/game/ui/barrelAudio"
import { createOpeningAudio } from "@/src/game/ui/openingAudio"
import { openingHudOf } from "@/src/game/ui/openingHud"
import type { Notice } from "@/src/game/ui/App"
import { hasOwnWindow } from "@/src/ui/ownWindow"
import type { GameMenuOptions } from "@/src/shared/ui/GameMenu"
import { createGameAudio } from "./ui/gameAudio"
import { createPictures } from "./ui/pictures"
import { createWords } from "./ui/words"
import { localeOf } from "@/src/shared/ui/locale"
import { calledFor } from "./game/ui/fromInn"
import { showYard } from "@/src/outside/town/ui/showYard"

declare global {
  interface Window {
    /** For the browser tests, only with `?e2e`. */
    __newGameTestApi?: { getState: () => WholeState; watch: Game["watch"] }
    /** What a test has a game in the town begin as, for it to start next to what it is about. */
    __newGameTestTown?: (afternoon: WholeState) => WholeState
    /** What introduces two pages of a test, instead of a service outside. */
    __newGameTestBroker?: Broker
  }
}

const searchParams = () => new URLSearchParams(window.location.search)

const isBrowserTest = () =>
  import.meta.env.MODE !== "production" && searchParams().has("e2e")

/** It is missing outside browser tests, for the usual one. */
const testBroker = () =>
  isBrowserTest() ? window.__newGameTestBroker : undefined

/** Vite puts the time in as it builds, see vite.config.ts. */
const timeOfBuild = () => {
  const time: unknown = import.meta.env.VITE_BUILT_AT
  return typeof time === "string" ? new Date(time) : null
}

/** The seat asked for, or null to play alone. */
const seatOf = (text: string | null): Seat | null =>
  text === "1" ? 1 : text === "2" ? 2 : null

/** Window 1 runs the rules for both. */
const roleOf = (seat: Seat) => (seat === 1 ? "host" : "guest")

const newSeed = () => Math.floor(Math.random() * 2 ** 32)

/** What else can be asked for like an event. */
const SET_UP = [
  ...[
    "garbage",
    "bar",
    "chef",
    "yard",
    "town",
    "night",
    "stroll",
    "first-trip",
    "opening",
  ],
]
/** Those that begin next to who lives at the inn, to its wing, to its stores, to its scrubber, or to its dinner. */
const HOME_TRIALS = {
  ...RESIDENT_TRIALS,
  ...WING_TRIALS,
  ...STORE_TRIALS,
  ...SCRUBBER_TRIALS,
  ...DINNER_TRIALS,
}
const isAirTrial = (event: string) => AIR_TRIALS.find((each) => each === event)
/** And in what is built for players, for them to say how it is. */
const FOR_PLAYERS = [
  ...["yard", "town", "night", "stroll", "first-trip", "opening"],
  ...Object.keys({ ...TOWN_TRIALS, ...HOME_TRIALS }),
  ...[...AIR_TRIALS, FEVER_LATE],
]

const isHomeTrial = (event: string): event is keyof typeof HOME_TRIALS =>
  Object.hasOwn(HOME_TRIALS, event)

/** And those that go by weather of their own. */
const WITH_WEATHER = FOR_PLAYERS.filter(
  (event) =>
    !["yard", FEVER_LATE].includes(event) &&
    !(event in { ...TOWN_TRIALS, ...HOME_TRIALS }) &&
    !isAirTrial(event),
)

/** The game there was before the town, which begins without anything of its own. */
const CLASSIC = "classic"

/** What the address asks for to be tried out, or null for the usual game or the classic one. */
const askedEvent = (): string | null => {
  const event = searchParams().get("event")
  if (!event || event === CLASSIC) return null
  const isThere =
    import.meta.env.MODE !== "production" || FOR_PLAYERS.includes(event)
  return isThere ? event : null
}

/**
 * Whether a new game begins without a town, if nothing is to be tried out. Browser tests that ask
 * for nothing do, as most of them are about the inn, but not with `?e2e=town`.
 */
const isClassic = () =>
  searchParams().get("event") === CLASSIC ||
  (isBrowserTest() && searchParams().get("e2e") !== "town")

/** The rules, with how a new game begins that isn't only to try something out. */
const usualRules = () =>
  isClassic()
    ? gameRules
    : {
        ...gameRules,
        begin: (options: Parameters<typeof gameRules.begin>[0]) =>
          openingInTown(innWorld, options),
      }

/** What of the town was asked for besides. */
const askedMap = () =>
  searchParams().get("map") === "old" ? { map: "old" as const } : {}
const askedKitchen = () => ({ hasKitchen: searchParams().has("kitchen") })
/** From 0 to just before 24, also between two whole ones. */
const askedHour = () => {
  const asked = searchParams().get("hour")
  if (asked === null) return {}
  const hour = asked === "" ? NaN : Number(asked)
  if (hour >= 0 && hour < 24) return { hour }
  console.warn(`There is no hour ${asked}, but from 0 to 23`)
  return {}
}
/** What the weather can be asked to be like. */
const WEATHERS: Readonly<Record<string, Parameters<typeof withWeather>[1]>> = {
  ...{ dry: "dry", rain: "rain", storm: "thunderstorm" },
}
/** The weather that is asked for, which only what is outside has. */
const askedWeather = (event: string) => {
  const asked = searchParams().get("weather")
  if (asked === null) return undefined
  const what = Object.hasOwn(WEATHERS, asked) ? WEATHERS[asked] : undefined
  if (what && WITH_WEATHER.includes(event)) return what
  console.warn(
    `No ${event} has the weather ${asked}, but ${WITH_WEATHER.join(", ")} can have ${Object.keys(WEATHERS).join(", ")}`,
  )
  return undefined
}
const stroll = () => {
  const night = Number(searchParams().get("night") ?? NaN)
  return {
    ...{ isQuiet: searchParams().has("quiet"), ...askedMap(), ...askedHour() },
    ...(Number.isInteger(night) && night >= 0 && { night }),
  }
}

/**
 * With `?event=mouse`, and `&day=3` for a day of its own, a development build begins new
 * games shortly before that event of a later day. It is missing otherwise, also for an
 * event that there isn't. The garbage truck is asked for in the same way, though it is in
 * no list, as it comes on set days: `&day` is then the earliest. So is the bar, which is
 * bought, and open then, and the chef at work.
 * `?event=yard` is a fight in place of the inn, also for two: see outside/combat/. And `?event=town`
 * is an inn with a town around it, which one goes out into at night: see outside/town/.
 * `?event=night` is the same, but begins out there. Those can be played in every build.
 * `?event=first-trip` is the first time out there, on which one learns how it goes, for as
 * long as it takes to come in with some fuel.
 * `?event=opening` is a game with a town from its very start, which can be skipped: see
 * opening.ts in src/game/sim. With `?new` alone a game begins so too, and is saved.
 * `?event=classic` is the game there was before, without a town, from its first morning. It is
 * saved in the place of the usual one.
 * `?event=stroll` is a walk through the town, in the same way. With `&quiet` nobody else is
 * about, and `&night=3` is that one of its nights.
 * `?event=town-cold` is a game in the town that begins shortly before a cold night, and so has
 * each event there an address of its own: see list.ts in src/game/sim/events. All rooms are built in it.
 * `?event=town-residents` begins at the inn with the armorer and the baker living there, and
 * `?event=town-armorer` begins out there beside the armorer, just before he is freed, and so does
 * `?event=town-sally` beside Sally. `?event=town-staff` has all whom one can find living at the inn, on a
 * morning with work for each. `?event=town-guns` begins beside the armorer at his desk, with all that he
 * makes to be paid for: see tryResidents.ts in src/game/sim.
 * `?event=town-wing` begins at the way into the wing, half cleared, and `?event=town-wing-open` in
 * its hallway, with some of its rooms open: see tryWing.ts there.
 * `?event=town-shelves` begins at the rack in the storeroom, with a full chest and all that its
 * shelves take: see tryStores.ts there. So does `?event=town-barrel` at the tap of the rain barrel in
 * the manager's room, with all that takes, and `?event=town-barrel-full` in the rain once it is built.
 * `?event=town-scrubber` begins beside the scrubber, with all that makes it better: see tryScrubber.ts there.
 * `?event=town-dinner` begins at the stove on an afternoon with enough for any dinner, and
 * `?event=town-feast` in the lobby shortly before a feast: see tryDinner.ts there.
 * `?event=town-bad-air` begins shortly before the air at the inn gets bad, and `town-no-air`
 * before there is none left. `town-surge` begins shortly before a surge is told of: see airTryOut.ts.
 * `town-fever-late` begins some hours before it is too late for a guest who is ill.
 * Without anything in the address, or with `?event=spotter`, it is the game for two in which one walks and
 * the other watches: see spotterGame.ts. `?new` is the inn, for all of what is said here.
 * `?event=diner` is no game of the inn at all, but one of its own: see refugeGame.ts.
 * With `&hour=10` a night and a stroll begin at that hour of the day, to see what it looks like then.
 * With `&weather=rain`, `storm` or `dry` the town, a night, a first trip and a stroll have that
 * from the start, and for good. Without it a game in the town has its own, and a stroll has rain on
 * its nights 2, 5 and 7.
 * With `&kitchen` the town and a night have an inn whose kitchen is built already.
 * With `&map=old` these three are in the town that there was before.
 * `?event=menu` has a kitchen that makes everything: see tryMenu.ts.
 */
const beginLater = () => {
  const event = askedEvent()
  if (!event) return undefined
  const names = [
    ...[...LATER_EVENTS.map(({ id }) => id), ...MENU_TRIALS],
    ...[...SET_UP, ...Object.keys({ ...TOWN_TRIALS, ...HOME_TRIALS })],
    ...[...AIR_TRIALS, FEVER_LATE],
  ]
  if (!names.includes(event)) {
    console.warn(
      `There is no event ${event}, but there are: ${names.join(", ")}`,
    )
    return undefined
  }
  const asked = searchParams().get("day")
  const day = Number(asked)
  const isDay =
    Number.isInteger(day) &&
    day >= CONFIG.troubles.fromDay &&
    !needsRainOn(LATER_EVENTS, event, day, CONFIG)
  if (asked && !isDay)
    console.warn(
      `No ${event} can come on day ${asked}, so it has its first day`,
    )
  const weather = askedWeather(event)
  const begin = (players: readonly string[]): WholeState => {
    const game = { seed: newSeed(), players }
    const from = asked && isDay ? day : undefined
    const trial = MENU_TRIALS.find((each) => each === event)
    if (trial) return tryMenu(innWorld, game, trial)
    if (event === "garbage") return garbageMorning(innWorld, { ...game, from })
    if (event === "chef") return chefMorning(innWorld, { ...game, from })
    if (event === "yard") return nightInYard(innWorld, game)
    if (event === "stroll")
      return strollInTown(innWorld, { ...game, ...stroll() })
    const airTrial = isAirTrial(event)
    if (event === FEVER_LATE)
      return lateFever(innWorld, { ...game, ...askedMap() })
    if (event === "town" || airTrial || Object.hasOwn(TOWN_TRIALS, event)) {
      const options = { ...game, ...askedMap() }
      const afternoon = airTrial
        ? airInTown(innWorld, { ...options, event: airTrial })
        : event === "town"
          ? afternoonInTown(innWorld, { ...options, ...askedKitchen() })
          : eventInTown(innWorld, { ...options, event: TOWN_TRIALS[event] })
      const change = isBrowserTest() ? window.__newGameTestTown : undefined
      return change?.(afternoon) ?? afternoon
    }
    if (isHomeTrial(event)) {
      const trial = HOME_TRIALS[event](innWorld, { ...game, ...askedMap() })
      const change = isBrowserTest() ? window.__newGameTestTown : undefined
      return change?.(trial) ?? trial
    }
    if (event === "night")
      return nightInTown(innWorld, {
        ...{ ...game, ...askedMap(), ...askedHour(), ...askedKitchen() },
      })
    if (event === "opening") {
      const opening = openingInTown(innWorld, game)
      const begin = isBrowserTest() ? window.__newGameTestTown : undefined
      return begin?.(opening) ?? opening
    }
    if (event === "first-trip") return firstTripInTown(innWorld, game)
    if (event === "bar") return firstBarNight(innWorld, { ...game, from })
    return laterDay(innWorld, { ...game, event, day: from })
  }
  return (players: readonly string[]) => {
    const state = begin(players)
    return weather ? withWeather(state, weather) : state
  }
}

type Game = GameOf<WholeState>

type ShowGameOptions = Readonly<{
  game: Game
  playerId: string
  controls: Controls
  /** The same, and what the player does in a fight: see outside/. */
  fight: StreetControls
  /** The key that skips the opening. */
  skipping: Skipping
  gate: Gate
  /** What it is drawn in. */
  container: HTMLElement
  doorCards: DoorCards
  memory: Memory
  /** Whether it is seen now, and not something else instead. */
  isShown?: () => boolean
  /** Whether nobody else plays it, also not where this player isn't: only then it can stand still. */
  isAlone?: boolean
}>

const showForTest = (game: Game) => {
  if (!isBrowserTest()) return
  window.__newGameTestApi = {
    getState: () => game.getFrame().current,
    watch: game.watch,
  }
}

/** In which language what is written on the signs of a town is. */
const localeNow = () =>
  localeOf(searchParams().get("locale") ?? navigator.language)

/** The same as `showGame` for a fight in the yard. */
const showFight = ({
  game,
  playerId,
  controls,
  fight,
  gate,
  container,
}: ShowGameOptions) => {
  const shown = showYard({
    ...{ looks: LOOKS, home: HOME_LOOK },
    ...{ game, playerId, controls, fight, container },
    ...{ locale: localeNow(), nowOf, strikesOf: strikesOut },
  })
  showForTest(game)
  const isAlone = game.getFrame().current.players.length === 1
  let hasEnded = false
  if (shown) game.start()
  return {
    game,
    playing: null,
    yard: shown?.playing ?? null,
    onOpen(isOpen: boolean) {
      gate.shut(isOpen)
      if (!isAlone || hasEnded) return
      shown?.setQuiet(isOpen)
      if (isOpen) game.stop()
      else game.start()
    },
    music: undefined,
    quiet: () => shown?.setQuiet(true),
    end() {
      hasEnded = true
      game.stop()
      shown?.dispose()
      delete window.__newGameTestApi
    },
  }
}

const isCalmNow = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** What is only drawn so, and no rule knows of. */
const asDrawn = (...[world, state]: Parameters<typeof withHousemates>) =>
  withBurdens(
    withHousemates(world, state.town?.opening ? atNight(world, state) : state),
  )

/** Draws a game, lets it be heard, and starts it, unless it can't be drawn. */
const showGame = ({
  game,
  playerId,
  controls,
  gate,
  container,
  doorCards,
  memory,
  isShown,
  isAlone = game.getFrame().current.players.length === 1,
}: ShowGameOptions) => {
  const pictures = createPictures()
  const zoom = createZoom(controls, isShown)
  const view = createGameView({
    world: innWorld,
    playerId,
    getFrame: game.getFrame,
    stillHere: game.stillHere,
    getZoom: zoom.level,
    ...{ container, doorCards, isShown, withOthers: asDrawn },
    more: [
      ...[createTrophyView, createLarderView, createGeneratorView],
      ...[createStoreShelvesView, createBarrelView],
      ...[createLanternView, createOpeningThings, createOpeningLights],
      ...[createNightLight, createOpeningGuide, createKeyGuide, createDoorstep],
      ...[createBreakfastView, createEventsView, createScrubberView],
      ...[createFeverView, createKeepsakesView],
    ],
    onDraw: pictures.show,
    isBellRung: (last, state) => isBellRung(last, state, CONFIG),
  })
  showForTest(game)
  let hasEnded = false
  const onOpen = (isOpen: boolean) => {
    gate.shut(isOpen)
    if (!isAlone || hasEnded) return
    if (!isOpen) return game.start()
    game.stop()
    audio?.quiet()
  }
  // A game that can't be drawn doesn't run, so it loads no sounds either.
  const audio =
    view &&
    createGameAudio({
      ...{ world: innWorld, playerId, watch: game.watch },
      ...{ setting: memory.music() },
    })
  // Last. Anything that must see the game's first state, like the bell, has to
  // call `game.watch` above, and not in a React effect: that may run later.
  if (view) game.start()

  return {
    game,
    /** What the UI goes by, or null if the game can't be drawn. */
    playing: view && {
      ...{ world: innWorld, playerId, pictures, controls },
      ...{ play: audio?.play, cut: audio?.cut },
    },
    yard: null,
    /** For the menu over it. */
    onOpen,
    music: audio?.hasMusic
      ? {
          setting: memory.music,
          set(setting: MusicSetting) {
            memory.keepMusic(setting)
            audio.setVolume(setting)
          },
        }
      : undefined,
    quiet: audio?.quiet,
    end() {
      hasEnded = true
      game.stop()
      audio?.dispose()
      view?.dispose()
      zoom.dispose()
      delete window.__newGameTestApi
    },
  }
}

/**
 * The same for an inn with a town around it: both are built at once, and whichever of them
 * the players are in is shown. `onSwap` is told each time that changes.
 */
const showTown = (
  options: ShowGameOptions & Readonly<{ onSwap: () => void }>,
) => {
  const { game, playerId, controls, fight, container, onSwap } = options
  const isOutIn = (state: WholeState) => isOut(state, playerId)
  const isOutNow = () => isOutIn(game.getFrame().current)
  /** The game as it is in one of the two places. */
  const placed = (seen: (state: WholeState) => WholeState): Game => ({
    ...game,
    getFrame() {
      const { previous, current, ...rest } = game.getFrame()
      return { ...rest, previous: seen(previous), current: seen(current) }
    },
  })
  const asInInn = innOf(playerId)
  const leaveOpening = options.skipping.offer(
    () => game.getFrame().current.town?.opening !== undefined,
  )
  const [innStage, streetStage] = [0, 1].map(() => {
    const stage = document.createElement("div")
    container.append(stage)
    return stage
  })
  // The inn hears nothing of the street, and begins only once that is ready too.
  let isReady = false
  const indoors: Game = {
    ...placed(asInInn),
    watch: (listener) =>
      game.watch((state) => {
        if (!isOutIn(state)) listener(asOfMorning(asInInn(state)))
      }),
    start() {
      if (isReady) game.start()
    },
  }
  /** Whether the outside is drawn, also for the title, for which nobody has to be there. */
  const isOutDrawn = (state: WholeState) =>
    isOutIn(state) || isSeenOutside(state)
  const isShown = () => !isOutDrawn(game.getFrame().current)
  const leaveHome = fight.atHome(() => {
    const now = game.getFrame().current
    const { town, players } = now
    if (!town || isOutIn(now)) return null
    const makes =
      benchOf(innWorld, now, playerId)?.offers ??
      stovePanelOf(now, playerId)?.offers
    if (makes) return { id: playerId, makes }
    const look = town.looks?.[playerId]
    const all = players.map(({ id }) => id)
    return {
      ...{ id: playerId, chest: look ? storeOf(town, all) : null },
      sells: look?.buyer !== undefined,
    }
  })
  const isAlone = game.getFrame().current.players.length === 1
  const inn = showGame({
    ...{ ...options, game: indoors, container: innStage, isShown, isAlone },
  })
  const events = inn.playing && createEventAudio(innWorld, playerId)
  const unhear = events ? game.watch(events.follow) : () => {}
  const air = inn.playing && createAirAudio(innWorld, playerId)
  const unhum = air ? game.watch(air.follow) : () => {}
  const drops = inn.playing && createBarrelAudio(innWorld, playerId)
  const undrip = drops ? game.watch(drops.follow) : () => {}
  const inStreet = streetOf(playerId)
  const street =
    inn.playing &&
    showYard({
      ...{ looks: LOOKS, home: HOME_LOOK },
      ...{
        game: placed((state) =>
          state.town?.opening?.at === "title"
            ? asSeenOutside(state)
            : inStreet(state),
        ),
        playerId,
        controls,
        fight,
      },
      container: streetStage,
      ...{ locale: localeNow(), minuteOf: minuteOutside },
      nowOf: (state, alpha) => nowOf(asOfMorning(state), alpha),
      strikesOf: (state) => strikesOut(asOfMorning(state)),
      postcardOf: (_, alpha) =>
        lookAtSign(game.getFrame().current, alpha, isCalmNow()),
      calledFor: () => calledFor(game.getFrame().current, playerId),
      forStreet: game.getFrame().current.players.map(({ id }) => id),
      musicSetting: options.memory.music(),
    })
  /**
   * Whether the street is shown. What is drawn may be behind that for a moment, for who has
   * joined, so what the UI goes by is this.
   */
  let was: boolean | null = null
  const unwatch = game.watch((state) => {
    const isDrawn = isOutDrawn(state)
    innStage.hidden = isDrawn
    streetStage.hidden = !isDrawn
    const isNow = isOutIn(state)
    if (isNow === was) return
    const isFirst = was === null
    was = isNow
    street?.setShown(isNow)
    if (isNow) inn.quiet?.()
    if (!isFirst) onSwap()
  })
  const openingAudio =
    inn.playing && game.getFrame().current.town?.opening
      ? createOpeningAudio(innWorld, playerId)
      : null
  const unwatchOpening = openingAudio && game.watch(openingAudio.follow)
  showForTest(game)
  isReady = true
  if (street) game.start()
  return {
    ...inn,
    game,
    get playing() {
      return street && !was ? inn.playing : null
    },
    get yard() {
      return was ? (street?.playing ?? null) : null
    },
    /** One choice for the music of both places. */
    music: inn.music && {
      ...inn.music,
      set(setting: MusicSetting) {
        inn.music?.set(setting)
        street?.setMusic(setting)
      },
    },
    onCount: street?.onCount,
    opening: {
      watch: game.watch,
      now: () => openingHudOf(innWorld, game.getFrame().current, playerId),
      held: options.skipping.share,
    },
    onOpen(isOpen: boolean) {
      inn.onOpen(isOpen)
      if (isOpen && isAlone) air?.quiet()
      if (isOutNow() && isAlone) street?.setQuiet(isOpen)
    },
    quiet() {
      inn.quiet?.()
      air?.quiet()
      street?.setQuiet(true)
    },
    end() {
      unwatch()
      unhear()
      events?.dispose()
      unhum()
      air?.dispose()
      undrip()
      drops?.dispose()
      unwatchOpening?.()
      openingAudio?.dispose()
      leaveHome()
      leaveOpening()
      inn.end()
      street?.dispose()
      innStage.remove()
      streetStage.remove()
    },
  }
}

/**
 * Whether the inn is asked for: with `?new`, or `?old` as in older links, by anything of its own to
 * try out, or by a friend's link to a room of theirs.
 */
const isInnAsked = () => {
  const asked = searchParams()
  const event = asked.get("event")
  return (
    ["new", "old"].some((each) => asked.has(each)) ||
    (event !== null && event !== "spotter") ||
    window.location.hash.startsWith("#room=")
  )
}

/**
 * Starts the game in this window: the one of spotterGame.ts, unless another is asked for.
 * Returns a function that ends it.
 */
export const startGame = (reload = () => window.location.reload()) => {
  const poses = searchParams().get("poses")
  if (poses !== null) return showPoses(Number(poses) || 1)
  if (searchParams().get("event") === "diner")
    return startRefuge(reload, isBrowserTest())
  if (!isInnAsked() || searchParams().get("event") === "spotter")
    return startSpotter(reload, isBrowserTest())
  const controls = createControls([
    createKeyboard(),
    createMouse(),
    createGamepad(),
  ])
  const fight = createStreetControls(controls)
  const skipping = createSkipping(fight)
  const gate = createGate(skipping)
  const memory = createMemory()
  paintAhead()
  const stage = document.createElement("div")
  const root = document.createElement("div")
  document.body.append(stage, root)
  const onQuit = hasOwnWindow() ? () => window.close() : null
  const locale = localeNow()
  const words = createWords(locale)
  const doorCards = words.doorCards()
  const ui = mountUi(root, { locale, playing: null, notice: null })
  let shown: ReturnType<
    typeof showGame | typeof showFight | typeof showTown
  > | null = null

  type Shown = Readonly<{
    seat: Seat
    game: Game | null
    notice: Notice | null
    friend?: string | null
    news?: FriendNews | null
    onLeave?: (() => void) | null
    menu: Omit<GameMenuOptions, "onOpen" | "music">
  }>
  let last: Shown | null = null
  /** Shows this game, if there is one, instead of the one before. */
  const show = (next: Shown) => {
    const { seat, game, notice, friend, news, onLeave, menu } = next
    last = next
    if (game !== (shown?.game ?? null)) {
      shown?.end()
      const { town, yard }: Partial<WholeState> = game?.getFrame().current ?? {}
      const showIt = town ? showTown : yard ? showFight : showGame
      shown =
        game &&
        showIt({
          ...{ game, playerId: PLAYERS[seat], controls, fight, gate },
          ...{ skipping, container: stage, doorCards, memory },
          // It may already do so while it begins, and what is shown is read after that.
          onSwap: () => last && last.game === shown?.game && show(last),
        })
    }
    if (notice?.kind === "lost") shown?.quiet?.()
    const more = shown && {
      ...{ friend, news },
      menu: { ...menu, onOpen: shown.onOpen, music: shown.music },
    }
    const playing = shown?.playing ? { ...shown.playing, ...more! } : null
    const yard = shown?.yard ? { ...shown.yard, ...more! } : null
    const cannotDraw = shown && !playing && !yard
    ui.update({
      ...{ locale, playing, yard, onLeave },
      onCount: shown && "onCount" in shown ? shown.onCount : undefined,
      pocket: fight.pocket,
      opening: shown && "opening" in shown ? shown.opening : undefined,
      notice: cannotDraw ? { kind: "needsWebGL" } : notice,
    })
  }

  const rules = usualRules()
  /** Whether there is a game without a seat, and it is saved. */
  let isSaved = false
  const menu = createMenu({
    ...{
      rules,
      controls: gate.game,
      seed: newSeed,
      memory,
      reload,
    },
    begin: beginLater(),
    isForTwo: FOR_PLAYERS.includes(askedEvent() ?? ""),
    openTransport: (code) =>
      createPeerTransport({ code, broker: testBroker() }),
    onChange(view) {
      isSaved = view.kind === "playing" && view.isSaved
      if (view.kind === "playing") {
        const { friend, isLost, seat } = view
        const isAlone = friend === null
        const role = isAlone ? "alone" : roleOf(seat)
        const onLeave = isAlone ? null : menu.goToMain
        return show({
          ...{ ...view, menu: { role, isSaved, onLeave: menu.goToMain } },
          notice: isLost ? { kind: "lost" } : null,
          onLeave,
        })
      }
      shown?.end()
      shown = null
      const start = { view, menu, controls, builtAt: timeOfBuild(), onQuit }
      ui.update({ locale, playing: null, yard: null, notice: null, start })
    },
  })
  /** Plays with another window of this browser. Returns a function that leaves. */
  const playTogether = (seat: Seat) =>
    startSeat({
      rules,
      seat,
      seed: newSeed,
      begin: beginLater(),
      controls: gate.game,
      openTransport: createWindowTransport,
      onChange({ status, game }) {
        const notices: Record<typeof status, Notice | null> = {
          taken: { kind: "taken", seat },
          waiting: { kind: "waiting", seat: seat === 1 ? 2 : 1 },
          otherVersion: { kind: "otherVersion" },
          playing: null,
          lost: { kind: "lost" },
        }
        show({
          ...{ seat, game, notice: notices[status] },
          menu: { role: roleOf(seat), onLeave: null },
        })
      },
    })

  const seat = seatOf(searchParams().get("seat"))
  const leaveSeat = seat && playTogether(seat)
  if (!seat) menu.open()

  /**
   * A page the browser kept, and shows again, has lost its link for good. Its
   * game is an old one too, as another page may have gone on with it since. But
   * a game alone that isn't saved is nowhere else, so it goes on.
   */
  const reloadIfKept = ({ persisted }: PageTransitionEvent) => {
    if (persisted && (seat || menu.isOnline() || isSaved)) reload()
  }
  window.addEventListener("pageshow", reloadIfKept)

  return () => {
    window.removeEventListener("pageshow", reloadIfKept)
    leaveSeat?.()
    menu.dispose()
    shown?.end()
    skipping.dispose()
    fight.dispose()
    controls.dispose()
    ui.unmount()
    root.remove()
    stage.remove()
  }
}
