import type { Group, Material } from "three"
import type { GameState } from "@/src/sim/state"
import { createBedViews } from "./bedViews"
import { createBeddingViews } from "./bedding"
import { createBoughtMatView } from "./boughtMat"
import { createBuildingSites } from "./buildingSite"
import { createCertificateView } from "./certificate"
import { createClockViews } from "./clocks"
import { createCoinsView } from "./coins"
import type { conditionOf } from "./condition"
import type { Crowd } from "./crowd"
import { createBellView, type IsRung } from "./deskBell"
import { createPhoneView } from "./deskPhone"
import { createDoorBoardViews } from "./doorBoards"
import { createDoorSignViews, type DoorCards } from "./doorSignViews"
import { createFixtureViews } from "./fixtureViews"
import { createFloodView } from "./flood"
import type { Frame } from "./frame"
import { createGeyserView } from "./geyser"
import { createGlintView, type createGlintLook } from "./glint"
import type { GoalMarks } from "./goals"
import { hangFuseBox } from "./innLight"
import { createJunkView } from "./junk"
import {
  createKeyRacks,
  createKeyView,
  hooksIn,
  type RoomNames,
} from "./keyViews"
import { createBarView } from "./barView"
import { createKitchenView } from "./kitchen"
import type { InnLights } from "./lights"
import { createLockViews } from "./lockView"
import type { createLooseThings } from "./looseThings"
import { createRoomMouse } from "./mice"
import { hangNeonSign } from "./neonSign"
import type { createProps } from "./props"
import { createSeeThrough } from "./seeThrough"
import type { createShine } from "./shine"
import { createShowerViews } from "./showers"
import { workedOut, type Stage } from "./stage"
import { createStoryBoardView, createStoryCardView } from "./storyBoard"
import { createStuckBellView } from "./stuckBell"
import { createStuckDoorView } from "./stuckDoor"
import { createUpgradeViews } from "./upgrades"
import { createMachineViews } from "./washing"

/*
 * All that is seen in one room, or belongs to it, and can change: its beds and bins, what
 * hangs on its doors, its key. The inn has these for each of its rooms, so that rooms can be
 * added to it in the middle of a game.
 */

/** What all rooms have in common, and what goes about in them. */
export type Whole = Readonly<{
  crowd: Crowd
  props: ReturnType<typeof createProps>
  lights: InnLights
  shine: ReturnType<typeof createShine>
  glints: ReturnType<typeof createGlintLook>
  looseThings: ReturnType<typeof createLooseThings>
  goalMarks: GoalMarks
  /** Makes one for a person or an animal. */
  personMaterial: () => Material
  /** Whether the rack in a room is drawn that the key of a guest room hangs on. */
  isRackSeen: (map: string, room: string) => boolean
  conditionIn: typeof conditionOf
  isBellRung: IsRung
  roomNames: RoomNames
  doorCards: DoorCards
}>

/** What is shown in every picture that is drawn. */
export type Moment = Readonly<{
  frame: Frame
  /** Who it is drawn for */
  playerId: string
  /** The state with those in it who are only there to be drawn. */
  drawn: GameState
  /** The rooms in view, and the one that the player is in. */
  shown: readonly string[]
  own: string
  seconds: number
  isCalm: boolean
}>

/**
 * Builds all of that for a room whose walls are there. It is done in several goes, for what
 * builds it in the middle of a game to spread them.
 */
export function* roomViewsOf(
  stage: Stage,
  map: string,
  whole: Whole,
  /** For what nothing may be using yet. */
  spares: Group,
) {
  const { crowd, shine, lights, conditionIn, doorCards } = whole
  const { config, roomOf } = stage
  const isGuestRoom = Object.hasOwn(stage.world.guestRooms, map)
  const hooksNow = workedOut(stage, (world) =>
    hooksIn({ world, config }, whole.roomNames),
  )
  const hooks = hooksNow()
  const hook = hooks.find(({ room }) => room === map)
  const { standingDoors, makeMaterial } = roomOf(map)

  const showBeds = createBedViews(stage, map, crowd, conditionIn)
  yield
  const showFixtures = createFixtureViews(
    ...([stage, map, whole.props.makeLaptop] as const),
    ...([crowd.isWorking, conditionIn] as const),
  )
  yield
  const showShowers = createShowerViews(stage, map)
  const showBell = createBellView(stage, map, whole.isBellRung)
  const showCoins = createCoinsView(stage, map)
  const showPhone = createPhoneView(stage, map, crowd.handsetOf)
  const showStuckBell = createStuckBellView(stage, map)
  yield
  const machines = createMachineViews(stage, map)
  const kitchen = createKitchenView(stage, map)
  yield
  const bar = createBarView(stage, map, crowd)
  yield
  const junk = createJunkView(stage, map)
  yield
  const showTime = createClockViews(stage, map)
  const showBedding = createBeddingViews(stage, map)
  yield
  const loose = whole.looseThings.ofRoom(stage, map, hook)
  for (const shape of loose.spares) spares.add(stage.meshOf(shape, "spare"))
  yield
  const racks = yield* createKeyRacks(stage, map, hooks, doorCards.reserved)
  const showCards = yield* createDoorSignViews(
    ...([stage, map, hooksNow, doorCards, spares] as const),
  )
  yield
  const showDoorBoards = createDoorBoardViews(stage, map)
  const showSites = createBuildingSites(stage, map, doorCards.opens)
  const showBoughtMat = createBoughtMatView(stage, map)
  const showUpgrades = createUpgradeViews(stage, map)
  const showCertificate = createCertificateView(stage, map)
  const showStoryBoard = createStoryBoardView(stage, map, config)
  const showStoryCard = createStoryCardView(stage, map)
  const showLocks = createLockViews(stage, map)
  const stuckDoor = createStuckDoorView(stage, map)
  yield
  // Now that their signs and boards are on them
  const seeThrough = createSeeThrough(
    ...([
      map,
      [...standingDoors, ...stuckDoor.standing],
      makeMaterial,
    ] as const),
  )
  const showKey =
    hook &&
    createKeyView(
      ...([stage, hook, hooksNow] as const),
      (room) => whole.isRackSeen(hookNow(room).inRoom, room),
      crowd,
    )
  function hookNow(room: string) {
    return hooksNow().find((each) => each.room === room)!
  }
  yield
  const showGlints = createGlintView(stage, map, whole.glints)
  const showGeyser = createGeyserView(stage, map)
  const mouse = isGuestRoom
    ? createRoomMouse(stage, map, whole.personMaterial())
    : undefined
  if (mouse) stage.inn.add(mouse.mesh)
  const flood = isGuestRoom
    ? createFloodView(stage, map, (water) => lights.light(water))
    : undefined
  if (flood) stage.inn.add(flood.group)
  hangNeonSign(stage, map, shine)
  hangFuseBox(stage, map, shine)
  yield
  const marks = whole.goalMarks.ofRoom(stage, map)

  return {
    ...{ loose, marks, seeThrough, junkToSee: stuckDoor.junkToSee },
    isRackSeen: racks.isSeen,
    /** After everyone in it has been shown, as they have some of it in hand. */
    show({ frame, playerId, drawn, shown, own, seconds, isCalm }: Moment) {
      const { current } = frame
      showTime(frame)
      showBell?.(frame, isCalm)
      showCoins?.(frame, isCalm)
      showBedding(frame, isCalm)
      flood?.show(frame, shown, crowd.feet(), isCalm)
      showGeyser?.(frame, shown, isCalm)
      showBeds(drawn)
      showGlints?.(frame, shown, isCalm)
      showFixtures(drawn)
      showShowers(current, seconds, isCalm)
      mouse?.show(frame, shown, seconds, isCalm)
      machines?.show(frame, shown, isCalm)
      kitchen?.show(frame, shown, isCalm)
      bar?.show(frame, shown, isCalm)
      junk?.show(frame, shown, isCalm)
      stuckDoor.show(current)
      showPhone?.(frame, isCalm)
      showStuckBell?.(frame, isCalm)
      showKey?.(frame, own)
      racks.showSigns(current)
      showCards(current, playerId)
      showDoorBoards(current)
      showSites(current)
      showBoughtMat?.(current)
      showUpgrades(current)
      showCertificate?.(current)
      showStoryBoard?.(current)
      showStoryCard?.(current)
      showLocks?.(current)
    },
    /** Frees its materials. Its shapes are freed by who has the scene. */
    dispose() {
      for (const each of [machines, kitchen, bar, junk, mouse, flood])
        each?.dispose()
    },
  }
}
type Views = ReturnType<typeof roomViewsOf>
export type RoomViews =
  Views extends Generator<unknown, infer Done> ? Done : never
