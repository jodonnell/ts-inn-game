import type { ChoiceId } from "@/src/sim/dialogue"
import type { Direction, PlayerInput } from "@/src/sim/input"

/** What a key or button does. Directions go by the screen. */
export type Action = "up" | "down" | "left" | "right" | "interact"

/** Something a player holds in their hands: a keyboard or a gamepad. */
export type InputDevice = Readonly<{
  /** Looks at it again, for a device that doesn't tell of changes by itself. */
  update?: () => void
  held: () => ReadonlySet<Action>
  /** What went down since this was last asked, even if it is up again. */
  takePressed: () => ReadonlySet<Action>
  /** Forgets everything. What is still down counts once it goes down anew. */
  release: () => void
  /** Stops listening. */
  dispose: () => void
}>

/** Where a player's input comes from. */
export type InputSource = Readonly<{
  /** Looks at the devices again. Call it often, so no quick press is missed. */
  update: () => void
  /** What the player does in the next step. Each press is given only once. */
  takeInput: () => PlayerInput
  /**
   * Forgets everything, so what was pressed before the game or a menu could
   * take it does nothing. What is still down counts once it goes down anew.
   */
  release: () => void
}>

export type Controls = InputSource &
  Readonly<{
    /** Puts a choice picked on the screen into the next step's input. */
    choose: (choice: ChoiceId) => void
    /** Stops listening. */
    dispose: () => void
  }>

const directionOf = (value: number) => Math.sign(value) as Direction

/** One player's controls, from every device they can use. */
export const createControls = (devices: readonly InputDevice[]): Controls => {
  let choice: ChoiceId | null = null
  return {
    update: () => devices.forEach((device) => device.update?.()),
    takeInput() {
      const held = new Set(devices.flatMap((device) => [...device.held()]))
      const pressed = new Set(
        devices.flatMap((device) => [...device.takePressed()]),
      )
      // A direction that went down and up since the last step still counts.
      const down = held.union(pressed)
      const along = (forward: Action, back: Action) =>
        Number(down.has(forward)) - Number(down.has(back))
      const right = along("right", "left")
      const below = along("down", "up")
      const chosen = choice
      choice = null
      return {
        // The camera looks from the south-east: up the screen is north-west on
        // the map, and right is north-east.
        moveX: directionOf(right + below),
        moveY: directionOf(below - right),
        interactPressed: pressed.has("interact"),
        interactHeld: held.has("interact"),
        choice: chosen,
      }
    },
    release() {
      devices.forEach((device) => device.release())
      choice = null
    },
    choose(picked) {
      choice = picked
    },
    dispose: () => devices.forEach((device) => device.dispose()),
  }
}
