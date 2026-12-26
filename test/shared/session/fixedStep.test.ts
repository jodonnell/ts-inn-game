import { describe, expect, it } from "vitest"
import { createFixedStepClock } from "@/src/shared/session/fixedStep"

const setup = (speed?: () => number) => {
  let steps = 0
  const clock = createFixedStepClock(
    50,
    () => {
      steps += 1
    },
    speed,
  )
  return { clock, steps: () => steps }
}

describe("the fixed-step clock", () => {
  it("runs a step each time enough time has gone by, and keeps the rest", () => {
    const { clock, steps } = setup()
    clock.reset(1000)

    clock.advance(1049)
    expect(steps()).toBe(0)
    clock.advance(1050)
    expect(steps()).toBe(1)
    clock.advance(1130)
    expect(steps()).toBe(2)
    clock.advance(1150)
    expect(steps()).toBe(3)
  })

  it("tells how much of a step has gone by since the last one", () => {
    const { clock } = setup()
    clock.reset(0)
    clock.advance(60)

    expect(clock.alpha(60)).toBeCloseTo(0.2)
    expect(clock.alpha(80)).toBeCloseTo(0.6)
    expect(clock.alpha(500)).toBe(1)
  })

  it("drops the time of a long stall instead of catching up on it", () => {
    const { clock, steps } = setup()
    clock.reset(0)

    clock.advance(60_020)
    expect(steps()).toBe(5)
    expect(clock.alpha(60_020)).toBeCloseTo(0.4)
    clock.advance(60_050)
    expect(steps()).toBe(6)
  })

  it("runs more steps in the same time while it is sped up", () => {
    let speed = 1
    const { clock, steps } = setup(() => speed)
    clock.reset(0)

    clock.advance(50)
    expect(steps()).toBe(1)
    speed = 10
    clock.advance(102)
    expect(steps()).toBe(11)
    expect(clock.alpha(102)).toBeCloseTo(0.4)
    expect(clock.alpha(104)).toBeCloseTo(0.8)
    speed = 1
    clock.advance(132)
    expect(steps()).toBe(12)
  })

  it("lets a sped-up stall catch up on as much time as any other", () => {
    const { clock, steps } = setup(() => 10)
    clock.reset(0)

    clock.advance(60_000)
    expect(steps()).toBe(50)
  })

  it("can start part of the way through a step", () => {
    const { clock, steps } = setup()
    clock.reset(1000, 0.75)

    expect(clock.alpha(1000)).toBeCloseTo(0.75)
    clock.advance(1012)
    expect(steps()).toBe(0)
    clock.advance(1013)
    expect(steps()).toBe(1)
  })

  it("ignores time going backwards", () => {
    const { clock, steps } = setup()
    clock.reset(100)

    clock.advance(40)
    expect(clock.alpha(30)).toBe(0)
    clock.advance(90)
    expect(steps()).toBe(1)
  })

  it("doesn't start another step from inside a step", () => {
    const order: string[] = []
    const clock = createFixedStepClock(50, () => {
      order.push("begin")
      clock.advance(200)
      order.push("end")
    })
    clock.reset(0)

    clock.advance(100)
    expect(order).toEqual(["begin", "end", "begin", "end"])
  })

  it("goes on after a step that fails, and passes the error on", () => {
    let steps = 0
    const clock = createFixedStepClock(50, () => {
      steps += 1
      if (steps === 1) throw new Error("broken step")
    })
    clock.reset(0)

    expect(() => clock.advance(50)).toThrow("broken step")
    clock.advance(100)
    expect(steps).toBe(2)
  })
})
