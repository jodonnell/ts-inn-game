import { describe, expect, it, vi } from "vitest"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { Action } from "@/src/shared/session/devices"
import { createRefugeControls } from "@/src/game/session/refuge/refugeControls"
import type { Said } from "@/src/game/sim/refuge/talk"

const TALK: Said = {
  ...{ with: "cook", line: "cook.first" },
  choices: ["ask:way", "ask:self", "bye"],
}

const setUp = () => {
  let said: Said | null = null
  let isNight = false
  const listeners = new Set<(action: Action) => void>()
  let next: readonly Action[] = []
  const walks = { ...NO_INPUT, moveX: 1 as const, interactPressed: true }
  const release = vi.fn()
  const controls = createRefugeControls({
    fight: {
      takeInput() {
        for (const each of next) listeners.forEach((hear) => hear(each))
        next = []
        return walks
      },
      live: () => walks,
      release,
    },
    presses: {
      watchPresses(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
    talk: () => said,
    isTold: () => isNight,
  })
  const take = (...presses: Action[]) => {
    next = presses
    return controls.takeInput()
  }
  return {
    ...{ controls, take, release },
    /** Presses while the game doesn't ask, as under a menu. */
    pressUnasked: (action: Action) => listeners.forEach((hear) => hear(action)),
    ask: (to: Said | null) => (said = to),
    tell: () => (isNight = true),
    /** Long enough for a line to have been seen. */
    look: () => Array.from({ length: 6 }, () => take()),
  }
}

describe("the controls in the diner", () => {
  it("walk and act as ever while nobody talks", () => {
    const { take } = setUp()
    expect(take()).toMatchObject({ moveX: 1, interactPressed: true })
  })

  it("stand still while somebody talks, and pick by number", () => {
    const { ask, take, controls } = setUp()
    ask(TALK)
    expect(take()).toMatchObject({ moveX: 0, interactPressed: false })
    expect(controls.live()).toMatchObject({ moveX: 0 })
    expect(take("pick2").choice).toBe("ask:self")
    expect(take().choice).toBeNull()
  })

  it("move a mark up and down, and pick what is marked", () => {
    const { ask, take, look, controls } = setUp()
    const moved = vi.fn()
    controls.watchCursor(moved)
    ask(TALK)
    look()
    take("down")
    expect(controls.cursor()).toBe("ask:self")
    expect(moved).toHaveBeenCalled()
    take("up")
    take("answerUp")
    expect(controls.cursor()).toBe("bye")
    expect(take("interact").choice).toBe("bye")
  })

  it("don't take the press that began a talk, or one too soon, for an answer", () => {
    const { ask, take, look } = setUp()
    ask(TALK)
    expect(take("interact").choice).toBeNull()
    look()
    expect(take("interact").choice).toBe("ask:way")
  })

  it("take a click at any time", () => {
    const { ask, take, controls } = setUp()
    ask(TALK)
    take()
    controls.choose("bye")
    expect(take().choice).toBe("bye")
  })

  it("forget what was pressed in a menu over the talk", () => {
    const { ask, look, take, pressUnasked, controls, release } = setUp()
    ask(TALK)
    look()
    pressUnasked("interact")
    controls.release()
    expect(release).toHaveBeenCalled()
    expect(take().choice).toBeNull()
  })

  it("get up in the morning", () => {
    const { tell, take, look } = setUp()
    tell()
    look()
    expect(take("interact").choice).toBe("wake")
  })

  it("mark what there is to give too, but no number gives it", () => {
    const { ask, take, look, controls } = setUp()
    ask({ ...TALK, choices: ["ask:way", "bye", "give:food"] })
    look()
    expect(take("pick3").choice).toBeNull()
    take("up")
    expect(controls.cursor()).toBe("give:food")
    expect(take("interact").choice).toBe("give:food")
  })

  it("keep the mark on the same answer when a friend has another go", () => {
    const { ask, look, take, controls } = setUp()
    ask(TALK)
    look()
    take("down")
    ask({ ...TALK, choices: ["ask:self", "bye"] })
    take()
    expect(controls.cursor()).toBe("ask:self")
  })

  it("mark the way out once what was marked is gone, for nobody to do more than they meant", () => {
    const { ask, look, take, controls } = setUp()
    const door = { with: "door", line: "door.out" } as const
    ask({ ...door, choices: ["go", "make:frame", "make:vest", "bye"] })
    look()
    take("down")
    expect(controls.cursor()).toBe("make:frame")
    ask({ ...door, choices: ["go", "make:vest", "bye"] })
    expect(take("interact").choice).toBe("bye")
  })

  it("also mark to the left and right at the workbench, where all lies side by side", () => {
    const { ask, look, take, controls } = setUp()
    const bench = { with: "bench", line: "bench.waits" } as const
    ask({ ...bench, choices: ["make:frame", "make:vest", "bye"] })
    look()
    take("right")
    expect(controls.cursor()).toBe("make:vest")
    take("left")
    expect(controls.cursor()).toBe("make:frame")
    ask(TALK)
    look()
    take("right")
    expect(controls.cursor()).toBe("ask:way")
  })
})
