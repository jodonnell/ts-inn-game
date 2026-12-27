import { relative } from "node:path"
import { defineConfig, mergeConfig } from "vitest/config"
import { BaseSequencer, type TestSpecification } from "vitest/node"
import onPc from "../../vite.config"
import SECONDS from "./seconds.json" with { type: "json" }
import { dealOut, slowestFirst } from "./shards"

/* The unit tests as they run at GitHub: split evenly over its machines. */

/** Splits and sorts by how long files take, in place of how many and how big they are. */
class EvenShards extends BaseSequencer {
  private readonly nameOf = ({ moduleId }: TestSpecification) =>
    relative(this.ctx.config.root, moduleId)

  override async shard(specs: TestSpecification[]) {
    const { shard } = this.ctx.config
    if (!shard) return specs
    const dealt = dealOut(specs.map(this.nameOf), shard.count, SECONDS)
    const own = new Set(dealt[shard.index - 1])
    return specs.filter((each) => own.has(this.nameOf(each)))
  }

  override async sort(specs: TestSpecification[]) {
    const sorted = slowestFirst(specs.map(this.nameOf), SECONDS)
    const places = new Map(sorted.map((name, i) => [name, i]))
    const placeOf = (spec: TestSpecification) =>
      places.get(this.nameOf(spec)) ?? 0
    return specs.toSorted((one, other) => placeOf(one) - placeOf(other))
  }
}

export default defineConfig((env) =>
  mergeConfig(onPc(env), {
    test: { sequence: { sequencer: EvenShards } },
  }),
)
