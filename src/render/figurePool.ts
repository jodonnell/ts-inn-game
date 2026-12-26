import { cleanersIn } from "@/src/sim/hiring"
import { isUpToEat } from "@/src/sim/breakfast"
import { Group, type BufferGeometry, type Material, type Object3D } from "three"
import { isInBed, isSleepwalking } from "@/src/sim/beds"
import { isOutInPajamas } from "@/src/sim/smokedOut"
import { type CleanerId, CONFIG } from "@/src/sim/config"
import type { Guest } from "@/src/sim/state"
import { BOB } from "@/src/sim/bob"
import { VISITOR } from "@/src/sim/ending"
import type { Cigarette } from "./cigarette"
import type { Who } from "./doing"
import { createFigure, type Figure } from "@/src/shared/render/figures"
import { placeLaptop, placeUnderArm, type Laptop } from "./laptop"
import { shadeWindowLight } from "./lights"
import { BODY } from "@/src/shared/render/stance"
import { makePeopleShapes } from "./people"
import { putInHand } from "./phone"
import { makeReady, SHADED } from "@/src/shared/render/readyMesh"
import { createTools, type MakeTools, type Tools } from "./tools"

/*
 * The figures that people are drawn with. Whoever leaves gives theirs back for the
 * next one who looks like that, so that none has to be made during play.
 */

/** Makes what a figure is drawn with, and all that it can hold. */
export type MakeProps = Readonly<{
  /** The material that one of them is drawn with. */
  material: () => Material
  tools: MakeTools
  /** A phone, from its middle, with its screen ahead. */
  phone: () => Object3D
  /** A laptop for who works in the lobby, open and shut. */
  laptop: () => Laptop
  /** The notebook of a secret reviewer, from its middle. */
  notebook: () => Object3D
  /** A cup of coffee, from the middle of its underside. */
  cup: () => Object3D
  /** A towel around who comes out of a cold shower. */
  towel: () => Object3D
  /** A cigarette and its smoke, for who smokes. */
  cigarette: () => Cigarette
}>

/** A figure with what it can be seen with, each part only while they use it. */
export type Equipped = Figure &
  Readonly<{
    /** What they can have in their hands, if they are to work. */
    tools?: Tools
    /** The phone of a guest, seen only while they read. */
    phone?: Object3D
    /** Their laptop, seen only while they are down for work. */
    laptop?: Laptop
    /** Their notebook, seen only under the arm of a secret reviewer. */
    notebook?: Object3D
    /** The cup of a guest or of the maid, seen only while there is coffee in it. */
    cup?: Object3D
    /** The towel of a guest, seen only while they are wrapped in it. */
    towel?: Object3D
    cigarette?: Cigarette
  }>

export const createFigurePool = (make: MakeProps) => {
  const shapes = makePeopleShapes()
  /** After those of the managers: guests share their figures, which change clothes. */
  const guestLook = shapes.managers.length
  /** And then that of the maid, of whom there is one. */
  const maidLook = guestLook + 1
  /** And that of who has reserved a room. */
  const visitorLook = maidLook + 1
  /** And that of the handyman. */
  const handymanLook = visitorLook + 1
  /** And that of a plumber: see plumber.ts in src/sim. */
  const plumberLook = handymanLook + 1
  /** And that of the bank's valuer. */
  const valuerLook = plumberLook + 1
  /** And that of the health inspector. */
  const inspectorLook = valuerLook + 1
  /** And those of who cleans a wing each. */
  const cleanerIds = cleanersIn(CONFIG)
  const firstCleaner = inspectorLook + 1
  /** And that of the chef. */
  const chefLook = firstCleaner + cleanerIds.length
  const cleanerOf = (look: number) => cleanerIds[look - firstCleaner]
  const figures: Figure[] = []
  const unused: Equipped[][] = [
    ...shapes.managers,
    ...[null, null, null, null, null, null, null],
    ...[...cleanerIds, null],
  ].map(() => [])
  const spares = new Group()

  const makeFigure = (shape: BufferGeometry) => {
    const figure = createFigure(shape, make.material())
    makeReady(figure.mesh, "spare", SHADED)
    shadeWindowLight(figure.mesh)
    figures.push(figure)
    return figure
  }
  const putAway = (look: number, figure: Equipped) => {
    figure.mesh.name = "spare"
    spares.add(figure.mesh)
    unused[look].push(figure)
  }
  const makeGuest = (shape: BufferGeometry): Equipped => {
    const figure = makeFigure(shape)
    const phone = make.phone()
    putInHand(figure, phone)
    const laptop = make.laptop()
    placeLaptop(figure, laptop)
    const notebook = make.notebook()
    placeUnderArm(figure, notebook)
    const cup = make.cup()
    const towel = make.towel()
    figure.mesh.add(cup)
    towel.position.y = -BODY.hip.y
    figure.body.add(towel)
    return { ...figure, phone, laptop, notebook, cup, towel }
  }
  const makeMaid = (): Equipped => {
    const figure = makeFigure(shapes.maid)
    const cigarette = make.cigarette()
    const cup = make.cup()
    figure.mesh.add(cigarette.group, cup)
    return { ...withTools(figure), cigarette, cup }
  }
  const makeChef = (): Equipped => {
    const figure = makeFigure(shapes.chef)
    const cup = make.cup()
    figure.mesh.add(cup)
    return { ...withTools(figure), cup }
  }
  const makeInspector = (): Equipped => {
    const figure = makeFigure(shapes.inspector)
    const cup = make.cup()
    figure.mesh.add(cup)
    return { ...figure, cup }
  }
  const withTools = (figure: Figure): Equipped => {
    const tools = createTools(make.tools)
    figure.mesh.add(tools.group)
    return { ...figure, tools }
  }
  /** Someone who looks like this, and for a player all they work with too. */
  const makeFor = (look: number) => {
    if (look === guestLook) return makeGuest(shapes.guest.wet)
    if (look === visitorLook) return makeFigure(shapes.visitor)
    if (look === valuerLook) return makeFigure(shapes.valuer)
    if (look === inspectorLook) return makeInspector()
    if (look === maidLook) return makeMaid()
    if (look === handymanLook) return withTools(makeFigure(shapes.handyman))
    if (look === plumberLook) return withTools(makeFigure(shapes.plumber))
    if (look === chefLook) return makeChef()
    if (cleanerOf(look))
      return withTools(makeFigure(shapes.cleaners[cleanerOf(look)]))
    return withTools(makeFigure(shapes.managers[look]))
  }
  shapes.managers.forEach((_, look) => putAway(look, makeFor(look)))
  putAway(maidLook, makeFor(maidLook))
  putAway(visitorLook, makeFor(visitorLook))
  putAway(handymanLook, makeFor(handymanLook))
  putAway(plumberLook, makeFor(plumberLook))
  putAway(valuerLook, makeFor(valuerLook))
  putAway(inspectorLook, makeFor(inspectorLook))
  putAway(chefLook, makeFor(chefLook))
  for (const [i] of cleanerIds.entries())
    putAway(firstCleaner + i, makeFor(firstCleaner + i))
  // One of each, for the graphics card to take in: more than there are guests at
  // once, so that none is made during play. The last is used first.
  const { inBed, dry, wet } = shapes.guest
  for (const shape of [...shapes.sleepers, inBed, dry, wet])
    putAway(guestLook, makeGuest(shape))
  // And as many more as nap in the lobby at once: see naps.ts in src/sim.
  for (let i = 0; i < CONFIG.naps.count; i += 1)
    putAway(guestLook, makeGuest(dry))
  // They get dressed during play: the graphics card is to have these by then.
  for (const shape of shapes.dressed) spares.add(makeFigure(shape).mesh)

  return {
    /** Figures that nobody uses yet. */
    spares,
    /**
     * The look for a player who comes into the game, which they keep: the first
     * that nobody has, or the fewest do. What guests look like is in the state, so
     * that every window shows the same.
     */
    lookFor({ kind, id }: Who, taken: readonly number[], isPlumber: boolean) {
      // Also while they are in bed, as a guest is
      if (id === VISITOR) return visitorLook
      if (isPlumber) return plumberLook
      if (kind === "guest" || kind === "rider" || kind === "fighter")
        return guestLook
      if (kind === "maid") return maidLook
      if (kind === "handyman") return handymanLook
      if (kind === "chef") return chefLook
      if (kind === "cleaner")
        return firstCleaner + cleanerIds.indexOf(id as CleanerId)
      if (kind === "valuer") return valuerLook
      if (kind === "inspector") return inspectorLook
      const wearers = (look: number) =>
        taken.filter((each) => each === look).length
      return shapes.managers
        .map((_, look) => look)
        .toSorted((a, b) => wearers(a) - wearers(b))[0]
    },
    /** A figure of this look, for whoever has this id. */
    take(look: number, id: string): Equipped {
      const figure: Equipped = unused[look].pop() ?? makeFor(look)
      const { mesh, tools, phone, laptop, cup, cigarette, towel } = figure
      if (figure.notebook) figure.notebook.name = `${id}: notebook`
      mesh.name = id
      tools?.nameAfter(id)
      if (phone) phone.name = `${id}: phone`
      if (laptop) {
        laptop.open.name = `${id}: laptop, open`
        laptop.shut.name = `${id}: laptop, shut`
      }
      if (towel) towel.name = `${id}: towel`
      if (cup) cup.name = `${id}: cup`
      if (cigarette) cigarette.group.name = `${id}: cigarette`
      return figure
    },
    /** Takes a figure back, once nobody uses it. */
    putAway,
    /** What one of the neighbors wears, who look like guests. */
    dressedAs: (look: number) => shapes.dressed[look - 1],
    /** What a guest wears: in bed, up asleep or in a towel they are in their pyjamas, and else dressed. */
    clothesOf(
      guest: Pick<Guest, "look" | "wet"> &
        Partial<
          Pick<Guest, "id" | "doing" | "plumber" | "plan" | "abed" | "cheese">
        > &
        Pick<Guest, "shower" | "smokedOut">,
    ) {
      const { look, wet: isWet } = guest
      if (guest.plumber) return shapes.plumber
      const isInPajamas =
        // Who sleeps on the floor in his suit has nothing else with him.
        (isInBed(guest) && guest.id !== BOB) ||
        isSleepwalking(guest.doing) ||
        // Who is hungry at night comes as they are.
        (guest.abed === true &&
          isUpToEat({ plan: guest.plan, cheese: guest.cheese })) ||
        guest.shower?.inTowel === true ||
        isOutInPajamas(guest)
      if (look > 0)
        return (isInPajamas ? shapes.sleepers : shapes.dressed)[look - 1]
      return isInPajamas ? inBed : isWet ? wet : dry
    },
    dispose() {
      const all = [
        ...shapes.managers,
        shapes.maid,
        shapes.visitor,
        shapes.handyman,
        shapes.plumber,
        shapes.valuer,
        shapes.chef,
        shapes.inspector,
        ...Object.values(shapes.cleaners),
        ...Object.values(shapes.guest),
        ...shapes.sleepers,
        ...shapes.dressed,
      ]
      for (const each of [...all, ...figures]) each.dispose()
    },
  }
}
