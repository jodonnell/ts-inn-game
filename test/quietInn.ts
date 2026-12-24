import { innPlan } from "@/src/sim/rooms"
import { quietOf } from "./quietPlan"
import { buildWorld } from "@/src/sim/buildWorld"

/*
 * The inn on a quiet night, for tests of rules that need free rooms. How the
 * real one starts is tested in sim/busyStart.test.ts.
 */

export const quietPlan = quietOf(innPlan)
export const quietInn = buildWorld(quietPlan)
