import { readFileSync } from "node:fs"
import { relative } from "node:path"
import { configDefaults, defineConfig, mergeConfig } from "vitest/config"
import { BaseSequencer, type TestSpecification } from "vitest/node"
import onPc from "../../vite.config"
import SECONDS from "./seconds.json" with { type: "json" }
import { dealOut } from "./shards"

/*
 * The unit tests as they run at GitHub: split evenly over its machines, and without those
 * that are left to the PC.
 */

/** Too slow for these machines: run them on the PC with `npm run test:left`. */
const LEFT_TO_PC = readFileSync(
  new URL("leftToPc.txt", import.meta.url),
  "utf8",
)
  .split("\n")
  .filter(Boolean)

/** Splits by how long files take, in place of how many there are. */
class EvenShards extends BaseSequencer {
  override async shard(specs: TestSpecification[]) {
    const { root, shard } = this.ctx.config
    if (!shard) return specs
    const nameOf = ({ moduleId }: TestSpecification) => relative(root, moduleId)
    const dealt = dealOut(specs.map(nameOf), shard.count, SECONDS)
    const own = new Set(dealt[shard.index - 1])
    return specs.filter((each) => own.has(nameOf(each)))
  }
}

export default defineConfig((env) =>
  mergeConfig(onPc(env), {
    test: {
      exclude: [...configDefaults.exclude, ...LEFT_TO_PC],
      sequence: { sequencer: EvenShards },
    },
  }),
)
