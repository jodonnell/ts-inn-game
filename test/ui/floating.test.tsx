// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { render } from "@testing-library/react"
import { toScreen } from "@/src/shared/render/camera"
import { hookOf } from "@/src/render/handing"
import { bedsIn } from "@/src/render/inBed"
import { bagsIn } from "@/src/render/bins"
import { areaOf } from "@/src/render/areas"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import {
  BESIDE,
  Floating,
  HEAD_HEIGHT,
  MARK_HEIGHTS,
  overManager,
  overMark,
  overPerson,
  overPlace,
  overPhone,
  placeBy,
  sideAwayFrom,
  underJob,
  type Anchor,
} from "@/src/ui/Floating"
import { SALLY } from "@/src/sim/housework"
import { createPictures, type Pictures } from "@/src/ui/pictures"
import { BY_DOOR, gameWith, IN_HALLWAY, MUD, pictureOf } from "./inn"

describe("where something by a point goes", () => {
  const size = { width: 100, height: 40 }
  const window = { width: 800, height: 600 }
  it.each([
    ["above it, in the middle", { x: 400, y: 300 }, { x: 350, y: 260 }],
    ["inside the left edge", { x: 20, y: 300 }, { x: 8, y: 260 }],
    ["inside the right edge", { x: 790, y: 300 }, { x: 692, y: 260 }],
    ["inside the top edge", { x: 400, y: 10 }, { x: 350, y: 8 }],
    ["inside the bottom edge", { x: 400, y: 900 }, { x: 350, y: 552 }],
    [
      "on whole pixels, so text is sharp",
      { x: 400.4, y: 300.3 },
      { x: 350, y: 260 },
    ],
  ])("%s", (_, point, spot) => {
    expect(placeBy("over", point, size, window)).toEqual(spot)
  })

  it("can go under it instead", () => {
    const under = (y: number) => placeBy("under", { x: 400, y }, size, window)
    expect(under(300)).toEqual({ x: 350, y: 300 })
    expect(under(590)).toEqual({ x: 350, y: 552 })
  })

  it.each([
    ["left", { x: 400 - BESIDE - 100, y: 280 }],
    ["right", { x: 400 + BESIDE, y: 280 }],
  ] as const)("can go beside it on the %s, as high as it is", (side, spot) => {
    expect(placeBy(side, { x: 400, y: 300 }, size, window)).toEqual(spot)
  })

  it("goes beside someone on the side away from another", () => {
    expect(sideAwayFrom({ x: 400, y: 300 }, { x: 500, y: 100 })).toBe("left")
    expect(sideAwayFrom({ x: 400, y: 300 }, { x: 300, y: 500 })).toBe("right")
    expect(sideAwayFrom({ x: 400, y: 300 }, null)).toBe("right")
  })

  it("keeps under a height if it is beside a point, but only if it must", () => {
    const beside = (below: number) =>
      placeBy("left", { x: 400, y: 300 }, size, window, below).y
    expect(beside(310)).toBe(310)
    expect(beside(200)).toBe(280)
    // Never out of the window
    expect(beside(900)).toBe(552)
  })

  it("keeps clear of a sign in the corner, by the shorter way", () => {
    const sign = { left: 12, top: 12, right: 250, bottom: 150 }
    const by = (x: number, y: number) =>
      placeBy("over", { x, y }, size, window, undefined, sign)
    const isClear = ({ x, y }: { x: number; y: number }) =>
      x > sign.right || y > sign.bottom
    // To the right of it, as high as it was
    const beside = by(260, 100)
    expect(isClear(beside)).toBe(true)
    expect(beside.y).toBe(60)
    // Or under it, as far to the left
    const under = by(100, 170)
    expect(isClear(under)).toBe(true)
    expect(under.x).toBe(50)
    // Elsewhere it is where it would be.
    for (const [x, y] of [
      [400, 100],
      [100, 300],
    ])
      expect(by(x, y)).toEqual(placeBy("over", { x, y }, size, window))
  })

  it("goes under the sign if the window has no room beside it", () => {
    const narrow = { width: 300, height: 600 }
    const sign = { left: 12, top: 12, right: 250, bottom: 150 }
    const spot = placeBy(
      ...(["over", { x: 260, y: 60 }, size, narrow, undefined, sign] as const),
    )
    expect(spot.y).toBeGreaterThan(sign.bottom)
    expect(spot.x + size.width).toBeLessThan(narrow.width)
  })

  it("is at the top left if the window is too small for it", () => {
    const tiny = { width: 60, height: 30 }
    expect(placeBy("over", { x: 30, y: 15 }, size, tiny)).toEqual({
      x: 8,
      y: 8,
    })
  })
})

describe("what things are put over", () => {
  const before = gameWith({
    ann: { place: BY_DOOR },
    bob: { place: IN_HALLWAY },
  })
  const moved = { ...IN_HALLWAY, x: IN_HALLWAY.x + 600 }
  const now = gameWith(
    { ann: { place: BY_DOOR }, bob: { place: moved } },
    { mud: [MUD] },
  )
  const picture = pictureOf(now, "ann", { previous: before, alpha: 0.5 })

  it("is the head of someone, right where they are drawn", () => {
    const halfway = { ...IN_HALLWAY, x: IN_HALLWAY.x + 300 }
    expect(overPerson({ kind: "player", id: "bob" })(picture)).toEqual(
      toScreen(picture.view, toSpace(halfway, HEAD_HEIGHT)),
    )
    const { desk } = innWorld
    expect(overPerson({ kind: "guest", id: "soaked-guest" })(picture)).toEqual(
      toScreen(picture.view, toSpace(desk, HEAD_HEIGHT)),
    )
    expect(overPerson({ kind: "player", id: "cat" })(picture)).toBeNull()
  })

  it("is higher up over who stands on stairs", () => {
    const up = { ...pictureOf(now, "ann"), groundAt: () => 1.25 }
    const bob = { kind: "player", id: "bob" } as const
    expect(overPerson(bob)(up)).toEqual(
      toScreen(up.view, toSpace(moved, HEAD_HEIGHT + 1.25)),
    )
    expect(overPlace(moved)(up)).toEqual(overPerson(bob)(up))
  })

  it("is the head of Sally, for what she says and the mark on her", () => {
    const sally = { kind: "maid", id: SALLY } as const
    const state = gameWith({ ann: { place: IN_HALLWAY } })
    const here = { place: IN_HALLWAY }
    const there = pictureOf({ ...state, maid: { ...state.maid, here } })
    const head = toScreen(there.view, toSpace(IN_HALLWAY, HEAD_HEIGHT))
    expect(overPerson(sally)(there)).toEqual(head)
    expect(overMark(sally)(there)).toEqual(head)
    expect(overPerson(sally)(pictureOf(state))).toBeNull()
  })

  it("is the head of somebody from the bus, for what they say", () => {
    const state = gameWith({ ann: { place: IN_HALLWAY } })
    const rider = {
      ...{ id: "rider-1", look: 1, place: IN_HALLWAY, since: 0 },
      does: "waits" as const,
    }
    const bus = { random: 1, came: 0, blocked: {}, riders: [rider] }
    const there = pictureOf({ ...state, bus })
    expect(overPerson({ kind: "rider", id: "rider-1" })(there)).toEqual(
      toScreen(there.view, toSpace(IN_HALLWAY, HEAD_HEIGHT)),
    )
  })

  it("is over a place as over the head of who stands there", () => {
    const still = pictureOf(now)
    const bob = overPerson({ kind: "player", id: "bob" })(still)
    expect(bob).not.toBeNull()
    expect(overPlace(moved)(still)).toEqual(bob)
  })

  it("is the head of the manager in bed, wherever it is as they sit up", () => {
    const { start, area } = bedsIn(innWorld)[0]
    const SCENE = Object.values(CONFIG.scene.steps).reduce((a, b) => a + b)
    const over = (step: number, playFrom: number | null = null) => {
      const state = gameWith({ ann: { place: start } }, { step, playFrom })
      return {
        spot: overManager(innWorld)(pictureOf(state)),
        ...pictureOf(state),
      }
    }
    const { spot, view } = over(206)
    const pillow = toScreen(view, { x: area.x + 0.5, y: 1.4, z: area.z + 0.5 })
    expect(Math.abs(spot!.x - pillow.x)).toBeLessThan(40)
    expect(Math.abs(spot!.y - pillow.y)).toBeLessThan(40)
    const up = toScreen(view, toSpace(start, HEAD_HEIGHT))
    const last = over(SCENE - 1).spot!
    expect(Math.hypot(last.x - up.x, last.y - up.y)).toBeLessThan(15)
    expect(over(SCENE + 110, SCENE).spot).toBeNull()
  })

  it("is the front of a job, clear of the heads of those working on it", () => {
    const { x, y, width, height } = MUD
    const corner = (right: number, down: number) =>
      toScreen(
        picture.view,
        toSpace({ x: x + right * width, y: y + down * height }),
      )
    const spot = underJob(MUD)(picture)!
    expect(spot.x).toBeCloseTo(corner(0.5, 0.5).x)
    expect(spot.y).toBeCloseTo(corner(1, 1).y)
  })

  it("is as low as the floor that the job is on", () => {
    const low = { ...picture, groundAt: () => -2 }
    expect(underJob(MUD)(low)!.y).toBeGreaterThan(underJob(MUD)(picture)!.y)
  })
})

describe("a mark over what E would act on", () => {
  const picture = pictureOf(gameWith({ ann: { place: BY_DOOR } }))
  const { view } = picture

  it("is over the head of a guest", () => {
    const guest = { kind: "guest", id: "soaked-guest" } as const
    expect(overMark(guest)(picture)).toEqual(overPerson(guest)(picture))
  })

  it("is over the middle of a thing, as high as it is", () => {
    const [door] = innWorld.rooms.hallway.doors
    const middle = { x: door.x + door.width / 2, y: door.y + door.height / 2 }
    expect(
      overMark({ kind: "door", id: door.id, area: door })(picture),
    ).toEqual(toScreen(view, toSpace(middle, MARK_HEIGHTS.door)))
    expect(MARK_HEIGHTS.mud).toBeLessThan(MARK_HEIGHTS.bed)
    expect(MARK_HEIGHTS.coffee).toBeGreaterThan(MARK_HEIGHTS.bed)
    expect(MARK_HEIGHTS.towels).toBeGreaterThan(MARK_HEIGHTS.coffee)
  })

  it("is clear of the bags in the big can, for one to see how full it is", () => {
    const { can } = Object.values(innWorld.rooms).find((room) => room.can)!
    const holds = CONFIG.canHolds
    const bags = bagsIn(areaOf(can!, CONFIG), holds, holds)
    bags.computeBoundingBox()
    // By more than half of the mark
    expect(MARK_HEIGHTS.can).toBeGreaterThan(bags.boundingBox!.max.y + 0.1)
  })

  it("is just over the hook a key hangs on", () => {
    const { keySlot } = innWorld.guestRooms["room-3"]
    const hook = hookOf(keySlot, CONFIG)
    const spot = overMark({ kind: "hook", id: "room-3", area: keySlot })(
      picture,
    )
    expect(spot).toEqual(
      toScreen(view, { ...hook, y: hook.y + MARK_HEIGHTS.hook }),
    )
  })
})

it("has the words from the phone over the head of who stands by it, and what they answer", () => {
  const phone = innWorld.phone!
  const place = { x: phone.x, y: phone.y - CONFIG.playerHalfSize - 1 }
  const picture = pictureOf(gameWith({ ann: { place } }))
  const head = overPerson({ kind: "player", id: "ann" })(picture)!
  const lineHeight = 30
  expect(overPhone(phone)(picture)!.y).toBeLessThan(head.y - lineHeight)
})

describe("something floating over the game", () => {
  let pictures: Pictures
  const state = gameWith({ ann: { place: BY_DOOR } })
  beforeEach(() => {
    pictures = createPictures()
    // jsdom lays nothing out.
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100)
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(40)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("keeps clear of the sign with the clock and the money if it is to", () => {
    const sign = new DOMRect(12, 12, 240, 140)
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      sign,
    )
    pictures.show(pictureOf(state))
    const over: Anchor = () => ({ x: 240, y: 100 })
    const shown = (isClear: boolean, hasSign = true) => {
      const { container, unmount } = render(
        <div>
          {hasSign && <div className="clock" />}
          <Floating pictures={pictures} by={over} clearOfClock={isClear}>
            Help!
          </Floating>
        </div>,
      )
      const { transform } =
        container.querySelector<HTMLElement>(".floating")!.style
      unmount()
      return Number(/\((-?\d+)px/.exec(transform)![1])
    }
    expect(shown(true)).toBeGreaterThan(sign.right)
    // What shows where something is stays there, and so does all without a sign.
    expect(shown(false)).toBe(190)
    expect(shown(true, false)).toBe(190)
  })

  it("is in place at once, and moves with each picture without React", () => {
    const rendered = vi.fn(() => "Hello")
    const Text = () => rendered()
    let point: ReturnType<Anchor> = { x: 400, y: 300 }
    const over: Anchor = () => point
    pictures.show(pictureOf(state))
    const { container, rerender, unmount } = render(
      <Floating pictures={pictures} by={over}>
        <Text />
      </Floating>,
    )
    const element = container.firstElementChild as HTMLElement
    expect(element.style.transform).toBe("translate(350px, 260px)")
    expect(element.style.visibility).toBe("visible")

    point = { x: 500, y: 300 }
    pictures.show(pictureOf(state))
    expect(element.style.transform).toBe("translate(450px, 260px)")
    expect(rendered).toHaveBeenCalledOnce()

    rerender(
      <Floating pictures={pictures} side="under" by={over} children="" />,
    )
    expect(element.style.transform).toBe("translate(450px, 300px)")

    point = null
    pictures.show(pictureOf(state))
    expect(element.style.visibility).toBe("hidden")

    unmount()
    point = { x: 100, y: 300 }
    pictures.show(pictureOf(state))
    expect(element.style.transform).toBe("translate(450px, 300px)")
  })
})
