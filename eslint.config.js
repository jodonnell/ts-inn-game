import { dirname, join, relative, resolve, sep } from "node:path"
import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import tseslint from "typescript-eslint"
import { areaIn, MAY_IMPORT as MAY_IMPORT_AREAS } from "./areas.ts"

/*
 * Rules between the folders of src/, pinned by test/layerRules.test.ts.
 *
 * What each folder may import besides itself and packages: other folders of
 * src/, and "assets". Anything not listed is refused. Each area has these folders
 * of its own, and may import only some of the others: see areas.ts.
 */
const MAY_IMPORT = {
  sim: [],
  net: ["sim", "assets"],
  save: ["sim", "assets"],
  session: ["sim", "net", "save", "assets"],
  render: ["sim", "assets"],
  ui: ["sim", "net", "save", "session", "render", "assets"],
}

/** Packages that only some folders may import. src/sim/ may import none. */
const PACKAGE_USERS = {
  react: ["ui"],
  "react-dom": ["ui"],
  howler: ["ui"],
  i18next: ["ui"],
  three: ["render"],
  peerjs: ["net"],
}

const ROOT = import.meta.dirname

/** The folder of src/ a path is in, "assets", or null for anywhere else, and in which area. */
const placeOf = (path) => {
  const [top, ...rest] = relative(ROOT, path).split(sep)
  if (top !== "src") return { folder: top === "assets" ? top : null }
  const { area, path: inArea } = areaIn(rest.join("/"))
  return { area, folder: inArea.split("/")[0] }
}

const importProblem = ({ area, folder }, file, source) => {
  if (typeof source !== "string") {
    return "Import a plain string, so the folder rules can check it."
  }
  if (/\/\/|[^/.][^/]*\/\.\.(?:\/|$)/.test(source)) {
    return "Write import paths without `x/../` or `//`."
  }

  const isRelative = /^\.\.?(?:\/|$)/.test(source)
  if (isRelative || /^@?\//.test(source)) {
    const target = placeOf(
      isRelative
        ? resolve(dirname(file), source)
        : join(ROOT, source.replace(/^@/, "")),
    )
    const areas = [area, ...MAY_IMPORT_AREAS[area]]
    if (target.area && !areas.includes(target.area)) {
      return `The area "${area}" may import only from: ${areas.join(", ")}. See docs/areas.md.`
    }
    const allowed = [folder, ...MAY_IMPORT[folder]]
    return allowed.includes(target.folder)
      ? null
      : `${folder}/ may import only from: ${allowed.join(", ")}.`
  }

  const name = source.split("/")[0]
  return folder === "sim" || PACKAGE_USERS[name]?.includes(folder) === false
    ? `${folder}/ must not import ${name}.`
    : null
}

/** Checks imports, re-exports, `import()` and `typeof import()`. */
const folderImports = {
  create(context) {
    const place = placeOf(context.filename)
    if (!Object.hasOwn(MAY_IMPORT, place.folder)) return {}

    const check = ({ source }) => {
      if (!source) return
      const message = importProblem(place, context.filename, source.value)
      if (message) context.report({ node: source, message })
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
    }
  },
}

const browserGlobals = Object.keys(globals.browser).filter(
  (name) => !(name in globals.builtin),
)

/** That folder in each area. */
const inEachArea = (folder) =>
  ["src", "src/shared", "src/outside/*", "src/game"].map(
    (area) => `${area}/${folder}/**/*.{ts,tsx}`,
  )

const simPurityRules = {
  files: inEachArea("sim"),
  rules: {
    "@typescript-eslint/triple-slash-reference": [
      "error",
      { lib: "never", types: "never", path: "never" },
    ],
    "no-restricted-globals": [
      "error",
      ...[...browserGlobals, "globalThis", "Date"].map((name) => ({
        name,
        message: "sim/ is pure: pass data and time in as input.",
      })),
    ],
    "no-restricted-properties": [
      "error",
      {
        object: "Math",
        property: "random",
        message: "sim/ gives the same result every time: use seeded numbers.",
      },
    ],
  },
}

export default tseslint.config(
  {
    ignores: [
      "dist",
      "node_modules",
      // These two are left as they are.
      "scripts/make-elise-tango.mjs",
      "scripts/make-mountain-king.mjs",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        window: true,
        document: true,
        describe: true,
        it: true,
        expect: true,
      },
    },
  },
  {
    files: ["electron/**/*.js"],
    languageOptions: {
      globals: {
        console: true,
        process: true,
        URL: true,
      },
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { inn: { rules: { "folder-imports": folderImports } } },
    rules: { "inn/folder-imports": "error" },
  },
  simPurityRules,
  {
    files: ["e2e/*.spec.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          name: "@playwright/test",
          importNames: ["test"],
          message: "Use the one of e2e/helpers/, which draws only if asked to.",
        },
      ],
    },
  },
  {
    files: inEachArea("ui"),
    extends: [reactHooks.configs.flat.recommended],
  },
)
