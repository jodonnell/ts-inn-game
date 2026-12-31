import { expect, it } from "vitest"
import { createPilot, droneBetween } from "@/src/game/session/spotter/pilot"
import type { Action, InputSource } from "@/src/shared/session/devices"
import { NO_INPUT } from "@/src/shared/sim/input"

const base: InputSource = {
  ...{ update() {}, release() {} },
  takeInput: () => ({ ...NO_INPUT, moveX: 1, runs: true }),
}
const pilot = () => {
  const held = new Set<Action>()
  const page = new EventTarget()
  const made = createPilot(base, { held: () => held }, page)
  const press = (type: string, code: string) =>
    page.dispatchEvent(Object.assign(new Event(type), { code }))
  return { ...made, held, press, page }
}

it("flies by the keys that one walks with, and runs nowhere", () => {
  expect(pilot().takeInput(null)).toEqual({ ...NO_INPUT, moveX: 1 })
})

it("goes up and down for as long as a key or a bumper is held", () => {
  const { press, takeInput, held } = pilot()
  press("keydown", "Space")
  expect(takeInput(null)).toMatchObject({ climbs: 1 })
  expect(takeInput(null)).toMatchObject({ climbs: 1 })
  press("keyup", "Space")
  expect(takeInput(null)).not.toHaveProperty("climbs")
  press("keydown", "ShiftLeft")
  expect(takeInput(null)).toMatchObject({ climbs: -1 })
  press("keyup", "ShiftLeft")
  held.add("zoomOut")
  expect(takeInput(null)).toMatchObject({ climbs: 1 })
})

it("goes up a while for a turn of the wheel, and then stops", () => {
  const { page, takeInput } = pilot()
  page.dispatchEvent(Object.assign(new Event("wheel"), { deltaY: 100 }))
  expect(takeInput(null)).toMatchObject({ climbs: 1 })
  for (let i = 0; i < 60; i += 1) takeInput(null)
  expect(takeInput(null)).not.toHaveProperty("climbs")
})

it("rings once for a click", () => {
  const { ring, takeInput } = pilot()
  ring()
  expect(takeInput(null).interactPressed).toBe(true)
  expect(takeInput(null).interactPressed).toBe(false)
})

it("rings neither for a key nor for a click while that is on hold, also not later", () => {
  let isHeld = true
  const presses = {
    ...base,
    takeInput: () => ({ ...NO_INPUT, interactPressed: isHeld }),
  }
  const { ring, takeInput } = createPilot(
    presses,
    { held: () => new Set() },
    new EventTarget(),
    () => isHeld,
  )
  ring()
  expect(takeInput(null).interactPressed).toBe(false)
  isHeld = false
  expect(takeInput(null).interactPressed).toBe(false)
  ring()
  expect(takeInput(null).interactPressed).toBe(true)
})

it("gives a code once", () => {
  const { say, takeInput } = pilot()
  say("code:1234")
  expect(takeInput(null).choice).toBe("code:1234")
  expect(takeInput(null).choice).toBeNull()
})

it("forgets what was held once the window is left", () => {
  const { press, takeInput, page } = pilot()
  press("keydown", "Space")
  page.dispatchEvent(new Event("blur"))
  expect(takeInput(null)).not.toHaveProperty("climbs")
})

it("has no menu open by the mouse, as that hides which keys are let go", () => {
  const page = new EventTarget()
  const base = { update() {}, takeInput: () => NO_INPUT, release() {} }
  const pilot = createPilot(base, { held: () => new Set() }, page)
  const click = () => {
    const event = new Event("contextmenu", { cancelable: true })
    page.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(click()).toBe(true)
  pilot.dispose()
  expect(click()).toBe(false)
})

it("is seen between two steps, as the camera would jerk along with it otherwise", () => {
  const goes = { x: 0, y: 0, up: 0 }
  const was = { x: 1000, y: 2000, up: 100, goes }
  const is = { x: 2000, y: 1000, up: 200, goes }
  expect(droneBetween(was, is, 0)).toEqual({ x: 1000, y: 2000, up: 100 })
  expect(droneBetween(was, is, 0.5)).toEqual({ x: 1500, y: 1500, up: 150 })
  expect(droneBetween(was, is, 1)).toEqual({ x: 2000, y: 1000, up: 200 })
})
