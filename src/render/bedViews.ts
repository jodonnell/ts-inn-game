import { Group, type BufferGeometry } from "three"
import { spotInBed } from "@/src/sim/beds"
import type { GameState } from "@/src/sim/state"
import { roomAt, type Fixture } from "@/src/sim/world"
import { areaOf } from "./areas"
import { makeGuestQuilt, quiltOver } from "./bedding"
import {
  madePillow,
  makeBed,
  sleptInBed,
  stripBed,
  unmadePillow,
  unmakeBed,
} from "./beds"
import type { Condition, conditionOf } from "./condition"
import type { Crowd } from "./crowd"
import { asleepAt, sittingUpAt } from "./guestBed"
import type { Stage } from "./stage"

/*
 * The beds of guests: made or not, stripped, broken, and with people in them.
 */

/** How far a broken one is down at its foot and at one side, as angles. */
const BROKEN = { foot: 0.17, side: -0.09 }

/** How someone is in bed, for the quilt over them, or null for nobody. */
const IN_QUILT = ["asleep", "sittingUp", null] as const
type InQuilt = NonNullable<(typeof IN_QUILT)[number]>
const quiltName = (both: readonly (InQuilt | null)[]) => both.join()

/** Builds every bed, and shows them as they are now. */
export const createBedViews = (
  stage: Stage,
  map: string,
  /** Once it has been shown, it knows who has lain down. */
  { spares, underQuilt }: Pick<Crowd, "spares" | "underQuilt">,
  conditionIn: typeof conditionOf,
) => {
  const { config, roomOf, materialOf, meshOf } = stage
  /** Draws each bed, and each pillow, as it is now. */
  const shown: ((state: GameState) => void)[] = []
  /**
   * What a bed is drawn with while people are in it, its quilt by how the one on
   * its left is, and the one on its right: see `quiltName`. It is made before
   * play, as it would be felt, and is from the corner of the bed, so that all beds
   * of a size share it, in every room.
   */
  const sleptInOf = stage.shared(
    "beds with sleepers",
    () =>
      new Map<
        string,
        Readonly<{
          bed: BufferGeometry
          quilts: ReadonlyMap<string, BufferGeometry>
        }>
      >(),
  )
  const sleptInFor = (
    { width, height }: Fixture,
    look: Readonly<{ lacking: boolean; condition: Condition }>,
  ) => {
    const size = `${width} x ${height}, ${look.lacking}, ${look.condition}`
    const known = sleptInOf.get(size)
    if (known) return known
    const bed = { x: 0, y: 0, width, height }
    const area = areaOf(bed, config)
    const moment = { seconds: 0, isCalm: true }
    const coverOf = (side: number, how: InQuilt) =>
      (how === "asleep"
        ? asleepAt(spotInBed(bed, side), moment, config)
        : sittingUpAt(spotInBed(bed, side), {}, moment, config)
      ).cover
    const plain = makeGuestQuilt(area, look.condition)
    const quilts = new Map(
      IN_QUILT.flatMap((left) =>
        IN_QUILT.flatMap((right) => {
          if (left === null && right === null) return []
          const both = [left, right]
          const covers = (how: InQuilt) =>
            both.flatMap((each, side) =>
              each === how ? [coverOf(side, how)] : [],
            )
          const quilt = quiltOver(
            area,
            covers("asleep"),
            covers("sittingUp"),
            plain,
          )
          return [[quiltName(both), quilt] as const]
        }),
      ),
    )
    const shapes = { bed: sleptInBed(area, look), quilts }
    // So that the graphics card can take in each before any is in use.
    for (const quilt of shapes.quilts.values())
      spares.add(meshOf(quilt, "spare"))
    sleptInOf.set(size, shapes)
    return shapes
  }
  /**
   * A bed, made or not. The first of its room goes without a pillow of its own
   * while that is anywhere else, as the pillow on its floor is from it. A room
   * with two beds would need to say which one the pillow is from.
   */
  const addBed = (fixture: Fixture, pillow?: string) => {
    const { id } = fixture
    const area = areaOf(fixture, config)
    const own = materialOf(map)
    const condition = conditionIn(map).furniture
    const look = { lacking: pillow !== undefined, condition }
    const made = meshOf(makeBed(area, look), `${id}: made`, own)
    const unmade = meshOf(unmakeBed(area, look), `${id}: unmade`, own)
    const bare = meshOf(stripBed(area, look), `${id}: stripped`, own)
    // All of it, to give way together: it turns about where its head stands on the floor.
    const [stand, whole] = [new Group(), new Group()]
    const head = { x: area.x + area.width / 2, z: area.z }
    stand.position.set(head.x, 0, head.z)
    whole.position.set(-head.x, 0, -head.z)
    stand.add(whole)
    roomOf(map).group.add(stand)
    whole.add(made, unmade, bare)
    const slept = sleptInFor(fixture, look)
    const sleptIn = {
      bed: meshOf(slept.bed, `${id}: with sleepers`, own),
      quilt: meshOf(
        slept.quilts.get(quiltName(["asleep", null]))!,
        ...([`${id}: slept in`, own] as const),
      ),
    }
    for (const mesh of Object.values(sleptIn)) {
      mesh.position.set(area.x, 0, area.z)
      whole.add(mesh)
    }
    const middle = fixture.x + fixture.width / 2
    let isSleptIn = false
    shown.push(({ fixtures: states, guests, brokenBed }) => {
      const isBroken = brokenBed?.room === map
      stand.rotation.set(
        isBroken ? BROKEN.foot : 0,
        0,
        isBroken ? BROKEN.side : 0,
      )
      const both: (InQuilt | null)[] = [null, null]
      for (const { id: guest, room, place } of guests) {
        const isHere = room === map && roomAt(stage.world, place) === map
        const how = isHere ? underQuilt(guest) : null
        if (how) both[place.x < middle ? 0 : 1] = how
      }
      isSleptIn = both.some((how) => how !== null)
      if (isSleptIn) sleptIn.quilt.geometry = slept.quilts.get(quiltName(both))!
      sleptIn.bed.visible = sleptIn.quilt.visible = isSleptIn
      const { done, linen } = states[id]
      const isBare = linen === "none"
      made.visible = !isSleptIn && done
      unmade.visible = !isSleptIn && !done && !isBare
      bare.visible = !isSleptIn && isBare
    })
    if (pillow === undefined) return
    const pillows = {
      made: meshOf(madePillow(area), `${id}: pillow, made`, own),
      unmade: meshOf(unmadePillow(area), `${id}: pillow, unmade`, own),
    }
    whole.add(pillows.made, pillows.unmade)
    shown.push(({ fixtures: states, litter }) => {
      const isBack = litter[pillow].kind === "putAway"
      const { done, linen } = states[id]
      const isStraight = isSleptIn || done || linen === "none"
      pillows.made.visible = isBack && isStraight
      pillows.unmade.visible = isBack && !isStraight
    })
  }
  const { litter, fixtures } = stage.world.rooms[map]
  const pillow = litter.find(({ kind }) => kind === "pillow")?.id
  fixtures
    .filter(({ type }) => type === "bed")
    .forEach((bed, index) => {
      addBed(bed, index === 0 ? pillow : undefined)
    })

  return (state: GameState) => shown.forEach((showBed) => showBed(state))
}
