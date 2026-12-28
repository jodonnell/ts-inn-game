import { expect, it } from "vitest"
import { isFurther } from "@/src/shared/sim/state"

it("knows which state of a game is further on, also if its steps have begun again", () => {
  const inOrder = [
    { step: 0 },
    { step: 600 },
    { step: 0, begunAnew: 1 },
    { step: 300, begunAnew: 1 },
    { step: 1, begunAnew: 2 },
  ]
  inOrder.forEach((one, i) =>
    inOrder.forEach((other, j) => expect(isFurther(one, other)).toBe(i > j)),
  )
})
