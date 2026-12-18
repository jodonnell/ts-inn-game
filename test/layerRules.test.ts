import { beforeAll, describe, expect, it } from "vitest"
import { ESLint } from "eslint"

/*
 * Checks eslint.config.js by linting small sources placed in each src/ folder.
 * The rules are restated here on purpose, so the test catches a config that
 * drifts from them.
 */

const MAY_IMPORT = {
  sim: [],
  net: ["sim"],
  save: ["sim"],
  session: ["sim", "net", "save"],
  render: ["sim"],
  ui: ["sim", "net", "save", "session", "render"],
} as const
type Layer = keyof typeof MAY_IMPORT
const LAYERS = Object.keys(MAY_IMPORT) as Layer[]

/** Each package, the one layer that may import it, and ways to import it. */
const PACKAGES: { owner: Layer | null; specifiers: string[] }[] = [
  {
    owner: "ui",
    specifiers: ["react", "react/jsx-runtime", "react-dom", "react-dom/client"],
  },
  { owner: "ui", specifiers: ["howler"] },
  { owner: "ui", specifiers: ["i18next"] },
  { owner: "render", specifiers: ["three", "three/addons/a/B.js"] },
  { owner: "net", specifiers: ["peerjs"] },
  { owner: null, specifiers: ["pixi.js", "pixi.js/unsafe-eval", "@pixi/a"] },
  { owner: null, specifiers: ["bitecs", "bitecs/legacy"] },
]

/** The ways a source can import a module. */
const IMPORT_FORMS = {
  static: {
    write: (spec: string) => `import "${spec}"`,
  },
  reexport: {
    write: (spec: string) => `export * from "${spec}"`,
  },
  dynamic: {
    write: (spec: string, index: number) =>
      `export const v${index} = import("${spec}")`,
  },
  type: {
    write: (spec: string, index: number) =>
      `export type T${index} = typeof import("${spec}")`,
  },
} as const
type ImportForm = keyof typeof IMPORT_FORMS
const FORMS = Object.keys(IMPORT_FORMS) as ImportForm[]

/** Every way a file at the given depth can name something in src/. */
const srcSpecifiers = (target: string, up: string) => [
  `@/src/${target}`,
  `@/src/${target}/thing`,
  `${up}${target}`,
  `${up}${target}/thing`,
  `${up}${target}/deep/thing.ts`,
  `./${up}${target}/thing`,
  `${up}../src/${target}/thing`,
]

const eslint = new ESLint()

const lint = async (filePath: string, source: string) => {
  const [result] = await eslint.lintText(source, { filePath })
  return result.messages
}

const ruleIds = async (filePath: string, source: string) =>
  (await lint(filePath, source)).map((message) => message.ruleId)

/** Lints one import per line and returns the specifiers that were reported. */
const reportedImports = async (
  filePath: string,
  specifiers: string[],
  form: ImportForm,
) => {
  const { write } = IMPORT_FORMS[form]
  const source = specifiers.map(write).join("\n") + "\n"
  const lines = new Set(
    (await lint(filePath, source))
      .filter((message) => message.ruleId === "inn/folder-imports")
      .map((message) => message.line),
  )
  return specifiers.filter((_, index) => lines.has(index + 1))
}

// The first lint loads ESLint's plugins and TypeScript, which can take seconds
// on a busy machine, so it gets its own room here.
beforeAll(async () => {
  await lint("src/sim/probe.ts", "export {}\n")
}, 60_000)

describe("layer import rules", () => {
  describe.each(LAYERS)("src/%s/", (layer) => {
    const mayImport: readonly Layer[] = MAY_IMPORT[layer]
    const forbiddenLayers = LAYERS.filter(
      (other) => other !== layer && !mayImport.includes(other),
    )
    const cases = [
      { path: `src/${layer}/probe.ts`, up: "../" },
      { path: `src/${layer}/nested/probe.tsx`, up: "../../" },
    ].flatMap((probe) => FORMS.map((form) => ({ ...probe, form })))

    it.each(cases)(
      "reports every forbidden $form import from $path",
      async ({ path, up, form }) => {
        const forbidden = [
          ...[...forbiddenLayers, "old", "newGame", "chooseGame"].flatMap(
            (target) => srcSpecifiers(target, up),
          ),
          "@/main",
          `${up}../main`,
          `${up}../main.ts`,
          ...PACKAGES.filter(({ owner }) => owner !== layer).flatMap(
            ({ specifiers }) => specifiers,
          ),
        ]
        expect(await reportedImports(path, forbidden, form)).toEqual(forbidden)
      },
    )

    it.each(cases)(
      "allows permitted $form imports from $path",
      async ({ path, up, form }) => {
        const allowed = [
          ...[layer, ...mayImport].flatMap((target) =>
            srcSpecifiers(target, up),
          ),
          "./sibling",
          "./sub/thing",
          ...PACKAGES.filter(({ owner }) => owner === layer).flatMap(
            ({ specifiers }) => specifiers,
          ),
        ]
        expect(await reportedImports(path, allowed, form)).toEqual([])
      },
    )

    it.each(cases)(
      "reports $form imports of unlisted places from $path",
      async ({ path, up, form }) => {
        const unlisted = [
          "@/src",
          "@/src/shared",
          "@/package.json",
          up.slice(0, -1),
          `${up}shared/x`,
          `${up}../package.json`,
          `${up}../test/x`,
        ]
        expect(await reportedImports(path, unlisted, form)).toEqual(unlisted)
      },
    )

    it.each(FORMS)(
      "allows %s imports between its own subfolders",
      async (form) => {
        const own = ["..", "../shared/x", "../main", "../../" + layer + "/x"]
        expect(
          await reportedImports(`src/${layer}/nested/probe.ts`, own, form),
        ).toEqual([])
      },
    )

    it.each(["name", "`./${name}`", "`../ui/x`"])(
      "reports import(%s), which can't be checked",
      async (source) => {
        const messages = await lint(
          `src/${layer}/probe.ts`,
          `export const load = (name: string) => [name, import(${source})]\n`,
        )
        expect(messages).toHaveLength(1)
      },
    )
  })

  it.each(FORMS)("allows %s imports of assets outside sim", async (form) => {
    const assets = ["@/assets/sfx/bell.mp3", "../../assets/sfx/bell.mp3"]
    for (const layer of LAYERS.filter((name) => name !== "sim")) {
      expect(
        await reportedImports(`src/${layer}/probe.ts`, assets, form),
      ).toEqual([])
    }
  })

  it.each(FORMS)(
    "keeps %s imports of the new game's packages out of src/old/",
    async (form) => {
      const packages = ["react", "react-dom/client", "three", "peerjs"]
      for (const path of ["src/old/probe.ts", "src/old/ecs/systems/probe.ts"]) {
        expect(await reportedImports(path, packages, form)).toEqual(packages)
      }
    },
  )

  it.each(FORMS)(
    "keeps every %s import from outside out of src/sim/",
    async (form) => {
      const outside = [
        "node:fs",
        "some-package",
        "@/src/shared",
        "@/assets/maps/inn.json",
        "../../assets/maps/inn.json",
      ]
      expect(await reportedImports("src/sim/probe.ts", outside, form)).toEqual(
        outside,
      )
    },
  )

  it.each(FORMS)(
    "refuses %s paths that go down and back up or contain //",
    async (form) => {
      const unnormalized = [
        "../sim/../ui/x",
        "../sim/../../src/ui/x",
        "@/src/sim/../ui/x",
        "@/src//ui/x",
        "..//ui/x",
        "./x/../y",
      ]
      for (const path of ["src/net/probe.ts", "src/old/probe.ts"]) {
        expect(await reportedImports(path, unnormalized, form)).toEqual(
          unnormalized,
        )
      }
    },
  )

  it.each(FORMS)(
    "keeps %s imports of the new folders out of src/old/",
    async (form) => {
      const forbidden = [...LAYERS, "newGame"].flatMap((target) =>
        srcSpecifiers(target, "../../"),
      )
      expect(
        await reportedImports("src/old/game/probe.ts", forbidden, form),
      ).toEqual(forbidden)
    },
  )

  it("leaves src/old/ otherwise free", async () => {
    const source = [
      'import "pixi.js"',
      'import "bitecs"',
      'import "howler"',
      'import "i18next"',
      'import "@/src/old/render/stage"',
      'import "@/assets/maps/inn.json"',
      'import "../ecs/world"',
      "export const a = [Math.random(), Date.now(), window, performance.now()]",
    ].join("\n")
    expect(await ruleIds("src/old/game/probe.ts", source + "\n")).toEqual([])
  })

  it("leaves tests and the files above the folders free", async () => {
    const specifiers = ["@/src/ui/x", "@/src/old/x", "pixi.js", "react"]
    for (const path of ["test/probe.test.ts", "main.ts", "src/newGame.ts"]) {
      for (const form of FORMS) {
        expect(await reportedImports(path, specifiers, form)).toEqual([])
      }
    }
  })
})

describe("src/sim/ purity rules", () => {
  const outsideGlobals = [
    "window",
    "document",
    "localStorage",
    "requestAnimationFrame",
    "navigator",
    "fetch",
    "setTimeout",
    "crypto",
    "console",
    "globalThis",
    "performance.now()",
    "Date.now()",
    "new Date()",
    "new Date(0)",
    "Date()",
  ]

  it.each(outsideGlobals)("reports %s", async (expression) => {
    expect(
      await ruleIds(
        "src/sim/nested/probe.ts",
        `export const value = ${expression}\n`,
      ),
    ).toContain("no-restricted-globals")
  })

  it.each(["v = Math.random()", 'v = Math["random"]()', "{ random } = Math"])(
    "reports const %s",
    async (declaration) => {
      expect(
        await ruleIds("src/sim/probe.ts", `export const ${declaration}\n`),
      ).toContain("no-restricted-properties")
    },
  )

  it.each(['lib="dom"', 'types="node"', 'path="../x.d.ts"'])(
    "reports the triple-slash reference %s",
    async (reference) => {
      expect(
        await ruleIds(
          "src/sim/probe.ts",
          `/// <reference ${reference} />\nexport const a = 1\n`,
        ),
      ).toContain("@typescript-eslint/triple-slash-reference")
    },
  )

  it("allows pure code", async () => {
    const source = [
      "export const a = Math.floor(Math.max(1, 2))",
      "export const b = JSON.stringify({ a: [1, 2] })",
      "export const c = new Map<string, number>()",
    ].join("\n")
    expect(await ruleIds("src/sim/probe.ts", source + "\n")).toEqual([])
  })

  it.each(LAYERS.filter((layer) => layer !== "sim"))(
    "does not apply to src/%s/",
    async (layer) => {
      const source = [...outsideGlobals, "Math.random()"]
        .map((expression, index) => `export const v${index} = ${expression}`)
        .join("\n")
      expect(await ruleIds(`src/${layer}/probe.ts`, source + "\n")).toEqual([])
    },
  )
})

describe("React hook rules", () => {
  const source = [
    'import { useState } from "react"',
    "export const Probe = ({ on }: { on: boolean }) => {",
    "  if (on) useState(0)",
    "  return null",
    "}",
  ].join("\n")

  it("reports a hook called conditionally in src/ui/", async () => {
    expect(await ruleIds("src/ui/probe.tsx", source + "\n")).toEqual([
      "react-hooks/rules-of-hooks",
    ])
  })
})
