import { expect, it } from "vitest"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { deedOf } from "@/src/render/doing"
import { innWorld } from "@/src/sim/rooms"
import { until } from "../sim/days"
import { dayOfWork, worker } from "../sim/working"

it("shows a guest who makes up a room bent over what they do there", () => {
  const isAtBed = (state: ReturnType<typeof dayOfWork>) =>
    state.guests
      .find(({ id }) => id === worker.id)
      ?.works?.busy?.id.startsWith("bed") === true
  const state = until(dayOfWork(), isAtBed)
  const who = { kind: "guest", id: worker.id } as const
  expect(deedOf(innWorld, state, who, CONFIG).pose).toBe("makeBed")
})
