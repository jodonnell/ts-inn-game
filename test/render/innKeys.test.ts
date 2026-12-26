import { describe, expect, it } from "vitest"
import { SkinnedMesh, Vector3, type Object3D, type Scene } from "three"
import { JOINTS } from "@/src/shared/render/figures"
import { BODY } from "@/src/shared/render/stance"
import { toSpace, type SpacePoint } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"
import type { GameState, Guest } from "@/src/sim/state"
import { isStuck } from "@/src/sim/walking"
import type { Point, Rect } from "@/src/sim/world"
import {
  createSight,
  isInSight,
  nearlyInSight,
  seenAt,
  shownIn,
  standingPartsOf,
} from "../shared/render/looking"
import {
  at,
  cornerOf,
  ON_RACK,
  game,
  guestAt,
  hall,
  lobby,
  room3,
  room1,
  later,
  builtInn,
  sceneOf,
  find,
  spotOf,
} from "./shownInn"
import { still } from "./still"

describe("keys", () => {
  const key = "key of room-3"
  const slot = innWorld.guestRooms["room-3"].keySlot

  it("hang on their own hooks, which stay when a key is gone", () => {
    const state = game({ ann: lobby })
    const { scene, show } = sceneOf(state)
    const onHook = spotOf(scene, key)
    expect(onHook.x).toBeCloseTo(
      (slot.x + slot.width / 2) / CONFIG.unitsPerTile,
    )
    const wall = cornerOf("lobby").z + 4
    expect(onHook.z).toBeGreaterThan(wall)
    expect(onHook.z).toBeLessThan(wall + 0.3)
    expect(isInSight(scene, onHook)).toBe(true)
    // Clear of the next
    const next = spotOf(scene, "key of room-4").x
    expect(next).toBeGreaterThan(onHook.x + slot.width / CONFIG.unitsPerTile)

    const keys = {
      ...state.keys,
      "room-3": { kind: "player", id: "bob" },
    } as const
    show(still(game({ ann: lobby, bob: room3 }, { keys })), "ann")
    expect(shownIn(scene)).not.toContain(key)
    expect(shownIn(scene)).toEqual(
      expect.arrayContaining(["key of room-1", "key rack"]),
    )
  })

  it("hang on the hook of another room for as long as one does", () => {
    const keys = { ...ON_RACK, "room-4": { kind: "guest", id: "gus" } } as const
    const state = game({ ann: lobby }, { keys })
    const wrongHook = { key: "room-3", hook: "room-4" }
    const { scene, show } = sceneOf(state)
    const own = spotOf(scene, key)
    show(still({ ...state, wrongHook }), "ann")
    const wrong = spotOf(scene, key)
    const theirs = innWorld.guestRooms["room-4"].keySlot
    expect(wrong.x).toBeCloseTo(
      (theirs.x + theirs.width / 2) / CONFIG.unitsPerTile,
    )
    expect(shownIn(scene)).not.toContain("key of room-4")
    show(still(state), "ann")
    expect(spotOf(scene, key)).toEqual(own)
  })

  /** The eight ways people walk, as steps on the map. */
  const WAYS = [-1, 0, 1].flatMap((x) =>
    [-1, 0, 1].flatMap((y) => (x === 0 && y === 0 ? [] : [{ x, y }])),
  )
  /** On the ring of a key, its shaft and its tag. */
  const PARTS = [
    [0.1, 0],
    [0, -0.2],
    [-0.12, -0.2],
  ]

  it("are in the hand of the player who carries them, in sight", () => {
    const places = { ann: room3, bob: room3 }
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "player", id: "bob" },
    } as const
    const state = game(places, { keys, guests: [guestAt(room3)] })
    const { scene, show } = sceneOf(state)
    expect(shownIn(scene)).toContain(key)
    expect(shownIn(scene)).not.toContain("key of room-1")

    // Whichever way they face.
    for (const { x, y } of WAYS) {
      const there = {
        ...room3,
        x: room3.x + x * 600,
        y: room3.y + y * 600,
      }
      show(still(state), "ann")
      show(later(still(game({ ...places, bob: there }, { keys }))), "ann")
      for (const name of ["ann", "gus"]) {
        const other = scene.getObjectByName(name)
        if (other) other.visible = false
      }
      const carried = find(scene, key)
      for (const [right, up] of PARTS) {
        const part = carried.localToWorld(new Vector3(right, up, 0))
        const where = `${right}, ${up} of it facing ${x}, ${y}`
        expect(seenAt(carried, part), where).toBe(key)
        expect(isInSight(find(scene, "bob"), part), where).toBe(true)
      }
      // At the end of an arm, and over the hips
      const held = spotOf(scene, key).sub(spotOf(scene, "bob"))
      expect(held.y).toBeGreaterThan(0.7)
      expect(Math.hypot(held.x, held.z)).toBeLessThan(0.6)
      expect(Math.hypot(held.x, held.z)).toBeGreaterThan(0.3)
    }
  })

  it("aren't seen on the guest who has them, nor in how they hold their hands", () => {
    const handsWith = (holder: GameState["keys"][string]) => {
      const keys = { ...ON_RACK, "room-3": holder }
      const state = game({ ann: room3 }, { keys, guests: [guestAt(room3)] })
      const { scene, show } = sceneOf(state)
      show(later(still(state)), "ann")
      const names = shownIn(scene)
      expect(names).toContain("gus")
      expect(names).not.toContain(key)
      const { bones } = (find(scene, "gus") as SkinnedMesh).skeleton
      return (["leftForearm", "rightForearm"] as const).map((name) =>
        bones[JOINTS.indexOf(name)].getWorldPosition(new Vector3()).toArray(),
      )
    }
    expect(handsWith({ kind: "guest", id: "gus" })).toEqual(handsWith("rack"))
  })

  it("are out again in the hand of a guest who checks out at the desk", () => {
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "guest", id: "gus" },
    } as const
    const seenWith = (plan: Guest["plan"]) => {
      const guests = [{ ...guestAt(lobby), plan, room: "room-3" }]
      const { scene, show } = sceneOf(game({ ann: lobby }, { keys, guests }))
      show(later(still(game({ ann: lobby }, { keys, guests }))), "ann")
      return shownIn(scene)
    }
    expect(seenWith("bringKey")).not.toContain(key)
    expect(seenWith("checkOut")).toContain(key)
  })

  /** Who serves there has their hands behind the counter, but goes on having what is in them. */
  const isBehindBar = (map: string, { x, y }: Point) =>
    innWorld.rooms[map].furniture.some(
      (piece) =>
        piece.kind === "counter" &&
        x > piece.x - CONFIG.unitsPerTile &&
        y < piece.y,
    )

  it.each(Object.keys(innWorld.rooms))(
    "are in sight wherever in %s someone stands with one",
    (map) => {
      const room = innWorld.rooms[map]
      const keys = {
        ...ON_RACK,
        "room-3": { kind: "player", id: "ann" },
      } as const
      const { scene, show } = builtInn()
      // On the floor of the room
      const [start] = Object.values(room.markers)
      const facing = WAYS.map(({ x, y }) => {
        show(still(game({ ann: start }, { keys })), "ann")
        const there = { ...start, x: start.x + x * 600, y: start.y + y * 600 }
        show(later(still(game({ ann: there }, { keys }))), "ann")
        scene.updateMatrixWorld()
        const carried = find(scene, key)
        return [
          ...PARTS.map(([right, up]) =>
            carried
              .localToWorld(new Vector3(right, up, 0))
              .sub(find(scene, "ann").position),
          ),
          // Their chest and head
          ...[new Vector3(0, 0.8, 0), new Vector3(0, 1.2, 0)],
        ]
      })
      // Only they move: what is around them can be looked through once.
      // The cart can be pushed away, and isn't part of the room.
      for (const name of ["ann", key, "cart"]) find(scene, name).visible = false
      // A hair beside counts too, so that where the room is can't decide it
      const standing = standingPartsOf(scene).filter(({ visible }) => visible)
      const sightPast = (parts: readonly Object3D[]) => {
        const sights = parts.map((part) => nearlyInSight(createSight(part)))
        return (point: SpacePoint) => sights.every((isSeen) => isSeen(point))
      }
      const isPastDoors = sightPast(standing)
      for (const part of standing) part.visible = false
      const isPastRoom = nearlyInSight(createSight(scene))
      for (const part of standing) part.visible = true
      let spots = 0
      for (const floor of room.floors) {
        // From as near to the walls as anyone gets, two fifths of a tile at a time
        const edge = CONFIG.playerHalfSize + 1
        for (let right = edge; right <= floor.width - edge; right += 1280) {
          for (let down = edge; down <= floor.height - edge; down += 1280) {
            const spot = { x: floor.x + right, y: floor.y + down }
            if (isStuck(spot, room, CONFIG)) continue
            spots += 1
            if (isBehindBar(map, spot)) continue
            const { x, z } = toSpace(spot)
            const isHidden = facing
              .flat()
              .some((part) => !isPastDoors(part.clone().add({ x, y: 0, z })))
            // With them there, a door before them is seen through.
            if (isHidden)
              show(still(game({ ann: spot }, { keys })), "ann", true)
            const isPastThem = isHidden ? sightPast(standing) : () => true
            facing.forEach((parts, way) =>
              parts.forEach((part, i) => {
                const { x: east, y: south } = WAYS[way]
                const where = `part ${i} at ${x}, ${z}, facing ${east}, ${south}`
                const point = part.clone().add({ x, y: 0, z })
                expect(isPastRoom(point), where).toBe(true)
                expect(isPastThem(point), `${where}, past doors`).toBe(true)
              }),
            )
          }
        }
      }
      // At least one to each tile of floor, but between junk, where only some are wide enough
      const tilesOf = (areas: readonly Rect[] = []) =>
        areas.reduce(
          (sum, { width, height }) =>
            sum + (width * height) / CONFIG.unitsPerTile ** 2,
          0,
        )
      const free = tilesOf(room.floors) - tilesOf(room.junk)
      expect(spots).toBeGreaterThan(room.junk ? free / 2 : free)
    },
  )

  describe("of someone who walks about", () => {
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "player", id: "ann" },
    } as const
    /** Where the key is from whoever has it. */
    const held = (scene: Scene) => spotOf(scene, key).sub(spotOf(scene, "ann"))
    const north = { ...room3, y: room3.y - 600 }

    it("are in the raised hand at once when they come through a door", () => {
      // Into the hallway, through a door at its back, so they face into it
      // as someone drawn there at first does.
      const { scene, show } = sceneOf(game({ ann: room3 }, { keys }))
      const walked = later(still(game({ ann: north }, { keys })))
      show(walked, "ann")
      const step = walked.current.step + 1
      const arrived = game({ ann: hall }, { keys, step })
      show(still(arrived), "ann")
      const after = held(scene)
      const before = held(sceneOf(arrived).scene)
      expect(after.distanceTo(before)).toBeCloseTo(0, 5)
    })

    /** Draws states, each for so many steps, at three pictures a step. */
    const play = (parts: readonly (readonly [GameState, number])[]) => {
      const { scene, show } = builtInn()
      const [first] = parts[0]
      show(still(first), "ann")
      let previous = later(still(first)).current
      const spots: Vector3[] = []
      const shown: boolean[] = []
      for (const [state, steps] of parts) {
        for (let i = 0; i < steps; i += 1) {
          const moved = state.players.map((player) => {
            const { x = 0, y = 0 } = goes.get(state) ?? {}
            const was = previous.players.find(({ id }) => id === player.id)!
            const place =
              x || y
                ? { ...was.place, x: was.place.x + x, y: was.place.y + y }
                : player.place
            return { ...player, place }
          })
          const current = {
            ...{ ...state, players: moved },
            step: previous.step + 1,
          }
          for (const alpha of [1 / 3, 2 / 3, 1]) {
            show({ previous, current, alpha }, "ann")
            spots.push(spotOf(scene, key))
            shown.push(find(scene, key).visible)
          }
          previous = current
        }
      }
      const jumps = spots.slice(1).map((spot, i) => spot.distanceTo(spots[i]))
      return { scene, spots, shown, furthest: Math.max(...jumps) }
    }
    /** How far players walk in each step of a state, if they do. */
    const goes = new Map<GameState, { x: number; y: number }>()
    const going = (state: GameState, x: number, y: number) => {
      const copy = { ...state }
      goes.set(copy, { x, y })
      return copy
    }

    /** A key on its way from one to another, and the hands of people. */
    const watch = (from: GameState, to: GameState, isCalm = false) => {
      const { scene, show } = builtInn()
      show(still(from), "ann", isCalm)
      show(later(still(from)), "ann", isCalm)
      const { step } = later(still(from)).current
      for (const alpha of [1 / 3, 2 / 3]) {
        show({ ...later(still(from)), alpha }, "ann", isCalm)
      }
      const spots: Vector3[] = [spotOf(scene, key)]
      const turns = [find(scene, key).rotation.y]
      const hands: Record<string, Vector3>[] = []
      const shown: boolean[] = []
      for (let i = 0; i <= 60; i += 1) {
        const now = { ...to, step: step + 1 + Math.floor(i / 3) }
        show({ ...still(now), alpha: (i % 3) / 3 }, "ann", isCalm)
        spots.push(spotOf(scene, key))
        turns.push(find(scene, key).rotation.y)
        shown.push(find(scene, key).visible)
        hands.push(
          Object.fromEntries(
            now.players.concat(now.guests as never).map(({ id }) => {
              const { bones } = (find(scene, id) as SkinnedMesh).skeleton
              const ends = (["leftForearm", "rightForearm"] as const).map(
                (name) =>
                  bones[JOINTS.indexOf(name)].localToWorld(
                    new Vector3(0, -BODY.arm.lower, 0),
                  ),
              )
              // The one that is nearer to the key as it is now
              const [near] = ends.toSorted(
                (a, b) =>
                  a.distanceTo(spots.at(-1)!) - b.distanceTo(spots.at(-1)!),
              )
              return [id, near]
            }),
          ),
        )
      }
      const jumps = spots.slice(1).map((spot, i) => spot.distanceTo(spots[i]))
      const turned = turns.slice(1).map((turn, i) => Math.abs(turn - turns[i]))
      // It doesn't turn all at once either.
      if (!isCalm) expect(Math.max(...turned)).toBeLessThan(0.2)
      return { scene, spots, hands, shown, furthest: Math.max(...jumps) }
    }
    const onHook = () => spotOf(sceneOf(game({ ann: byRack })).scene, key)
    /** Half a tile to the right of the key's hook */
    const byRack = at(
      "lobby",
      (slot.x + slot.width / 2 - innWorld.rooms.lobby.x) / CONFIG.unitsPerTile +
        0.5,
      5,
    )

    it("are reached for on their hook, and come to the hand", () => {
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const taking = watch(without, withKey)
      const hook = onHook()
      expect(taking.spots[1].distanceTo(hook)).toBeLessThan(0.05)
      expect(taking.furthest).toBeLessThan(0.25)
      const after = taking.spots.at(-1)!
      expect(
        after.distanceTo(spotOf(sceneOf(withKey).scene, "ann")),
      ).toBeLessThan(1.3)
      // The hand goes up to the hook, and they look there.
      const reach = Math.min(
        ...taking.hands.map(({ ann }) => ann.distanceTo(hook)),
      )
      expect(reach).toBeLessThan(toSpace(byRack, 0.75).z - hook.z)

      const putBack = watch(withKey, without)
      expect(putBack.spots[1].distanceTo(putBack.spots[0])).toBeLessThan(0.25)
      expect(putBack.furthest).toBeLessThan(0.25)
      expect(putBack.spots.at(-1)!.distanceTo(hook)).toBeLessThan(0.001)
    })

    it("go from a player's hand to the guest's, as both reach out", () => {
      const place = { ...hall, x: hall.x + 4000 }
      const before = game({ ann: hall }, { keys, guests: [guestAt(place)] })
      const after = {
        ...before,
        keys: { ...keys, "room-3": { kind: "guest", id: "gus" } },
        players: [
          {
            ...before.players[0],
            talk: { guest: "gus", line: "assigned", since: 0 },
          },
        ],
      } as GameState
      const { spots, hands, furthest, scene, shown } = watch(before, after)
      expect(furthest).toBeLessThan(0.25)
      // They put it away once they have it.
      expect(shown[0]).toBe(true)
      expect(shown.at(-1)).toBe(false)
      expect(shown.lastIndexOf(true) + 1).toBe(shown.indexOf(false))
      const gap = Math.min(...hands.map(({ ann, gus }) => ann.distanceTo(gus)))
      expect(gap).toBeLessThan(0.5)
      const gus = spotOf(scene, "gus")
      expect(spots.at(-1)!.distanceTo(gus)).toBeLessThan(1.3)
      expect(Math.abs(spots.at(-1)!.x - gus.x)).toBeLessThan(0.6)
    })

    const handsOf = (scene: Scene, id: string) => {
      const { bones } = (find(scene, id) as SkinnedMesh).skeleton
      return (["leftForearm", "rightForearm"] as const).map((name) =>
        bones[JOINTS.indexOf(name)].localToWorld(
          new Vector3(0, -BODY.arm.lower, 0),
        ),
      )
    }

    it("don't jump when they are put back as soon as they are taken", () => {
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      for (const steps of [1, 2, 4, 6, 8, 10]) {
        const { spots, furthest } = play([
          ...([
            [without, 4],
            [withKey, steps],
            [without, 30],
          ] as const),
        ])
        expect(furthest, `after ${steps} steps`).toBeLessThan(0.25)
        expect(spots.at(-1)!.distanceTo(onHook())).toBeLessThan(0.001)
      }
    })

    it("don't jump when either of the two walks off", () => {
      const place = { ...hall, x: hall.x + 4000 }
      const before = game({ ann: hall }, { keys, guests: [guestAt(place)] })
      const after: GameState = {
        ...before,
        keys: { ...keys, "room-3": { kind: "guest", id: "gus" } },
      }
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const { playerSpeed } = CONFIG
      for (const steps of [1, 2, 4, 6, 8, 10]) {
        const given = play([
          ...([
            [before, 4],
            [after, steps],
          ] as const),
          [going(after, -playerSpeed, 0), 25],
        ])
        expect(given.furthest, `given, ${steps} steps`).toBeLessThan(0.25)
        const gus = spotOf(given.scene, "gus")
        expect(given.spots.at(-1)!.distanceTo(gus)).toBeLessThan(1.3)

        const taken = play([
          ...([
            [without, 4],
            [withKey, steps],
          ] as const),
          [going(withKey, 0, playerSpeed), 8],
        ])
        expect(taken.furthest, `taken, ${steps} steps`).toBeLessThan(0.35)
      }
    })

    it("are let go of by those who go through a door", () => {
      const place = { ...hall, x: hall.x + 4000 }
      const guests = [guestAt(place)]
      const given = {
        ...keys,
        "room-3": { kind: "guest", id: "gus" },
      } as const
      const [free, taken] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const cases = [
        // From the lobby, with no door between, they face into the room.
        ["the hook", free, taken, game({ ann: room3 }, { keys }), 0],
        // From the hallway, away from the door in Room 3's front wall
        [
          "the guest",
          game({ ann: hall }, { keys, guests }),
          game({ ann: hall }, { keys: given, guests }),
          game({ ann: room3 }, { keys: given, guests }),
          Math.PI,
        ],
      ] as const
      for (const [what, before, after, gone, heading] of cases) {
        const start = [
          ...([
            [before, 4],
            [after, 3],
          ] as const),
        ]
        const soon = play([...start, [gone, 6]]).scene
        // At once
        expect(Math.abs(find(soon, "ann").rotation.y), what).toBeCloseTo(
          heading,
        )
        const who = what === "the hook" ? ["ann"] : ["ann", "gus"]
        const nowOf = new Map(who.map((id) => [id, handsOf(soon, id)]))
        const { scene } = play([...start, [gone, 60]])
        for (const id of who) {
          const [now, then] = [nowOf.get(id)!, handsOf(scene, id)]
          now.forEach((hand, i) =>
            expect(hand.distanceTo(then[i]), `${id}, ${what}`).toBeLessThan(
              0.06,
            ),
          )
        }
      }
    })

    it("are there at once with reduced motion", () => {
      const [without, withKey] = [{}, { keys }].map((changes) =>
        game({ ann: byRack }, changes),
      )
      const { spots } = watch(withKey, without, true)
      expect(spots[1].distanceTo(onHook())).toBeLessThan(0.001)
    })

    it("go over into the other hand without a jump", () => {
      const { scene, show } = sceneOf(game({ ann: north }, { keys }))
      show(later(still(game({ ann: north }, { keys }))), "ann")
      const start = held(scene)
      let last = start
      let furthest = 0
      const { step } = later(still(game({ ann: north }))).current
      for (let i = 1; i <= 40; i += 1) {
        // Ten pictures in each step of the game
        const state = game(
          { ann: { ...north, y: north.y - 600 } },
          { keys, step: step + Math.floor(i / 10) },
        )
        show({ ...still(state), alpha: (i % 10) / 10 }, "ann")
        const now = held(scene)
        furthest = Math.max(furthest, now.distanceTo(last))
        last = now
      }
      expect(last.distanceTo(start)).toBeGreaterThan(0.05)
      expect(furthest).toBeLessThan(0.15)
    })
  })

  it("hang nowhere else when the one who has them is in another room", () => {
    const keys = {
      ...ON_RACK,
      "room-3": { kind: "guest", id: "gus" },
    } as const
    const { scene } = sceneOf(
      game({ ann: room1 }, { keys, guests: [guestAt(room3)] }),
    )
    expect(shownIn(scene)).not.toContain(key)
  })
})
