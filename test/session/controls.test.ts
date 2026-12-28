import { beforeEach, describe, expect, it, vi } from "vitest"
import { createControls, type Controls } from "@/src/session/controls"
import type { Action, InputDevice } from "@/src/shared/session/devices"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import type { Asked } from "@/src/sim/report"
import { told } from "./told"

/** A device whose keys go down and up by hand. */
const fakeDevice = () => {
  const held = new Set<Action>()
  const pressed: Action[] = []
  const calls: string[] = []
  const device: InputDevice = {
    update: () => calls.push("update"),
    held: () => held,
    takePressed: () => pressed.splice(0),
    release: () => calls.push("release"),
    dispose: () => calls.push("dispose"),
  }
  return {
    device,
    calls,
    press(...actions: Action[]) {
      for (const action of actions) {
        held.add(action)
        pressed.push(action)
      }
    },
    letGo(...actions: Action[]) {
      actions.forEach((action) => held.delete(action))
    },
  }
}

describe("the controls", () => {
  let keyboard: ReturnType<typeof fakeDevice>
  let gamepad: ReturnType<typeof fakeDevice>
  let controls: Controls
  beforeEach(() => {
    keyboard = fakeDevice()
    gamepad = fakeDevice()
    controls = createControls([keyboard.device, gamepad.device])
  })

  it("does nothing while nothing is down", () => {
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("tells of each press once, until nobody asks any more", () => {
    const heard: Action[] = []
    const stop = controls.watchPresses((action) => heard.push(action))
    gamepad.press("menu")
    controls.takeInput(null)
    controls.takeInput(null)
    expect(heard).toEqual(["menu"])
    stop()
    gamepad.press("menu")
    controls.takeInput(null)
    expect(heard).toEqual(["menu"])
  })

  // The camera looks from the south-east: up the screen is north-west.
  it.each<[Action[], number, number]>([
    [["up"], -1, -1],
    [["right"], 1, -1],
    [["down"], 1, 1],
    [["left"], -1, 1],
    [["up", "right"], 0, -1],
    [["down", "right"], 1, 0],
    [["down", "left"], 0, 1],
    [["up", "left"], -1, 0],
    [["up", "down"], 0, 0],
    [["left", "right"], 0, 0],
    [["up", "down", "right"], 1, -1],
    [["up", "down", "left", "right"], 0, 0],
    // With nothing to answer, the arrows walk too.
    [["answerUp"], -1, -1],
    [["answerDown", "right"], 1, 0],
    [["answerUp", "down"], 0, 0],
    [["pick1"], 0, 0],
  ])("walks %j as %i, %i on the map", (actions, moveX, moveY) => {
    keyboard.press(...actions)
    expect(controls.takeInput(null)).toEqual({ ...NO_INPUT, moveX, moveY })
    expect(controls.takeInput(null)).toEqual({ ...NO_INPUT, moveX, moveY })
  })

  it("walks a step for a direction that is already let go", () => {
    keyboard.press("up")
    keyboard.letGo("up")
    expect(controls.takeInput(null)).toMatchObject({ moveX: -1, moveY: -1 })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("runs while run is held, wherever they go", () => {
    keyboard.press("run", "up")
    const walks = { ...NO_INPUT, moveX: -1, moveY: -1 }
    expect(controls.takeInput(null)).toEqual({ ...walks, runs: true })
    expect(controls.takeInput(null)).toEqual({ ...walks, runs: true })
    keyboard.letGo("run")
    expect(controls.takeInput(null)).toEqual(walks)
  })

  it("does nothing with run alone", () => {
    keyboard.press("run")
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("fast-forwards while that is held, and does nothing else in the game", () => {
    expect(controls.isFastForward?.()).toBe(false)
    keyboard.press("fastForward")
    expect(controls.isFastForward?.()).toBe(true)
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
    expect(controls.isFastForward?.()).toBe(true)
    keyboard.letGo("fastForward")
    expect(controls.isFastForward?.()).toBe(false)
  })

  it("cheats once for each press, one in each step, and runs on", () => {
    const runs = { ...NO_INPUT, moveX: 1, moveY: -1, runs: true }
    keyboard.press("run", "right", "cheat", "cheat")
    expect(controls.takeInput(null)).toEqual({ ...runs, cheats: true })
    expect(controls.takeInput(null)).toEqual({ ...runs, cheats: true })
    expect(controls.takeInput(null)).toEqual(runs)
  })

  it("cheats while something is asked, also as the screen is clicked", () => {
    const asked = told("needsRoom")
    controls.takeInput(asked)
    keyboard.press("cheat")
    controls.confirm()
    const { cheats, choice } = controls.takeInput(asked)
    expect([cheats, choice]).toEqual([true, asked.choices[0]])
    expect(controls.takeInput(asked).cheats).toBeUndefined()
  })

  it("forgets a cheat that was pressed before all was let go", () => {
    keyboard.press("cheat", "cheat")
    controls.takeInput(null)
    controls.release()
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("combines what is down on every device", () => {
    keyboard.press("up")
    gamepad.press("right")
    expect(controls.takeInput(null)).toMatchObject({ moveX: 0, moveY: -1 })
  })

  it("presses interact once, and then holds it", () => {
    keyboard.press("interact")
    const held = { ...NO_INPUT, interactHeld: true }
    expect(controls.takeInput(null)).toEqual({ ...held, interactPressed: true })
    expect(controls.takeInput(null)).toEqual(held)
    keyboard.letGo("interact")
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("still presses interact if it is already up again, without holding", () => {
    gamepad.press("interact")
    gamepad.letGo("interact")
    expect(controls.takeInput(null)).toEqual({
      ...NO_INPUT,
      interactPressed: true,
    })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("takes a press on each device before a step as one", () => {
    keyboard.press("interact")
    gamepad.press("interact")
    expect(controls.takeInput(null).interactPressed).toBe(true)
    expect(controls.takeInput(null).interactPressed).toBe(false)
  })

  it("takes several presses on one device before a step as one", () => {
    for (let i = 0; i < 2; i += 1) {
      keyboard.press("interact")
      keyboard.letGo("interact")
    }
    expect(controls.takeInput(null).interactPressed).toBe(true)
    expect(controls.takeInput(null).interactPressed).toBe(false)
  })

  it("puts a choice into the next input only", () => {
    controls.choose("noRoomTonight")
    expect(controls.takeInput(null)).toEqual({
      ...NO_INPUT,
      choice: "noRoomTonight",
    })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("looks at every device again", () => {
    controls.update()
    expect(keyboard.calls).toEqual(["update"])
    expect(gamepad.calls).toEqual(["update"])
  })

  it("lets go of everything, a choice too", () => {
    controls.choose("noRoomTonight")
    controls.release()
    expect(keyboard.calls).toEqual(["release"])
    expect(gamepad.calls).toEqual(["release"])
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })

  it("disposes of every device", () => {
    controls.dispose()
    expect(keyboard.calls).toEqual(["dispose"])
    expect(gamepad.calls).toEqual(["dispose"])
  })

  describe("while the player is asked something", () => {
    const [first, second, third, last] = [
      ...(["weHaveRoom", "offerOther"] as const),
      ...(["giveBooked", "noRoomTonight"] as const),
    ]
    /** More answers than there are at once, to go through. */
    const choices = [first, second, third, last]
    const question = { line: "needsRoom", choices } as const
    const asked = () => controls.takeInput(question)
    const tap = (action: Action, device = keyboard) => {
      device.press(action)
      device.letGo(action)
    }
    beforeEach(() => {
      asked()
    })

    it("has a cursor on the first choice, and otherwise none", () => {
      expect(controls.cursor()).toBe(first)
      controls.takeInput(told("willWait"))
      expect(controls.cursor()).toBeNull()
      asked()
      controls.takeInput(null)
      expect(controls.cursor()).toBeNull()
    })

    it("moves the cursor up and down, once for a press, going around", () => {
      keyboard.press("answerDown")
      asked()
      expect(controls.cursor()).toBe(second)
      asked()
      expect(controls.cursor()).toBe(second)
      tap("answerUp", gamepad)
      asked()
      expect(controls.cursor()).toBe(first)
      tap("answerUp")
      asked()
      expect(controls.cursor()).toBe(last)
      tap("answerDown")
      asked()
      expect(controls.cursor()).toBe(first)
    })

    it("picks the choice at the cursor, and uses the press up on it", () => {
      tap("answerDown")
      asked()
      keyboard.press("interact")
      expect(asked()).toEqual({
        ...NO_INPUT,
        interactHeld: true,
        choice: second,
      })
      expect(asked()).toEqual({ ...NO_INPUT, interactHeld: true })
    })

    it.each<[Action[], string, string]>([
      [["interact", "answerDown"], first, first],
      [["answerDown", "interact"], second, second],
      [["answerDown", "answerDown", "interact"], third, third],
      [["answerDown", "interact", "answerDown", "interact"], second, second],
    ])("takes presses within a step in order: %j", (actions, picked, at) => {
      actions.forEach((action) => tap(action))
      expect(asked().choice).toBe(picked)
      expect(controls.cursor()).toBe(at)
      expect(asked()).toEqual(NO_INPUT)
    })

    it("leaves interact for what is in reach, and answers with the rest", () => {
      const asked = { ...question, interactActs: true }
      controls.takeInput(asked)
      keyboard.press("interact")
      const acts = { interactPressed: true, choice: null }
      expect(controls.takeInput(asked)).toMatchObject(acts)
      expect(controls.takeInput(asked)).toMatchObject({
        ...{ interactPressed: false, interactHeld: true, choice: null },
      })
      // Also with the mouse over an answer before the step
      keyboard.press("interact")
      controls.pointAt(asked.choices[1])
      expect(controls.takeInput(asked)).toMatchObject(acts)
      keyboard.press("pick2", "interact")
      expect(controls.takeInput(asked)).toMatchObject({
        ...{ interactPressed: true, choice: asked.choices[1] },
      })
    })

    it("moves once for each press within a step", () => {
      tap("answerDown")
      tap("answerDown")
      expect(asked()).toEqual(NO_INPUT)
      expect(controls.cursor()).toBe(third)
    })

    it("confirms the choice at the cursor, after what was pressed before", () => {
      controls.confirm()
      expect(asked().choice).toBe(first)
      tap("answerDown")
      controls.confirm()
      tap("answerDown")
      expect(asked()).toEqual({ ...NO_INPUT, choice: second })
      expect(controls.cursor()).toBe(second)
      expect(asked()).toEqual(NO_INPUT)
    })

    it("confirms nothing where there is no choice", () => {
      controls.takeInput(told("willWait"))
      controls.confirm()
      expect(controls.takeInput(told("willWait"))).toEqual(NO_INPUT)
    })

    it("lets the mouse come after what was pressed before it", () => {
      tap("answerDown")
      controls.pointAt(first)
      tap("interact")
      expect(asked().choice).toBe(first)
      tap("interact")
      controls.choose(second)
      expect(asked().choice).toBe(first)
    })

    it("has the cursor on a choice that is clicked", () => {
      controls.choose(second)
      expect(controls.cursor()).toBe(second)
    })

    it("has it there too if the click came before the first step", () => {
      controls.takeInput(null)
      controls.choose(second)
      expect(asked().choice).toBe(second)
      expect(controls.cursor()).toBe(second)
    })

    it("starts from the first choice again when asked again", () => {
      tap("answerDown")
      asked()
      controls.takeInput(null)
      asked()
      expect(controls.cursor()).toBe(first)
    })

    it("only goes over the choices that are there", () => {
      const some = { line: "needsRoom", choices: [second, last] } as const
      controls.takeInput(null)
      controls.takeInput(some)
      expect(controls.cursor()).toBe(second)
      for (const at of [last, second]) {
        tap("answerDown")
        controls.takeInput(some)
        expect(controls.cursor()).toBe(at)
      }
      controls.pointAt(first)
      expect(controls.cursor()).toBe(second)
    })

    it("stays on a choice as others come and go, until that one goes", () => {
      const after = (choices: readonly ChoiceId[]) => {
        controls.takeInput({ line: "needsRoom", choices })
        return controls.cursor()
      }
      tap("answerDown")
      expect(after([first, second])).toBe(second)
      expect(after([last, second])).toBe(second)
      expect(after([last, third])).toBe(last)
      expect(after([])).toBeNull()
    })

    it("doesn't pick with the press that opened the conversation", () => {
      controls.takeInput(null)
      keyboard.press("interact")
      expect(controls.takeInput(null).interactPressed).toBe(true)
      expect(asked()).toEqual({ ...NO_INPUT, interactHeld: true })
    })

    it("can be pointed at a choice, which is then at the cursor", () => {
      controls.pointAt(second)
      expect(controls.cursor()).toBe(second)
      tap("interact")
      expect(asked().choice).toBe(second)
    })

    it("can't be pointed at something that isn't a choice now", () => {
      controls.takeInput(told("willWait"))
      controls.pointAt(second)
      expect(controls.cursor()).toBeNull()
    })

    it("takes a click on a choice over a press at the cursor", () => {
      controls.choose(second)
      tap("interact")
      expect(asked()).toEqual({ ...NO_INPUT, choice: second })
      expect(asked()).toEqual(NO_INPUT)
    })

    it("doesn't walk with the up and down that move the cursor", () => {
      keyboard.press("answerDown")
      expect(asked()).toEqual(NO_INPUT)
      expect(asked()).toEqual(NO_INPUT)
      expect(controls.cursor()).toBe(second)
    })

    it("moves it with the other up and down too on a page, where nobody walks", () => {
      const shop = { line: "shop", choices: ["goodNight", "runningShoes"] }
      const page = shop as unknown as Asked
      controls.takeInput(page)
      keyboard.press("down")
      expect(controls.takeInput(page).choice).toBeNull()
      expect(controls.cursor()).toBe("runningShoes")
    })

    it("walks with the other up and down, and leaves the cursor", () => {
      keyboard.press("down", "left")
      expect(asked()).toEqual({ ...NO_INPUT, moveY: 1 })
      expect(controls.cursor()).toBe(first)
    })

    it.each<[Action, ChoiceId]>([
      ["pick1", first],
      ["pick2", second],
      ["pick3", third],
      ["pick4", last],
    ])("picks with %s the choice of that number", (action, choice) => {
      tap(action)
      expect(asked()).toEqual({ ...NO_INPUT, choice })
      expect(controls.cursor()).toBe(choice)
    })

    it("picks nothing with a number past the last choice", () => {
      const two = { line: "needsRoom", choices: [first, second] } as const
      controls.takeInput(two)
      tap("pick3")
      expect(controls.takeInput(two)).toEqual(NO_INPUT)
      expect(controls.cursor()).toBe(first)
    })

    it("says they'll be right with the guest, with Q or a click", () => {
      tap("rightWithYou")
      expect(asked()).toEqual({ ...NO_INPUT, choice: "rightWithYou" })
      expect(asked()).toEqual(NO_INPUT)
      controls.choose("rightWithYou")
      expect(asked()).toEqual({ ...NO_INPUT, choice: "rightWithYou" })
    })

    it("takes Q or an answer, whichever came first within a step", () => {
      tap("pick2")
      tap("rightWithYou")
      expect(asked().choice).toBe(second)
      tap("rightWithYou")
      tap("pick2")
      expect(asked().choice).toBe("rightWithYou")
    })

    it("says they'll be right with the guest with Q while the guest still asks", () => {
      const asking = { line: "needsRoom", choices: [] } as const
      controls.takeInput(asking)
      tap("rightWithYou")
      expect(controls.takeInput(asking)).toEqual({
        ...NO_INPUT,
        choice: "rightWithYou",
      })
      // E isn't an answer before there are any.
      tap("interact")
      expect(controls.takeInput(asking).choice).toBeNull()
    })

    it("does nothing with Q where there is nothing to answer", () => {
      const report = { line: "report", choices: ["goOn"] } as const
      for (const each of [told("willWait"), report, null]) {
        controls.takeInput(each)
        tap("rightWithYou")
        expect(controls.takeInput(each)).toEqual(NO_INPUT)
      }
    })

    it("doesn't close the report with a number", () => {
      const report = { line: "report", choices: ["goOn"] } as const
      controls.takeInput(report)
      tap("pick1")
      expect(controls.takeInput(report)).toEqual(NO_INPUT)
    })

    it("starts on leaving the shop, and buys only what is marked", () => {
      const shop = {
        line: "shop",
        choices: ["goodNight", "runningShoes"],
      } as const
      controls.takeInput(shop)
      expect(controls.cursor()).toBe("goodNight")
      tap("pick2")
      expect(controls.takeInput(shop).choice).toBeNull()
      tap("answerUp")
      tap("interact")
      expect(controls.takeInput(shop).choice).toBe("runningShoes")
    })

    it("walks off from the shop by day, where the arrows still move the mark", () => {
      const shop = {
        line: "shop",
        choices: ["closeShop", "runningShoes", "goodBroom"],
      } as unknown as Asked
      controls.takeInput(shop)
      keyboard.press("down")
      const { moveX, moveY } = controls.takeInput(shop)
      expect([moveX, moveY]).toEqual([1, 1])
      expect(controls.cursor()).toBe("closeShop")
      keyboard.letGo("down")
      controls.takeInput(shop)
      keyboard.press("answerDown")
      const next = controls.takeInput(shop)
      expect([next.moveX, next.moveY]).toEqual([0, 0])
      expect(controls.cursor()).toBe("runningShoes")
    })

    describe("in the shop, one page of its shelves at a time", () => {
      const shop = {
        line: "shop",
        choices: ["goodNight", "runningShoes", "bigCoffeeMachine", "fullDays"],
        leaves: [
          ["runningShoes"],
          ["bigCoffeeMachine"],
          ["fullDays", "coffeeBreaks"],
        ],
      } as const satisfies Asked
      const step = () => controls.takeInput(shop).choice
      beforeEach(() => void step())

      it("goes up and down on the open page only, and past the way out", () => {
        const seen = Array.from({ length: 3 }, () => {
          tap("answerDown")
          step()
          return controls.cursor()
        })
        expect(seen).toEqual(["runningShoes", "goodNight", "runningShoes"])
      })

      it("turns pages with left and right, round and round, with the way out still marked", () => {
        expect(controls.leaf()).toBe(0)
        const seen = (["right", "right", "right", "left"] as const).map(
          (way) => {
            tap(way)
            expect(step()).toBeNull()
            expect(controls.cursor()).toBe("goodNight")
            return controls.leaf()
          },
        )
        expect(seen).toEqual([1, 2, 0, 2])
      })

      it("goes on to the first thing of the next page from one of this", () => {
        tap("answerDown")
        tap("right")
        step()
        expect(controls.cursor()).toBe("bigCoffeeMachine")
        // With nothing on it that they can buy
        const poor = { ...shop, choices: ["goodNight", "bigCoffeeMachine"] }
        controls.takeInput(poor as Asked)
        tap("right")
        controls.takeInput(poor as Asked)
        expect(controls.cursor()).toBe("goodNight")
      })

      it("takes presses within a step in their order", () => {
        for (const action of ["answerDown", "interact", "right"] as const)
          tap(action)
        expect(step()).toBe("runningShoes")
        expect(controls.leaf()).toBe(1)
      })

      it.each([[[]], [["answerDown"]]] as const)(
        "picks nothing on a page that has yet to be seen, after %j",
        (before) => {
          for (const action of [...before, "right", "interact"] as const)
            tap(action)
          expect(step()).toBeNull()
          expect(controls.leaf()).toBe(1)
          const marked = controls.cursor()
          tap("interact")
          expect(step()).toBe(marked)
        },
      )

      it("picks nothing there with Enter or after a click on its shelf either", () => {
        tap("right")
        controls.confirm()
        expect(controls.leaf()).toBe(1)
        expect(step()).toBeNull()
        controls.turnTo(2)
        tap("interact")
        expect(step()).toBeNull()
        controls.confirm()
        expect(step()).toBe("goodNight")
      })

      it("goes up and down with what walks elsewhere too, once for each press", () => {
        keyboard.press("down")
        step()
        expect(controls.cursor()).toBe("runningShoes")
        for (let i = 0; i < 5; i += 1) step()
        expect(controls.cursor()).toBe("runningShoes")
        keyboard.letGo("down")
        tap("up")
        step()
        expect(controls.cursor()).toBe("goodNight")
      })

      it("turns one page for each press, however long it is held", () => {
        keyboard.press("right")
        for (let i = 0; i < 5; i += 1) step()
        expect(controls.leaf()).toBe(1)
      })

      it("opens a page that is clicked, also while nothing can be picked", () => {
        const listener = vi.fn()
        controls.watchCursor(listener)
        controls.takeInput({ ...shop, choices: [] })
        listener.mockClear()
        controls.turnTo(1)
        expect(listener).toHaveBeenCalled()
        expect(controls.leaf()).toBe(1)
        step()
        expect(controls.leaf()).toBe(1)
        expect(controls.cursor()).toBe("goodNight")
      })

      it("is on its last page if the one that was open is gone", () => {
        controls.turnTo(2)
        controls.takeInput({ ...shop, leaves: shop.leaves.slice(0, 2) })
        expect(controls.leaf()).toBe(1)
      })

      it("begins on the first page each time it opens", () => {
        controls.turnTo(2)
        controls.takeInput(null)
        step()
        expect(controls.leaf()).toBe(0)
      })
    })

    it("picks only the first of the numbers pressed within a step", () => {
      tap("pick2")
      tap("pick1")
      expect(asked().choice).toBe(second)
    })

    it("tells when the cursor moves, until that is stopped", () => {
      const listener = vi.fn()
      const stop = controls.watchCursor(listener)
      asked()
      expect(listener).not.toHaveBeenCalled()
      tap("answerDown")
      asked()
      expect(listener).toHaveBeenCalledTimes(1)
      controls.pointAt(second)
      expect(listener).toHaveBeenCalledTimes(1)
      controls.pointAt(first)
      expect(listener).toHaveBeenCalledTimes(2)
      stop()
      controls.takeInput(null)
      expect(listener).toHaveBeenCalledTimes(2)
    })
  })

  it("asks once to skip the reveal of the report with a click, unless all is let go", () => {
    controls.skip()
    expect(controls.takeInput(null)).toEqual({
      ...NO_INPUT,
      interactPressed: true,
    })
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
    controls.skip()
    controls.release()
    expect(controls.takeInput(null)).toEqual(NO_INPUT)
  })
})
