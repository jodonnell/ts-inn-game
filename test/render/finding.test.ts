import { BoxGeometry, Group, Mesh, Scene } from "three"
import { expect, it, vi } from "vitest"
import { boxAround, finderIn } from "./finding"

const named = (name: string) => Object.assign(new Group(), { name })

it("looks through a scene once for a thing, for as long as it is there", () => {
  const scene = new Scene()
  const [one, other] = [named("cup"), named("cup")]
  scene.add(one)
  const find = finderIn(scene)
  const looks = vi.spyOn(scene, "getObjectByName")
  expect(find("cup")).toBe(one)
  expect(find("cup")).toBe(one)
  expect(looks).toHaveBeenCalledTimes(1)
  // Taken away, renamed, or there only later
  scene.remove(one)
  expect(find("cup")).toBeUndefined()
  scene.add(other)
  expect(find("cup")).toBe(other)
  other.name = "mug"
  expect(find("cup")).toBeUndefined()
})

it("says where a thing is now, also if what it is in has moved", () => {
  const [scene, hand] = [new Scene(), new Group()]
  const cup = new Mesh(new BoxGeometry(2, 2, 2))
  scene.add(hand.add(cup))
  hand.position.x = 5
  const { min, max } = boxAround(cup)
  expect([min.x, max.x]).toEqual([4, 6])
})
