import type {
  Action,
  InputDevice,
  InputSource,
} from "@/src/shared/session/devices"
import type { Direction } from "@/src/shared/sim/input"

/** The controls of a mode that has nobody to talk to: one walks, runs and does things. */
export const createToyControls = (
  devices: readonly InputDevice[] = [],
): InputSource &
  Readonly<{ watchPresses: () => () => void; dispose: () => void }> => {
  const heldNow = () => devices.flatMap(({ held }) => [...held()])
  const way = (more: boolean, less: boolean) =>
    (Number(more) - Number(less)) as Direction
  return {
    update: () => devices.forEach(({ update }) => update?.()),
    takeInput() {
      const pressed = devices.flatMap((device) => device.takePressed())
      // A key that is up again by now was pressed all the same.
      const now = new Set<Action>([...pressed, ...heldNow()])
      const right = way(now.has("right"), now.has("left"))
      const down = way(
        now.has("down") || now.has("answerDown"),
        now.has("up") || now.has("answerUp"),
      )
      return {
        // Up the screen is north-west on the map, and right is north-east.
        moveX: Math.sign(right + down) as Direction,
        moveY: Math.sign(down - right) as Direction,
        ...(now.has("run") && { runs: true }),
        interactPressed: pressed.includes("interact"),
        interactHeld: now.has("interact"),
        choice: null,
      }
    },
    release: () => devices.forEach((device) => device.release()),
    isFastForward: () => heldNow().includes("fastForward"),
    watchPresses: () => () => {},
    dispose: () => devices.forEach((device) => device.dispose()),
  }
}
