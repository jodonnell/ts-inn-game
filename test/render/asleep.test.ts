import { afterAll, describe, expect, it } from "vitest"
import {
  Box3,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  Raycaster,
  ShaderLib,
  type Material,
  type Object3D,
  type ShaderMaterial,
  type SkinnedMesh,
  Vector3,
  type Vector4,
} from "three"
import { JOINTS, LID } from "@/src/shared/render/figures"
import { BODY } from "@/src/shared/render/stance"
import { createInnScene } from "@/src/render/innScene"
import { toSpace } from "@/src/shared/render/space"
import { lampSpots } from "@/src/render/windowsAndLamps"
import { isAsleep, spotInBed } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import type { LineId } from "@/src/sim/dialogue"
import { innPlan } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { Place, Sleeper } from "@/src/sim/world"
import { finderIn } from "./finding"
import { shownIn } from "../shared/render/looking"
import { awakeSince } from "../sim/tired"
import { buildWorld } from "@/src/sim/buildWorld"
import { still, newShapesIn } from "./still"

const [ONE, TWO, EMPTY] = ["room-1", "room-3", "room-5"]
const someone: Sleeper = { personality: "ordinary", cameOn: -1, checksOut: 1 }
const SLEEPERS: Readonly<Record<string, readonly Sleeper[]>> = {
  [ONE]: [someone],
  [TWO]: [someone, someone],
}
const world = buildWorld({
  ...innPlan,
  guestRooms: Object.fromEntries(
    Object.entries(innPlan.guestRooms).map(([name, room]) => [
      name,
      { ...room, sleepers: SLEEPERS[name] ?? [] },
    ]),
  ),
})
const game = createGame(world, { seed: 1, players: ["ann"] })
const sleepersIn = (room: string) =>
  game.guests.filter((guest) => isAsleep(guest) && guest.room === room)

const inn = createInnScene(world)
const named = finderIn(inn.scene)
afterAll(() => inn.dispose())
/** Ann somewhere, with every door open, and what she sees. */
const showFrom = (place: Place, change: Partial<GameState> = {}) => {
  const doors = Object.fromEntries(
    Object.keys(game.doors).map((id) => [id, true]),
  )
  const state = { ...game, doors, players: [{ id: "ann", place }], ...change }
  inn.show(still(state), "ann")
  inn.scene.updateMatrixWorld(true)
  return inn.scene
}
const inside = (room: string) => world.guestRooms[room].guestDestination
const { hallwayEntrance: IN_HALLWAY } = world.guestRooms[TWO]
const find = (scene: Object3D, name: string) => scene.getObjectByName(name)!
const middleOf = (map: string) => {
  const [{ x, y, width, height }] = world.rooms[map].floors
  return toSpace({ x: x + width / 2, y: y + height / 2 })
}

/** A quilt where it lies, to look for from either side. */
const clothOf = (quilt: Mesh) => {
  quilt.updateWorldMatrix(true, false)
  const { geometry, matrixWorld } = quilt
  const cloth = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))
  cloth.matrixWorld.copy(matrixWorld)
  return cloth
}

/** Every corner of someone, with the joint it goes along with. */
const cornersOf = (figure: SkinnedMesh) => {
  figure.updateWorldMatrix(true, false)
  figure.updateMatrixWorld(true)
  const joints = figure.geometry.getAttribute("skinIndex")
  return Array.from({ length: joints.count }, (_, corner) => ({
    joint: JOINTS[joints.getX(corner)],
    at: figure
      .getVertexPosition(corner, new Vector3())
      .applyMatrix4(figure.matrixWorld),
  }))
}

describe.each([ONE, TWO])("people asleep in %s", (room) => {
  const sleepers = sleepersIn(room)
  const bed = world.rooms[room].fixtures.find(({ type }) => type === "bed")!

  it("lie in its bed with their eyes closed", () => {
    const scene = showFrom(inside(room))
    const low = toSpace(bed)
    const high = toSpace({ x: bed.x + bed.width, y: bed.y + bed.height })
    expect(sleepers).toHaveLength(SLEEPERS[room].length)
    for (const { id } of sleepers) {
      expect(shownIn(scene)).toContain(id)
      const { bones } = (find(scene, id) as SkinnedMesh).skeleton
      const [hips, head, lid] = (["body", "head", "leftLid"] as const).map(
        (joint) => bones[JOINTS.indexOf(joint)],
      )
      const spots = [hips, head].map((bone) =>
        bone.getWorldPosition(new Vector3()),
      )
      expect(Math.abs(spots[1].y - spots[0].y)).toBeLessThan(0.15)
      expect(spots[1].z).toBeLessThan(spots[0].z)
      for (const { x, z } of spots) {
        expect(x).toBeGreaterThan(low.x)
        expect(x).toBeLessThan(high.x)
        expect(z).toBeGreaterThan(low.z)
        expect(z).toBeLessThan(high.z)
      }
      expect(lid.rotation.x).toBeCloseTo(-LID.shut)
    }
  })

  it("are under its quilt up to the chin, with nothing through it", () => {
    const scene = showFrom(inside(room))
    const quilt = find(scene, `${bed.id}: slept in`) as Mesh
    const cloth = clothOf(quilt)
    const { z } = toSpace(bed)
    for (const { id } of sleepers) {
      const corners = cornersOf(find(scene, id) as SkinnedMesh)
      const topAt = ({ x, z }: Vector3) =>
        new Raycaster(
          new Vector3(x, 3, z),
          new Vector3(0, -1, 0),
        ).intersectObject(cloth)[0]?.point.y ?? -1
      const under = corners.filter(
        ({ joint, at }) => /body|Thigh|Shin|Foot/.test(joint) && at.z > z + 0.8,
      )
      expect(under.length).toBeGreaterThan(100)
      const through = under.filter(({ at }) => topAt(at) < at.y - 0.004)
      expect(through.map(({ joint, at }) => [joint, ...at.toArray()])).toEqual(
        [],
      )
      // Some of them, as each takes a while
      const face = corners.filter(
        ({ joint }, i) => i % 10 === 0 && /Lid/.test(joint),
      )
      expect(face.length).toBeGreaterThan(0)
      expect(face.filter(({ at }) => topAt(at) > at.y + 0.05)).toEqual([])
    }
  })

  it("have a sign on their door, and no key in sight", () => {
    expect(shownIn(showFrom(IN_HALLWAY))).toContain("do not disturb")
    const names = shownIn(showFrom(inside(room)))
    expect(names).not.toContain(`key of ${room}`)
  })

  it("have the bed look as ever once nobody sleeps in it", () => {
    const awake = game.guests.filter((guest) => !isAsleep(guest))
    const names = shownIn(showFrom(inside(room), { guests: awake }))
    expect(names).not.toContain(`${bed.id}: slept in`)
    expect(
      names.some((name) =>
        [`${bed.id}: made`, `${bed.id}: unmade`].includes(name),
      ),
    ).toBe(true)
    const asleep = shownIn(showFrom(inside(room)))
    expect(asleep).not.toContain(`${bed.id}: made`)
    expect(asleep).not.toContain(`${bed.id}: unmade`)
  })
})

it("has two who share a bed look different", () => {
  const scene = showFrom(inside(TWO))
  const [one, other] = sleepersIn(TWO).map(
    ({ id }) => (find(scene, id) as SkinnedMesh).geometry,
  )
  expect(one).not.toBe(other)
})

/** Whether what is at a spot is drawn dark. */
const isDark = ({ x, z }: { x: number; z: number }) => {
  const { material } = find(inn.scene, "ann") as SkinnedMesh
  const { vertexShader, fragmentShader } = ShaderLib.lambert
  const shader = {
    uniforms: {} as Record<string, { value: readonly Vector4[] }>,
    ...{ vertexShader, fragmentShader },
  }
  ;(material as Material).onBeforeCompile(shader as never, undefined as never)
  expect(shader.fragmentShader).toContain("isInDarkRoom()")
  return shader.uniforms.uDarkRooms.value.some(
    (room) => x >= room.x && x <= room.z && z >= room.y && z <= room.w,
  )
}
/** The bulbs that shine, and the light in the air, by where they are. */
const shiningIn = (map: string) => {
  const middle = middleOf(map)
  const found: string[] = []
  inn.scene.traverseVisible((object) => {
    if (!(object instanceof Mesh)) return
    if (!["shades", "halos", "beams"].includes(object.name)) return
    const box = new Box3().setFromObject(object)
    if (middle.x < box.min.x || middle.x > box.max.x) return
    if (Math.abs(box.min.z - middle.z) > 4.5) return
    const { uLight } = (object.material as ShaderMaterial).uniforms
    const { r } = uLight.value as { r: number }
    if (r > 0) found.push(object.name)
  })
  return found
}

describe("a room that people are asleep in", () => {
  it("is dark, with its bathroom, and the hallway isn't", () => {
    for (const place of [IN_HALLWAY, inside(TWO)]) {
      showFrom(place)
      expect(isDark(middleOf(TWO))).toBe(true)
      expect(isDark(middleOf("hallway"))).toBe(false)
      expect(isDark(toSpace(IN_HALLWAY))).toBe(false)
      expect(isDark(middleOf(EMPTY))).toBe(false)
    }
    // From the room, its bathroom is in view too.
    expect(isDark(middleOf(world.guestRooms[TWO].bathroom!))).toBe(true)
  })

  it("stays dark while one of them is about in their sleep", () => {
    const guests = game.guests.map((guest): Guest =>
      guest.room === TWO
        ? {
            ...{ ...guest, place: IN_HALLWAY },
            doing: { sleepwalks: "about", steps: 0 },
          }
        : guest,
    )
    showFrom(IN_HALLWAY, { guests })
    expect(isDark(middleOf(TWO))).toBe(true)
  })

  /** The same, with those who sleep there out for a while. */
  const goneOut = game.guests.map((guest): Guest => {
    const { doing: _, ...gone } = guest
    void _
    return guest.room === TWO
      ? { ...gone, plan: "out", place: world.wayOut! }
      : guest
  })

  it("is lit as an empty one while they are out", () => {
    showFrom(inside(TWO), { guests: goneOut })
    expect(isDark(middleOf(TWO))).toBe(false)
    expect(shiningIn(TWO)).toContain("shades")
  })

  it("has nobody to be seen while they are out, not even in the street", () => {
    const there = goneOut.map((guest) =>
      guest.plan === "out" ? { ...guest, plan: "goOut" as const } : guest,
    )
    const names = goneOut.flatMap(({ plan, id }) => (plan === "out" ? id : []))
    const seenWith = (guests: readonly Guest[]) =>
      shownIn(showFrom(world.wayOut!, { guests })).filter((name) =>
        names.includes(name),
      )
    expect(seenWith(there).length).toBeGreaterThan(0)
    expect(seenWith(goneOut)).toEqual([])
  })

  it("has its lamps off", () => {
    showFrom(inside(EMPTY))
    expect(shiningIn(EMPTY)).toContain("shades")
    expect(shiningIn(EMPTY)).toContain("halos")
    showFrom(inside(TWO))
    expect(shiningIn(TWO)).toEqual([])
  })

  it("is lit by none of its lamps, unlike the hallway", () => {
    /** How strong the lamps are that light a room. */
    const lampsOf = (map: string) => {
      const spots = lampSpots(world.rooms[map])
      const found: number[] = []
      inn.scene.traverse((object) => {
        if (!(object instanceof PointLight)) return
        const { x, z } = object.position
        const isHere = spots.some(
          (spot) => Math.hypot(spot.x - x, spot.z - z) < 0.5,
        )
        if (isHere) found.push(object.intensity)
      })
      return found
    }
    for (const place of [inside(TWO), IN_HALLWAY]) {
      showFrom(place)
      // Lamps that no room in view needs are left where they were, and off.
      const lit = (map: string) => lampsOf(map).filter((strength) => strength)
      expect(lampsOf(TWO).length).toBeGreaterThan(0)
      expect(lit(TWO)).toEqual([])
      expect(lit("hallway")).toHaveLength(world.rooms.hallway.lamps.length)
    }
  })

  it("is light again once nobody sleeps there", () => {
    showFrom(inside(TWO), { guests: [] })
    expect(isDark(middleOf(TWO))).toBe(false)
    expect(shiningIn(TWO)).toContain("shades")
  })
})

/** One of a room who is woken by noise, or wakes to read, to be shown over time. */
const awakeIn = (
  room: string,
  how: "woken" | "reading",
  line: LineId = "getOut",
) => {
  const isReading = how === "reading"
  const [first, ...others] = sleepersIn(room)
  const { stepsPerSecond } = CONFIG
  const end = 3 * stepsPerSecond
  /** They are asleep, are woken and shout, or read, and then sleep again. */
  const stateAt = (step: number): GameState => {
    const isUp = step >= 1 && step <= end
    const { doing: _, ...awake } = first
    void _
    const says = { line, since: 1 }
    const woken = isReading
      ? { ...awake, doing: "reading" as const }
      : { ...awake, doing: { upset: 0 }, woken: 1, says }
    return {
      ...game,
      step,
      players: [{ id: "ann", place: inside(room) }],
      guests: isUp ? [woken, ...others] : [first, ...others],
    }
  }
  /** Shows the pictures of these steps one after another. */
  const play = (from: number, to: number, isCalm = false) =>
    Array.from({ length: to - from + 1 }, (_, i) => {
      const current = stateAt(from + i)
      inn.show(still(current), "ann", isCalm)
      return jointOf("head").getWorldPosition(new Vector3())
    })
  const jointOf = (joint: (typeof JOINTS)[number]) =>
    named<SkinnedMesh>(first.id).skeleton.bones[JOINTS.indexOf(joint)]
  const forget = () => showFrom(inside(room), { guests: [] })
  const handAt = () =>
    jointOf("rightForearm").localToWorld(new Vector3(0, -BODY.arm.lower, 0))
  return { first, others, end, stateAt, play, jointOf, handAt, forget }
}

describe.each([
  ...([
    [ONE, "woken"],
    [ONE, "reading"],
    [TWO, "woken"],
    [TWO, "reading"],
  ] as const),
])("someone in %s who is %s", (room, how) => {
  const isReading = how === "reading"
  const bed = world.rooms[room].fixtures.find(({ type }) => type === "bed")!
  const { first, others, end, ...shown } = awakeIn(room, how)
  const { stateAt, play, jointOf, handAt, forget } = shown

  it("sits up without a jump, with open eyes, and lies down again", () => {
    forget()
    const heads = play(0, 2 * end)
    const jumps = heads.slice(1).map((spot, i) => spot.distanceTo(heads[i]))
    expect(Math.max(...jumps)).toBeLessThan(0.2)
    expect(heads[end].y).toBeGreaterThan(heads[0].y + 0.25)
    expect(heads.at(-1)!.distanceTo(heads[0])).toBeLessThan(0.05)
    forget()
    play(end, end)
    expect(jointOf("leftLid").rotation.x).toBeLessThan(-LID.open / 2)
  })

  it("has a lit phone in their hand if they read, and only then", () => {
    const phone = `${first.id}: phone`
    forget()
    play(0, 0)
    expect(shownIn(inn.scene)).not.toContain(phone)
    play(1, end)
    expect(shownIn(inn.scene).includes(phone)).toBe(isReading)
    for (const { id } of others)
      expect(shownIn(inn.scene)).not.toContain(`${id}: phone`)
    if (isReading) {
      const at = find(inn.scene, phone).getWorldPosition(new Vector3())
      expect(at.distanceTo(handAt())).toBeLessThan(0.2)
      // Its light side to their eyes
      const eyes = jointOf("leftLid")
        .getWorldPosition(new Vector3())
        .lerp(jointOf("rightLid").getWorldPosition(new Vector3()), 0.5)
      const screen = find(find(inn.scene, phone), "phone screen") as Mesh
      const facing = screen.getWorldDirection(new Vector3())
      expect(facing.dot(eyes.sub(at).normalize())).toBeGreaterThan(0.9)
      const { uLight } = (screen.material as ShaderMaterial).uniforms
      expect((uLight.value as { b: number }).b).toBeGreaterThan(0.1)
    }
    play(end + 1, 2 * end)
    expect(shownIn(inn.scene)).not.toContain(phone)
  })

  it("is up at once with reduced motion, and for who only sees them later", () => {
    forget()
    const [asleep, up] = play(0, 1, true)
    expect(up.y).toBeGreaterThan(asleep.y + 0.25)
    forget()
    const [later] = play(end, end, true)
    expect(up.distanceTo(later)).toBeLessThan(0.05)
  })

  it("has the quilt down to their lap, and nothing of their legs through it", () => {
    forget()
    play(end, end)
    const names = shownIn(inn.scene)
    expect(names).toContain(`${bed.id}: slept in`)
    expect(names).not.toContain(`${bed.id}: made`)
    const cloth = clothOf(find(inn.scene, `${bed.id}: slept in`) as Mesh)
    const topAt = ({ x, z }: Vector3) =>
      new Raycaster(
        new Vector3(x, 3, z),
        new Vector3(0, -1, 0),
      ).intersectObject(cloth)[0]?.point.y ?? -1
    const { z: hips } = jointOf("body").getWorldPosition(new Vector3())
    const corners = cornersOf(named<SkinnedMesh>(first.id))
    const legs = corners.filter(
      ({ joint, at }) => /Thigh|Shin|Foot/.test(joint) && at.z > hips + 0.35,
    )
    expect(legs.length).toBeGreaterThan(50)
    expect(legs.filter(({ at }) => topAt(at) < at.y - 0.004)).toEqual([])
    const upper = corners.filter(
      ({ joint, at }) => /body|head/.test(joint) && at.y > 1,
    )
    expect(upper.length).toBeGreaterThan(50)
    expect(upper.filter(({ at }) => topAt(at) > at.y)).toEqual([])
  })

  it("has the lamps of the room on, until they sleep again", () => {
    forget()
    play(0, 0)
    expect(isDark(middleOf(room))).toBe(true)
    play(1, 1)
    expect(isDark(middleOf(room))).toBe(false)
    expect(shiningIn(room)).toContain("shades")
    play(end + 1, end + 1)
    expect(isDark(middleOf(room))).toBe(true)
  })

  it("needs no shape that wasn't there as the inn was built", () => {
    const fresh = createInnScene(world)
    const show = (current: GameState) => fresh.show(still(current), "ann", true)
    // Whoever is there has a figure of their own.
    show(stateAt(0))
    const newShapes = newShapesIn(fresh.scene)
    show(stateAt(1))
    expect(newShapes()).toHaveLength(0)
    fresh.dispose()
  })
})

describe.each([ONE, TWO])("someone awake in %s", (room) => {
  it("looks calm if they read, and never as if they shouted", () => {
    const { end, play, jointOf, forget } = awakeIn(room, "reading")
    forget()
    for (let i = 0; i < end; i += 1) {
      play(i, i)
      // It is never shut, but no wider than ever.
      expect(jointOf("gape").scale.y).toBeLessThan(1.05)
      expect(jointOf("leftBrow").rotation.z).toBeLessThanOrEqual(0.01)
    }
  })

  it("takes up their phone once they are no longer upset", () => {
    const { first, others, end, ...shown } = awakeIn(room, "reading")
    const { stateAt, handAt, forget } = shown
    forget()
    const upset: GameState = {
      ...stateAt(1),
      guests: [{ ...first, doing: { upset: 0 }, woken: 1 }, ...others],
    }
    const spots = Array.from({ length: 2 * end }, (_, i) => {
      const step = i + 1
      const current = { ...(step < end ? upset : stateAt(end)), step }
      inn.show(still(current), "ann")
      return handAt()
    })
    const jumps = spots.slice(1).map((spot, i) => spot.distanceTo(spots[i]))
    expect(Math.max(...jumps)).toBeLessThan(0.2)
    expect(shownIn(inn.scene)).toContain(`${first.id}: phone`)
  })

  it("shouts with an open mouth if they were woken, and then no more", () => {
    const { end, play, jointOf, forget } = awakeIn(room, "woken")
    const { stepsPerSecond } = CONFIG
    forget()
    play(0, stepsPerSecond / 2)
    expect(jointOf("gape").scale.y).toBeGreaterThan(1.1)
    play(stepsPerSecond / 2 + 1, end)
    expect(jointOf("gape").scale.y).toBeCloseTo(1)
  })

  it("doesn't if they only thank who has brought them something", () => {
    const { end, play, jointOf, forget } = awakeIn(
      ...([room, "woken", "wakesForTowel"] as const),
    )
    forget()
    for (let i = 0; i < end; i += 1) {
      play(i, i)
      expect(jointOf("gape").scale.y).toBeLessThan(1.05)
    }
  })
})

describe("a guest who settles in and goes to bed", () => {
  const bed = world.rooms[EMPTY].fixtures.find(({ type }) => type === "bed")!
  const [walkIn] = game.guests.filter((guest) => !isAsleep(guest))
  const place = inside(EMPTY)
  /** Every state from settling in to two seconds after they fall asleep. */
  const states: GameState[] = [
    {
      ...game,
      fixtures: { ...game.fixtures, [bed.id]: { done: true, work: 0 } },
      players: [{ id: "ann", place }],
      guests: game.guests.map((guest) =>
        guest === walkIn
          ? { ...guest, plan: "stay", room: EMPTY, place, waited: 0 }
          : guest,
      ),
    },
  ]
  const guestIn = ({ guests }: GameState) =>
    guests.find(({ id }) => id === walkIn.id)!
  const isUp = (state: GameState) => !isAsleep(guestIn(state))
  while (isUp(states.at(-1)!) && states.length < 400)
    states.push(tick(world, states.at(-1)!, {}))
  const asleepFrom = states.length - 1
  for (let i = 0; i < 2 * CONFIG.stepsPerSecond; i += 1)
    states.push(tick(world, states.at(-1)!, {}))

  const PICTURES = 3
  /** Where their hips are in every picture from one state to a later one. */
  const hipsOver = (from: number, to: number, isCalm = false) =>
    states.slice(from, to).flatMap((state, i) =>
      Array.from({ length: PICTURES }, (_, picture) => {
        const previous = states[Math.max(0, from + i - 1)]
        const alpha = picture / PICTURES
        inn.show({ previous, current: state, alpha }, "ann", isCalm)
        const { bones } = named<SkinnedMesh>(walkIn.id).skeleton
        return bones[JOINTS.indexOf("body")].getWorldPosition(new Vector3())
      }),
    )
  /** How they are drawn for someone who first sees them asleep. */
  const seenLater = () => {
    // Without them, so nothing goes on from before
    inn.show(
      { previous: game, current: { ...game, guests: [] }, alpha: 0 },
      "ann",
    )
    return hipsOver(states.length - 1, states.length)[0]
  }

  it("gets into it without a jump, and then lies in it as others do", () => {
    seenLater()
    showFrom(place, { guests: [] })
    const hips = hipsOver(0, states.length)
    const jumps = hips.slice(1).map((spot, i) => spot.distanceTo(hips[i]))
    expect(Math.max(...jumps)).toBeLessThan(0.3)
    const last = hips.at(-1)!
    const lookOf = () => named<SkinnedMesh>(walkIn.id).geometry
    const look = lookOf()
    expect(last.distanceTo(seenLater())).toBeLessThan(0.01)
    expect(lookOf()).toBe(look)
    const low = toSpace(bed)
    const high = toSpace({ x: bed.x + bed.width, y: bed.y + bed.height })
    expect(last.x).toBeGreaterThan(low.x)
    expect(last.x).toBeLessThan(high.x)
    expect(last.z).toBeGreaterThan(low.z)
    expect(last.z).toBeLessThan(high.z)
  })

  it("lies down before the quilt has their shape", () => {
    showFrom(place, { guests: [] })
    hipsOver(asleepFrom - 1, asleepFrom)
    const lies = seenLater()
    showFrom(place, { guests: [] })
    hipsOver(asleepFrom - 1, asleepFrom)
    const covered: boolean[] = []
    for (let i = asleepFrom; i < states.length; i += 1) {
      const hips = hipsOver(i, i + 1).at(-1)!
      const names = shownIn(inn.scene)
      const isCovered = names.includes(`${bed.id}: slept in`)
      // As ever until then, and never both
      expect(names.includes(`${bed.id}: made`)).toBe(!isCovered)
      if (isCovered) expect(hips.distanceTo(lies)).toBeLessThan(0.2)
      covered.push(isCovered)
    }
    expect(covered[0]).toBe(false)
    expect(covered.at(-1)).toBe(true)
    expect(covered.lastIndexOf(false) + 1).toBe(covered.indexOf(true))
  })

  it("sits down to read in it if they settle in by day", () => {
    const awake = awakeSince(CONFIG.startMinute)
    let state: GameState = {
      ...states[0],
      guests: states[0].guests.map((guest) => ({ ...guest, ...awake })),
    }
    showFrom(place, { guests: [] })
    const heads: Vector3[] = []
    const shown: string[][] = []
    for (let i = 0; i < states.length; i += 1) {
      const previous = state
      state = tick(world, state, {})
      for (let picture = 0; picture < PICTURES; picture += 1) {
        const alpha = picture / PICTURES
        inn.show({ previous, current: state, alpha }, "ann")
        const { bones } = named<SkinnedMesh>(walkIn.id).skeleton
        heads.push(
          bones[JOINTS.indexOf("head")].getWorldPosition(new Vector3()),
        )
        shown.push(shownIn(inn.scene))
      }
    }
    expect(guestIn(state).doing).toBe("reading")
    const jumps = heads.slice(1).map((spot, i) => spot.distanceTo(heads[i]))
    expect(Math.max(...jumps)).toBeLessThan(0.3)
    // Once up on the bed, they never lie flat.
    const up = heads.at(-1)!.y - 0.1
    const highs = heads.slice(heads.findIndex(({ y }) => y > up))
    expect(Math.min(...highs.map(({ y }) => y))).toBeGreaterThan(up)
    // The phone only once they have settled under the quilt
    const has = (name: string) => shown.map((names) => names.includes(name))
    const [phone, quilt] = [`${walkIn.id}: phone`, `${bed.id}: slept in`]
    expect(has(phone)).toEqual(has(quilt))
    expect(has(phone).at(-1)).toBe(true)
  })

  it("needs no shape that wasn't there as the inn was built", () => {
    const fresh = createInnScene(world)
    const show = (guests: GameState["guests"]) => {
      const state = { ...states[0], guests }
      fresh.show(still(state), "ann")
    }
    const newShapes = newShapesIn(fresh.scene)
    // In every room, on either side of the bed or both
    for (const [room, { guestDestination }] of Object.entries(
      world.guestRooms,
    )) {
      const own = world.rooms[room].fixtures.find(({ type }) => type === "bed")!
      for (const sides of [[0], [1], [0, 1]]) {
        show([{ ...guestIn(states[0]), room, place: guestDestination }])
        show(
          sides.map((side) => ({
            ...guestIn(states[0]),
            ...{ id: `${walkIn.id}-${side}`, room, doing: "sleeping" },
            place: spotInBed(own, side),
          })),
        )
        const added = newShapes()
        expect(added, `${room}, ${sides.join()}`).toHaveLength(0)
      }
    }
    fresh.dispose()
  })

  it("is in it at once with reduced motion", () => {
    showFrom(place, { guests: [] })
    const [, ...hips] = hipsOver(asleepFrom - 1, asleepFrom + 1, true)
    expect(hips[PICTURES - 1].distanceTo(seenLater())).toBeLessThan(0.01)
  })

  it("stays in what they sleep in when they are woken", () => {
    seenLater()
    const lookOf = () => named<SkinnedMesh>(walkIn.id).geometry
    const look = lookOf()
    const last = states.at(-1)!
    const guests = last.guests.map((guest) => {
      const { doing: _, ...awake } = guest
      void _
      return guest.id === walkIn.id ? { ...awake, doing: { upset: 0 } } : guest
    })
    const current = { ...last, step: last.step + 1, guests }
    inn.show({ previous: last, current, alpha: 0 }, "ann")
    expect(lookOf() === look).toBe(true)
  })

  it("lies under its quilt with nothing through it, in the dark", () => {
    seenLater()
    const quilt = find(inn.scene, `${bed.id}: slept in`) as Mesh
    const cloth = clothOf(quilt)
    const { z } = toSpace(bed)
    const under = cornersOf(named<SkinnedMesh>(walkIn.id)).filter(
      ({ joint, at }) => /body|Thigh|Shin|Foot/.test(joint) && at.z > z + 0.8,
    )
    expect(under.length).toBeGreaterThan(100)
    const through = under.filter(({ at }) => {
      const [hit] = new Raycaster(
        new Vector3(at.x, 3, at.z),
        new Vector3(0, -1, 0),
      ).intersectObject(cloth)
      return (hit?.point.y ?? -1) < at.y - 0.004
    })
    expect(through.map(({ joint, at }) => [joint, ...at.toArray()])).toEqual([])
  })

  it("changes nothing in how the others look, for whoever sees them first", () => {
    const lookOf = (id: string) => (find(inn.scene, id) as SkinnedMesh).geometry
    const { id } = sleepersIn(TWO)[1]
    showFrom(inside(TWO), { guests: [] })
    showFrom(inside(TWO))
    const before = lookOf(id)
    showFrom(inside(TWO), { guests: [] })
    // Even where they come first in the list
    showFrom(inside(TWO), { guests: states.at(-1)!.guests })
    expect(lookOf(id)).toBe(before)
  })
})
