import type { Action, InputDevice, InputSource, Presses } from "./devices"
import type { Direction } from "@/src/shared/sim/input"

export type Controls = InputSource &
  Presses &
  Readonly<{
    /** Stops listening. */
    dispose: () => void
  }>

const directionOf = (value: number) => Math.sign(value) as Direction

/** One player's controls, from every device they can use. */
export const createControls = (devices: readonly InputDevice[]): Controls => {
  /** How many presses of it have yet to go into a step, which each has one of. */
  let cheats = 0
  const pressWatchers = new Set<(action: Action) => void>()

  const takePresses = () => {
    const presses = devices.flatMap((device) => device.takePressed())
    for (const action of presses) {
      if (action === "cheat") cheats += 1
      pressWatchers.forEach((watcher) => watcher(action))
    }
    return presses
  }

  return {
    update: () => devices.forEach((device) => device.update?.()),
    takeInput() {
      const held = new Set(devices.flatMap((device) => [...device.held()]))
      const pressed = new Set(takePresses())
      // A direction that went down and up since the last step still counts.
      const down = held.union(pressed)
      const has = (action: Action) => down.has(action)
      const along = (forward: boolean, back: boolean) =>
        Number(forward) - Number(back)
      const right = along(has("right"), has("left"))
      const below = along(
        has("down") || has("answerDown"),
        has("up") || has("answerUp"),
      )
      const [moveX, moveY] = [right + below, below - right].map(directionOf)
      const runs = held.has("run") && (moveX !== 0 || moveY !== 0)
      const cheatsNow = cheats > 0
      if (cheatsNow) cheats -= 1
      return {
        // The camera looks from the south-east: up the screen is north-west on
        // the map, and right is north-east.
        ...{ moveX, moveY },
        ...(runs && { runs: true }),
        ...(cheatsNow && { cheats: true }),
        interactPressed: pressed.has("interact"),
        interactHeld: held.has("interact"),
        choice: null,
      }
    },
    release() {
      devices.forEach((device) => device.release())
      cheats = 0
    },
    isFastForward: () =>
      devices.some((device) => device.held().has("fastForward")),
    watchPresses(listener) {
      pressWatchers.add(listener)
      return () => pressWatchers.delete(listener)
    },
    dispose: () => devices.forEach((device) => device.dispose()),
  }
}
