import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { isSpitting } from "@/src/outside/combat/sim/yard/foes"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import {
  meets,
  meetsCircle,
  TURN,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD, type Numbers } from "@/src/outside/combat/sim/yard/numbers"
import { flownTo } from "@/src/outside/combat/sim/yard/shots"
import { spitAt } from "@/src/outside/combat/sim/yard/spits"
import type { Foe, Shot, Yard } from "@/src/outside/combat/sim/yard/state"
import type { Point as Spot } from "@/src/shared/sim/places"
import { lump } from "@/src/shared/render/bodies"
import { flat } from "@/src/shared/render/shapes"

/*
 * All that flies, and what lies on the ground of it: shots, which are small, long and pale,
 * acid, which is big, round and green, and bullets that are meant for a player, which are red. Each kind is a single drawing.
 */

const UNITS = 3200
/** How high shots fly: that of a pistol held out. */
export const GUN = 0.64
const MOST = { shots: 220, spits: 160, bullets: 40, puddles: 200, lanes: 48 }
const TRAIL = 1.15

const angleOf = (way: number) => (way / TURN) * 2 * Math.PI
const UP = new Vector3(0, 1, 0)

/** How far a shot has flown at a moment, or null once there is nothing to be seen of it. */
export const shotFar = (
  arena: Arena,
  shot: Shot,
  foes: readonly Foe[],
  /** The last step, and the moment that is drawn. */
  step: number,
  now: number,
): number | null => {
  const { speed } = YARD.pistol
  const { range } = shot.arm ? RAID.arms[shot.arm] : YARD.pistol
  const flown = Math.max(0, now - shot.since) * speed
  if (shot.over) return flown < shot.over.far ? flown : null
  const known = Math.max(0, step - shot.since) * speed
  if (flown <= known) return flown
  // Ahead of the last step, it stops at what it is about to meet.
  const [from, to] = [
    flownTo(shot, known),
    flownTo(shot, Math.min(range, flown)),
  ]
  let share = meets(from, to, arena.stops ?? arena.things) ?? 1
  for (const foe of foes) {
    const met = meetsCircle(from, to, foe, YARD.foes[foe.kind].radius)
    if (met !== null && met < share) share = met
  }
  return known + (Math.min(range, flown) - known) * share
}

const puddleShape = () => {
  const edge = (size: number) =>
    Array.from({ length: 28 }, (_, i) => {
      const turn = (i / 28) * 2 * Math.PI
      const far =
        size * (1 + 0.09 * Math.sin(turn * 3 + 1) + 0.06 * Math.sin(turn * 7))
      return [Math.cos(turn) * far, Math.sin(turn) * far] as const
    })
  return [
    flat(edge(1), 0, 0x3d6b12),
    flat(edge(0.93), 0.004, 0x8fd61f),
    flat(edge(0.74), 0.008, 0x6cae17),
  ]
}

const instanced = (
  shape: BufferGeometry,
  material: Material,
  most: number,
  name: string,
) => {
  const mesh = new InstancedMesh(shape, material, most)
  mesh.name = name
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.count = 0
  return mesh
}

export const createFlying = (
  arena: Arena,
  /** What drips off acid in the air. */
  drip: (x: number, y: number, z: number) => void,
) => {
  const group = new Group()
  const bullet = new CylinderGeometry(0.5, 0.18, 1, 8).rotateZ(-Math.PI / 2)
  const core = new MeshBasicMaterial()
  core.color.setRGB(7, 5.4, 3.2)
  const glow = new MeshBasicMaterial({
    ...{ transparent: true, blending: AdditiveBlending, depthWrite: false },
  })
  glow.color.setRGB(0.95, 0.42, 0.1)
  const drop = lump([0, 0, 0], [1, 1, 1], 0xffffff, { sides: 12, rings: 8 })
  const slime = new MeshBasicMaterial()
  slime.color.setRGB(0.85, 2.1, 0.12)
  const aura = new MeshBasicMaterial({
    ...{ transparent: true, blending: AdditiveBlending, depthWrite: false },
  })
  aura.color.setRGB(0.1, 0.34, 0.02)
  const shadowed = new MeshBasicMaterial({
    ...{ color: 0x0a1206, transparent: true, opacity: 0.5, depthWrite: false },
  })
  const disc = flat(
    Array.from({ length: 20 }, (_, i) => {
      const turn = (i / 20) * 2 * Math.PI
      return [Math.cos(turn), Math.sin(turn)] as const
    }),
    ...([0, 0xffffff] as const),
  )
  const wet = new MeshBasicMaterial({ vertexColors: true })
  wet.color.setRGB(0.95, 0.95, 0.95)
  const layers = puddleShape()
  const strip = new PlaneGeometry(1, 1)
    .rotateX(-Math.PI / 2)
    .translate(0.5, 0, 0)
  const laneMaterial = new MeshBasicMaterial({
    ...{ transparent: true, blending: AdditiveBlending, depthWrite: false },
  })

  // Of those who hunt: red, for nobody to take one for a shot of their own
  const hostile = new MeshBasicMaterial()
  hostile.color.setRGB(8, 1.5, 1.2)
  const menace = new MeshBasicMaterial({
    ...{ transparent: true, blending: AdditiveBlending, depthWrite: false },
  })
  menace.color.setRGB(1.1, 0.08, 0.1)

  const shots = instanced(bullet, core, MOST.shots, "shot")
  const halos = instanced(bullet, glow, MOST.shots, "shotGlow")
  const bullets = instanced(bullet, hostile, MOST.bullets, "bullet")
  const trails = instanced(bullet, menace, MOST.bullets, "bulletGlow")
  const spits = instanced(drop, slime, MOST.spits, "acid")
  const auras = instanced(drop, aura, MOST.spits, "acidGlow")
  const shades = instanced(disc, shadowed, MOST.spits, "acidShade")
  const puddles = layers.map((layer) =>
    instanced(layer, wet, MOST.puddles, "puddle"),
  )
  const lanes = instanced(strip, laneMaterial, MOST.lanes, "lane")
  const all = [
    ...[shots, halos, bullets, trails, spits, auras, shades],
    ...[...puddles, lanes],
  ]
  group.add(...all)

  const matrix = new Matrix4()
  const place = new Vector3()
  const size = new Vector3()
  const turn = new Quaternion()
  const color = new Color()
  const put = (
    mesh: InstancedMesh,
    at: number,
    [x, y, z]: readonly [number, number, number],
    angle: number,
    [wide, tall, deep]: readonly [number, number, number],
  ) => {
    turn.setFromAxisAngle(UP, -angle)
    matrix.compose(place.set(x, y, z), turn, size.set(wide, tall, deep))
    mesh.setMatrixAt(at, matrix)
  }
  const finish = (mesh: InstancedMesh, count: number) => {
    mesh.count = count
    mesh.visible = count > 0
    if (count > 0) mesh.instanceMatrix.needsUpdate = true
  }

  const showShots = (yard: Yard, step: number, now: number) => {
    const foes = Object.values(yard.foes)
    let i = 0
    for (const id in yard.shots) {
      if (i >= MOST.shots) break
      const shot = yard.shots[id]
      const far = shotFar(arena, shot, foes, step, now)
      if (far === null) continue
      const head = far / UNITS
      const long = Math.max(0.28, Math.min(TRAIL, head))
      const angle = angleOf(shot.way)
      const middle = head - long / 2 + 0.1
      const x = shot.x / UNITS + Math.cos(angle) * middle
      const z = shot.y / UNITS + Math.sin(angle) * middle
      put(shots, i, [x, GUN, z], angle, [long, 0.1, 0.1])
      put(halos, i, [x, GUN, z], angle, [long * 1.15, 0.3, 0.3])
      i += 1
    }
    finish(shots, i)
    finish(halos, i)
  }
  let dripped = 0
  const showSpits = (
    yard: Yard,
    now: number,
    passed: number,
    at: (id: string, foe: Foe) => Spot,
  ) => {
    const { speed, range } = YARD.spit
    dripped += passed
    const drips = dripped > 0.05
    if (drips) dripped = 0
    let i = 0
    let shot = 0
    for (const id in yard.spits) {
      if (i >= MOST.spits) break
      const spit = yard.spits[id]
      if (spit.is) {
        if (shot >= MOST.bullets) continue
        const flown = spitAt(spit, now, YARD)
        const turn = angleOf(spit.way)
        const head = Math.hypot(flown.x - spit.x, flown.y - spit.y) / UNITS
        const tail = Math.max(0.3, Math.min(TRAIL, head))
        const x = flown.x / UNITS - (Math.cos(turn) * tail) / 2
        const z = flown.y / UNITS - (Math.sin(turn) * tail) / 2
        put(bullets, shot, [x, GUN, z], turn, [tail, 0.09, 0.09])
        put(trails, shot, [x, GUN, z], turn, [tail * 1.1, 0.26, 0.26])
        shot += 1
        continue
      }
      const far = Math.min(range, Math.max(0, now - spit.since) * speed)
      const angle = angleOf(spit.way)
      const x = (spit.x + Math.cos(angle) * far) / UNITS
      const z = (spit.y + Math.sin(angle) * far) / UNITS
      const share = far / range
      const y = 0.75 + 0.12 * Math.sin(share * Math.PI) - 0.45 * share ** 6
      const wobble = Math.sin(now * 1.7 + i * 2) * 0.14
      const r = 0.23 * Math.min(1, 0.55 + (now - spit.since) * 0.25)
      put(spits, i, [x, y, z], angle, [
        r * (1.12 + wobble),
        r * (1 - wobble),
        r,
      ])
      put(auras, i, [x, y, z], angle, [r * 1.9, r * 1.9, r * 1.9])
      put(shades, i, [x, 0.03, z], angle, [r * 1.2, 1, r * 1.2])
      if (drips) drip(x, y, z)
      i += 1
    }
    // What is about to be spat grows at their mouths: it is the sign to get out of the way.
    finish(bullets, shot)
    finish(trails, shot)
    for (const id in yard.foes) {
      const foe = yard.foes[id]
      if (foe.kind === "glazed") continue
      if (foe.does !== "warns" || !isSpitting(foe) || i >= MOST.spits) continue
      const { warns, radius } = YARD.foes[foe.kind]
      const share = Math.min(1, Math.max(0, (now - foe.since) / warns))
      const angle = angleOf(foe.way)
      const place = at(id, foe)
      const [x, z] = [
        (place.x + Math.cos(angle) * radius) / UNITS,
        (place.y + Math.sin(angle) * radius) / UNITS,
      ]
      const y = foe.kind === "last" ? 1.6 : 0.85
      const r = (foe.kind === "last" ? 0.42 : 0.22) * share ** 1.5
      put(spits, i, [x, y, z], angle, [r, r, r])
      put(auras, i, [x, y, z], angle, [r * 1.9, r * 1.9, r * 1.9])
      put(shades, i, [x, 0.03, z], angle, [r, 1, r])
      i += 1
    }
    for (const mesh of [spits, auras, shades]) finish(mesh, i)
  }
  const showPuddles = (yard: Yard, now: number) => {
    const { lasts, radius } = YARD.puddle
    let i = 0
    for (const id in yard.puddles) {
      if (i >= MOST.puddles) break
      const { x, y, since } = yard.puddles[id]
      const age = now - since
      const comes = Math.min(1, 0.35 + age / 4)
      const goes = Math.min(1, Math.max(0, (lasts - age) / 16))
      const r = (radius / UNITS) * comes * (0.25 + 0.75 * goes)
      const breathes = 1 + Math.sin(now * 0.3 + i) * 0.025
      layers.forEach((_, layer) =>
        put(
          puddles[layer],
          i,
          [x / UNITS, 0.018 + (i % 5) * 0.002, y / UNITS],
          ...([i * 1.7, [r * breathes, 1, r / breathes]] as const),
        ),
      )
      i += 1
    }
    for (const mesh of puddles) finish(mesh, i)
  }
  /** Where somebody is about to run, or shoots, as light on the ground. */
  const showLanes = (
    yard: Yard,
    now: number,
    at: (id: string, foe: Foe) => Spot,
    /** Those that the rules go by there. */
    { foes }: Pick<Numbers, "foes"> = YARD,
  ) => {
    let i = 0
    for (const id in yard.foes) {
      const foe = yard.foes[id]
      const kind = foes[foe.kind]
      if (foe.does === "warns" && foe.kind === "glazed" && i < MOST.lanes) {
        const { x, y } = at(id, foe)
        const { warns, fixed } = kind
        const share = Math.min(1, Math.max(0, (now - foe.since) / warns))
        const { range, muzzle } = YARD.bullet
        const angle = angleOf(foe.way)
        const from = {
          x: x + Math.cos(angle) * muzzle,
          y: y + Math.sin(angle) * muzzle,
        }
        const to = flownTo({ ...from, way: foe.way, since: foe.since }, range)
        const far = meets(from, to, arena.stops ?? arena.things) ?? 1
        // It jumps up once they don't move the gun any more: out of the way now.
        const isSoon = share > 1 - fixed / warns
        put(lanes, i, [from.x / UNITS, 0.04, from.y / UNITS], angle, [
          ...([(range / UNITS) * far, 1, isSoon ? 0.1 : 0.06] as const),
        ])
        const strong = isSoon ? 1 : 0.18 + 0.3 * share
        lanes.setColorAt(i, color.setRGB(strong, strong * 0.07, strong * 0.1))
        i += 1
        continue
      }
      const isRun = "run" in kind && kind.run.speed > 0 && !isSpitting(foe)
      if (foe.does !== "warns" || !isRun || i >= MOST.lanes) continue
      const share = Math.min(1, Math.max(0, (now - foe.since) / kind.warns))
      const { x, y } = at(id, foe)
      const long = (kind.run.speed * kind.run.steps) / UNITS
      const wide = (kind.radius * 2) / UNITS
      const angle = angleOf(foe.way)
      put(lanes, i, [x / UNITS, 0.035, y / UNITS], angle, [
        ...([long * (0.15 + 0.85 * share), 1, wide] as const),
      ])
      const isSoon = share > 1 - kind.fixed / kind.warns
      const strong = isSoon ? 0.62 : 0.14 + 0.2 * share
      lanes.setColorAt(i, color.setRGB(strong, strong * 0.2, strong * 0.06))
      i += 1
    }
    finish(lanes, i)
    if (i > 0) lanes.instanceColor!.needsUpdate = true
  }
  // So that its shader has colours from the start
  lanes.setColorAt(0, color.setRGB(0, 0, 0))

  return {
    group,
    showShots,
    showSpits,
    showPuddles,
    showLanes,
    showEverything() {
      matrix.makeScale(0, 0, 0)
      for (const mesh of all) {
        mesh.setMatrixAt(0, matrix)
        finish(mesh, 1)
      }
    },
    dispose() {
      for (const mesh of all) mesh.dispose()
      for (const shape of [bullet, drop, disc, strip, ...layers])
        shape.dispose()
      for (const each of [
        hostile,
        menace,
        core,
        glow,
        slime,
        aura,
        shadowed,
        wet,
        laneMaterial,
      ])
        each.dispose()
    },
  }
}

/** Rings on the ground under players, and the cross of who aims with a stick. */
export const createMarks = (players: readonly string[], ownId: string) => {
  const group = new Group()
  const ring = new RingGeometry(0.36, 0.43, 32).rotateX(-Math.PI / 2)
  const cross = new RingGeometry(0.13, 0.18, 24).rotateX(-Math.PI / 2)
  const materials = players.map((id) => {
    const material = new MeshBasicMaterial({
      ...{ transparent: true, blending: AdditiveBlending, depthWrite: false },
    })
    if (id === ownId) material.color.setRGB(0.32, 0.4, 0.62)
    else material.color.setRGB(0.5, 0.22, 0.42)
    return material
  })
  const rings = new Map(
    players.map((id, i) => {
      const mesh = new Mesh(ring, materials[i])
      mesh.position.y = 0.045
      group.add(mesh)
      return [id, mesh]
    }),
  )
  const bright = new MeshBasicMaterial({ depthTest: false, transparent: true })
  bright.color.setRGB(2.4, 2.1, 1.5)
  const aim = new Mesh(cross, bright)
  aim.renderOrder = 9
  group.add(aim)
  return {
    group,
    /** Call it before the rings of all who are there are shown. */
    begin() {
      for (const mesh of rings.values()) mesh.visible = false
    },
    showRing(id: string, x: number, z: number, isShown: boolean) {
      const mesh = rings.get(id)
      if (!mesh) return
      mesh.visible = isShown
      mesh.position.set(x, 0.045, z)
    },
    showCross(at: Readonly<{ x: number; z: number }> | null) {
      aim.visible = at !== null
      if (at) aim.position.set(at.x, GUN, at.z)
    },
    dispose() {
      for (const each of [ring, cross, bright, ...materials]) each.dispose()
    },
  }
}
